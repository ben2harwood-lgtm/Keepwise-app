/** Team 12: the daily notices run. Only a scheduler holding NOTICES_JOB_SECRET (32+ characters) may call it. */
import { createHash, timingSafeEqual } from "node:crypto";
import { AUTH_HEADERS, appOrigin } from "../../../../lib/auth/policy";
import { ukDate } from "../../../../lib/billing/uk-days.mjs";
import { getDb } from "../../../../lib/db";
import { runNotices } from "../../../../lib/notices/job";
import { senderFromEnv } from "../../../../lib/notices/provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const digest = (value: string) => createHash("sha256").update(value).digest();
function authorised(request: Request): boolean {
  const secret = process.env.NOTICES_JOB_SECRET ?? "";
  if (secret.length < 32) return false;
  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return false;
  return timingSafeEqual(digest(header.slice(7)), digest(secret));
}

/**
 * POST {"mode":"dry-run"} counts what is due; POST {"mode":"send"} sends it (once a day). Add "only":"confirmations"
 * for the purchase-confirmation retry run every 15 minutes (docs/notices/NOTICES.md).
 */
export async function POST(request: Request) {
  if (!authorised(request)) return Response.json({ error: "not_allowed" }, { status: 404, headers: AUTH_HEADERS });
  let mode: unknown; let only: unknown;
  try { ({ mode, only } = ((await request.json()) as { mode?: unknown; only?: unknown }) ?? {}); } catch { mode = undefined; }
  if (mode !== "dry-run" && mode !== "send") return Response.json({ error: "mode" }, { status: 400, headers: AUTH_HEADERS });
  if (only !== undefined && only !== "confirmations") return Response.json({ error: "only" }, { status: 400, headers: AUTH_HEADERS });
  const db = getDb(); const origin = appOrigin();
  if (!db || !origin) return Response.json({ error: "unavailable" }, { status: 503, headers: AUTH_HEADERS });
  const sender = senderFromEnv();
  if (mode === "send" && !sender) return Response.json({ error: "sender_off" }, { status: 503, headers: AUTH_HEADERS });
  try {
    const report = await runNotices(db, sender, { origin, now: new Date(), dryRun: mode === "dry-run",
      ...(only === "confirmations" ? { only } : {}) });
    if (!report.dryRun && report.renewalSupport?.length) console.error("renewal_delivery_needs_support", report.renewalSupport);
    if (!report.dryRun && sender && report.renewalSupport?.some(r => r.missed || r.at_risk)) {
      // One operational alert per UK day, without member details. Keep the log alert independent of email.
      const text = "Ben, check the protected notices report today. Retry reminders still in their window and open a breach assessment for each missed reminder in notice_missed_reminders.";
      await sender.send({ to: "hello@keepwise.uk", subject: "KeepWise renewal reminders need attention today",
        text, html: `<p>${text}</p>`, idempotencyKey: `renewal-support-${ukDate(new Date())}` });
    }
    return Response.json(report, { headers: AUTH_HEADERS });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503, headers: AUTH_HEADERS });
  }
}
