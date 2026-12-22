/** Team 12: the daily notices run. Only a scheduler holding NOTICES_JOB_SECRET (32+ characters) may call it. */
import { createHash, timingSafeEqual } from "node:crypto";
import { AUTH_HEADERS, appOrigin } from "../../../../lib/auth/policy";
import { getDb } from "../../../../lib/db";
import { funnelEnabled } from "../../../../lib/funnel";
import { alertOwner } from "../../../../lib/notices/owner-alert";
import { recoverCancellations } from "../../../../lib/notices/cancellation-recovery";
import { remainingBudget, runNotices } from "../../../../lib/notices/job";
import { sendDrillReminders, type ReminderReport } from "../../../../lib/circle/reminders";
import { circle2Enabled } from "../../../../lib/circle/entitlement";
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
 * for the purchase-confirmation retry run, or "renewals" for the evening renewal notes (docs/notices/NOTICES.md). "batch" caps the emails one call sends, and
 * "alert": true also tells support about reminders that failed or never arrived.
 */
export async function POST(request: Request) {
  if (!authorised(request)) return Response.json({ error: "not_allowed" }, { status: 404, headers: AUTH_HEADERS });
  let mode: unknown; let only: unknown; let batch: unknown; let alert: unknown;
  try {
    ({ mode, only, batch, alert } = ((await request.json()) as { mode?: unknown; only?: unknown; batch?: unknown; alert?: unknown }) ?? {});
  } catch { mode = undefined; }
  if (mode !== "dry-run" && mode !== "send") return Response.json({ error: "mode" }, { status: 400, headers: AUTH_HEADERS });
  if (only !== undefined && only !== "confirmations" && only !== "renewals" && only !== "cancellations") return Response.json({ error: "only" }, { status: 400, headers: AUTH_HEADERS });
  if (batch !== undefined && !(Number.isInteger(batch) && (batch as number) >= 1 && (batch as number) <= 100)) {
    return Response.json({ error: "batch" }, { status: 400, headers: AUTH_HEADERS });
  }
  if (alert !== undefined && typeof alert !== "boolean") return Response.json({ error: "alert" }, { status: 400, headers: AUTH_HEADERS });
  const db = getDb(); const origin = appOrigin();
  if (!db || !origin) return Response.json({ error: "unavailable" }, { status: 503, headers: AUTH_HEADERS });
  // Expire even on days without visits. Maintenance must never prevent a notice.
  if (mode === "send" && !only && funnelEnabled()) {
    try {
      const { error } = await db.rpc("kw_funnel_prune");
      if (error) console.error("funnel_prune_failed");
    } catch { console.error("funnel_prune_failed"); }
  }
  const sender = senderFromEnv();
  if (mode === "send" && !sender && only !== "cancellations") return Response.json({ error: "sender_off" }, { status: 503, headers: AUTH_HEADERS });
  try {
    if (only === "cancellations") {
      const result = await recoverCancellations(db, sender, origin, new Date(), mode === "dry-run");
      return Response.json(result, { headers: AUTH_HEADERS });
    }
    const report = await runNotices(db, sender, { origin, now: new Date(), dryRun: mode === "dry-run",
      ...(batch === undefined ? {} : { batch: batch as number }),
      ...(only === "confirmations" || only === "renewals" ? { only } : {}) });
    if (!report.dryRun && report.renewalSupport?.length) console.error("renewal_delivery_needs_support", report.renewalSupport);
    // Capped notices may have no ledger row. Keep the affected keys in the authenticated response.
    if (!report.dryRun && report.exceptions.length) console.error("notice_deadline_exceptions", report.exceptions.length);
    // The support email is separate from the member emails: if it fails, the run still answers with what was sent.
    let alerted: number | "failed" = 0;
    if (alert === true && mode === "send" && !only) {
      try { alerted = await alertOwner(db, sender, report, new Date()); } catch { alerted = "failed"; console.error("owner_alert_failed"); }
    }
    // KW-CIRCLE2: Circle practice reminders go last, on the daily send run only, inside what is left of the cap.
    // Dark: circle2Enabled() is never true in production or while CIRCLE_PHASE2 is off. A failure here never fails the notices.
    let circle: ReminderReport | { error: "unavailable" } | undefined;
    if (mode === "send" && !only && circle2Enabled()) {
      try {
        const sent = Object.values(report.sent).reduce((a, b) => a + b, 0);
        // Resend usage is counted from the ledger; any other sender only from this run.
        const left = await remainingBudget(db, sender, { now: new Date() });
        const limit = sender?.name === "resend" ? left : Math.max(0, left - sent);
        circle = await sendDrillReminders(db, sender, origin, { limit });
      } catch { circle = { error: "unavailable" }; console.error("circle_reminders_failed"); }
    }
    return Response.json({ ...report, ...(alert === true ? { alerted } : {}), ...(circle ? { circle } : {}) },
      { status: alerted === "failed" ? 502 : 200, headers: AUTH_HEADERS });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503, headers: AUTH_HEADERS });
  }
}
