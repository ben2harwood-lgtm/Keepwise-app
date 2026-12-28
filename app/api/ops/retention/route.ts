import { createHash, timingSafeEqual } from "node:crypto";
import { AUTH_HEADERS } from "../../../../lib/auth/policy";
import { getDb } from "../../../../lib/db";
import { ACCOUNTS_PER_RUN, eraseLapsedMembers, REQUESTS_PER_RUN } from "../../../../lib/billing/retention";
import { retentionRunning } from "../../../../lib/legal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const digest = (value: string) => createHash("sha256").update(value).digest();
/** Only a scheduler holding RETENTION_JOB_SECRET (32+ characters) may call this. Without it the route is off. */
function authorised(request: Request): boolean {
  const secret = process.env.RETENTION_JOB_SECRET ?? "";
  if (secret.length < 32) return false;
  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return false;
  return timingSafeEqual(digest(header.slice(7)), digest(secret));
}

/** POST {"mode":"dry-run"} counts; POST {"mode":"erase"} erases (only with RETENTION_ERASE=1). This also consumes due period-end deletion requests.
 * The timer adds "scheduled":true. Only its runs prove that deletion runs by itself (lib/billing/retention-run.ts). */
export async function POST(request: Request) {
  if (!authorised(request)) return Response.json({ error: "not_allowed" }, { status: 404, headers: AUTH_HEADERS });
  let mode: unknown; let marked: unknown;
  try { ({ mode, scheduled: marked } = ((await request.json()) as { mode?: unknown; scheduled?: unknown }) ?? {}); } catch { mode = undefined; }
  if (mode !== "dry-run" && mode !== "erase") return Response.json({ error: "mode" }, { status: 400, headers: AUTH_HEADERS });
  // Erasing needs RETENTION_ERASE=1 as well, the same switch that makes the privacy notice say it runs (lib/legal.ts).
  if (mode === "erase" && !retentionRunning()) return Response.json({ error: "erase_off" }, { status: 409, headers: AUTH_HEADERS });
  // Cloudflare adds the caller's address to every request from the internet, and the caller can't remove it. The timer
  // calls over a service binding, which has none, so a call by hand can't pass for a scheduled one, mark or no mark.
  const scheduled = marked === true && !request.headers.has("cf-connecting-ip");
  const db = getDb();
  if (!db) return Response.json({ error: "unavailable" }, { status: 503, headers: AUTH_HEADERS });
  try {
    const result = await eraseLapsedMembers(db, new Date(), { dryRun: mode === "dry-run", scheduled, perRun: ACCOUNTS_PER_RUN, requests: REQUESTS_PER_RUN });
    // Anything that could not be removed is a fault, so the timer tells support (workers/timer/worker.mjs).
    return Response.json(result, { status: result.faults ? 500 : 200, headers: { ...AUTH_HEADERS, "X-Overdue": String(result.overdue) } });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503, headers: AUTH_HEADERS });
  }
}
