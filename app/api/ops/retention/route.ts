import { createHash, timingSafeEqual } from "node:crypto";
import { AUTH_HEADERS } from "../../../../lib/auth/policy";
import { deletionRuns } from "../../../../lib/billing/retention-run";
import { getDb } from "../../../../lib/db";
import { ACCOUNTS_PER_RUN, eraseLapsedMembers, REQUESTS_PER_RUN } from "../../../../lib/billing/retention";
import { senderFromEnv } from "../../../../lib/notices/provider";
import { retentionRunning } from "../../../../lib/legal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const digest = (value: string) => createHash("sha256").update(value).digest();
/**
 * Two keys, each 32 characters or more. RETENTION_TIMER_SECRET is for the timer and nobody else. RETENTION_JOB_SECRET is for a
 * person running it by hand. Only the timer's key marks a run as scheduled, so a run by hand can't stand as proof that the
 * timer works (Astra roll-44 Q05 J01-9). If both are the same, nothing can tell them apart, so it counts as by hand.
 */
function caller(request: Request): "timer" | "person" | null {
  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return null;
  const given = digest(header.slice(7));
  const holds = (secret = "") => secret.length >= 32 && timingSafeEqual(given, digest(secret));
  return holds(process.env.RETENTION_JOB_SECRET) ? "person" : holds(process.env.RETENTION_TIMER_SECRET) ? "timer" : null;
}

/**
 * Whether deletion is on and the timer has finished a run lately. This is the second signal: something outside our own timer
 * asks it (.github/workflows/timer-watch.yml), because a timer that has stopped can't say so itself (Astra roll-44 Q05 J01-17).
 * It says yes or no and nothing else, which the privacy notice shows anyway.
 */
export async function GET() {
  const running = await deletionRuns();
  return Response.json({ running }, { status: running ? 200 : 503, headers: AUTH_HEADERS });
}

/** POST {"mode":"dry-run"} counts; POST {"mode":"erase"} erases (only with RETENTION_ERASE=1). This also consumes due period-end deletion requests.
 * POST {"mode":"told","untold":2} says that support has heard about that many people nobody could tell (kwe_r113_fixes.sql).
 * Only a run with the timer's own key proves that deletion runs by itself (lib/billing/retention-run.ts). */
export async function POST(request: Request) {
  const who = caller(request);
  if (!who) return Response.json({ error: "not_allowed" }, { status: 404, headers: AUTH_HEADERS });
  let mode: unknown; let untold: unknown;
  try { ({ mode, untold } = ((await request.json()) as { mode?: unknown; untold?: unknown }) ?? {}); } catch { mode = undefined; }
  if (mode === "told") {
    if (!Number.isSafeInteger(untold) || (untold as number) < 1 || (untold as number) > 1_000_000) return Response.json({ error: "untold" }, { status: 400, headers: AUTH_HEADERS });
    const { data, error } = await getDb()?.rpc("kwe_confirmations_told", { told: untold }) ?? { data: null, error: true };
    return error ? Response.json({ error: "unavailable" }, { status: 503, headers: AUTH_HEADERS }) : Response.json({ cleared: data === true }, { headers: AUTH_HEADERS });
  }
  if (mode !== "dry-run" && mode !== "erase") return Response.json({ error: "mode" }, { status: 400, headers: AUTH_HEADERS });
  // Erasing needs RETENTION_ERASE=1 as well, the same switch that makes the privacy notice say it runs (lib/legal.ts).
  if (mode === "erase" && !retentionRunning()) return Response.json({ error: "erase_off" }, { status: 409, headers: AUTH_HEADERS });
  // Cloudflare adds the caller's address to every request from the internet, and the caller can't remove it. The timer
  // calls over a service binding, which has none, so even its own key doesn't count from anywhere else.
  const scheduled = who === "timer" && !request.headers.has("cf-connecting-ip");
  const db = getDb();
  if (!db) return Response.json({ error: "unavailable" }, { status: 503, headers: AUTH_HEADERS });
  try {
    const result = await eraseLapsedMembers(db, new Date(), { dryRun: mode === "dry-run", scheduled, perRun: ACCOUNTS_PER_RUN, requests: REQUESTS_PER_RUN, sender: senderFromEnv() });
    // Anything that could not be removed is a fault, so the timer tells support (workers/timer/worker.mjs).
    // The other two are for a person to look at. They don't mean that the run went wrong.
    return Response.json(result, { status: result.faults ? 500 : 200, headers: { ...AUTH_HEADERS, "X-Overdue": String(result.overdue),
      "X-Untold": String(result.untold), "X-Holds-Due": String(result.holdsDue) } });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503, headers: AUTH_HEADERS });
  }
}
