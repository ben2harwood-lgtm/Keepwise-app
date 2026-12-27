import { createHash, timingSafeEqual } from "node:crypto";
import { AUTH_HEADERS } from "../../../../lib/auth/policy";
import { getDb } from "../../../../lib/db";
import { eraseLapsedMembers } from "../../../../lib/billing/retention";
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

/** POST {"mode":"dry-run"} counts; POST {"mode":"erase"} erases (only with RETENTION_ERASE=1). This also consumes due period-end deletion requests. */
export async function POST(request: Request) {
  if (!authorised(request)) return Response.json({ error: "not_allowed" }, { status: 404, headers: AUTH_HEADERS });
  let mode: unknown;
  try { mode = ((await request.json()) as { mode?: unknown })?.mode; } catch { mode = undefined; }
  if (mode !== "dry-run" && mode !== "erase") return Response.json({ error: "mode" }, { status: 400, headers: AUTH_HEADERS });
  // Erasing needs RETENTION_ERASE=1 as well, the same switch that makes the privacy notice say it runs (lib/legal.ts).
  if (mode === "erase" && !retentionRunning()) return Response.json({ error: "erase_off" }, { status: 409, headers: AUTH_HEADERS });
  const db = getDb();
  if (!db) return Response.json({ error: "unavailable" }, { status: 503, headers: AUTH_HEADERS });
  try {
    const result = await eraseLapsedMembers(db, new Date(), { dryRun: mode === "dry-run" });
    // A started deletion that still can't be finished is a fault, so the timer tells support (workers/timer/worker.mjs).
    const stuck = mode === "erase" && result.finished < result.pending;
    return Response.json(result, { status: stuck ? 500 : 200, headers: AUTH_HEADERS });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503, headers: AUTH_HEADERS });
  }
}
