/** Team 12: the daily notices run. Only a scheduler holding NOTICES_JOB_SECRET (32+ characters) may call it. */
import { createHash, timingSafeEqual } from "node:crypto";
import { AUTH_HEADERS, appOrigin } from "../../../../lib/auth/policy";
import { getDb } from "../../../../lib/db";
import { funnelEnabled } from "../../../../lib/funnel";
import { deletionRuns } from "../../../../lib/billing/retention-run";
import { retentionRunning } from "../../../../lib/legal";
import { alertOwner } from "../../../../lib/notices/owner-alert";
import { recoverCancellations } from "../../../../lib/notices/cancellation-recovery";
import { runNotices, UNREADABLE } from "../../../../lib/notices/job";
import { senderFromEnv } from "../../../../lib/notices/provider";
import { RequestBudget } from "../../../../lib/notices/request-budget";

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
 * "alert": true also tells support about reminders that failed or never arrived, and about automatic deletion that has stopped.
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
  const client = getDb(); const origin = appOrigin();
  if (!client || !origin) return Response.json({ error: "unavailable" }, { status: 503, headers: AUTH_HEADERS });
  // Counts this request's calls, so it stops starting emails before the host stops it (request-budget.ts).
  const budget = new RequestBudget(); const db = budget.db(client);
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
      const result = await recoverCancellations(client, sender, origin, new Date(), mode === "dry-run");
      return Response.json(result, { headers: AUTH_HEADERS });
    }
    const report = await runNotices(db, sender, { origin, now: new Date(), dryRun: mode === "dry-run", budget, keep: alert === true ? 5 : 0,
      ...(batch === undefined ? {} : { batch: batch as number }),
      ...(only === "confirmations" || only === "renewals" ? { only } : {}) });
    if (!report.dryRun && report.renewalSupport?.length) console.error("renewal_delivery_needs_support", report.renewalSupport);
    // Capped notices may have no ledger row. Keep the affected keys in the authenticated response.
    if (!report.dryRun && report.exceptions.length) console.error("notice_deadline_exceptions", report.exceptions.length);
    // The support email is separate from the member emails: if it fails, the run still answers with what was sent.
    let alerted: number | "failed" = 0;
    if (alert === true && mode === "send" && !only) {
      try { alerted = await alertOwner(db, sender, report, new Date(), retentionRunning() && !(await deletionRuns())); } catch { alerted = "failed"; console.error("owner_alert_failed"); }
    }
    // One held over midnight goes out late and is then done, so no later run finds it. The timer tells support (H08 J01-4), unless
    // the email above just has.
    const late = report.dryRun || (alert === true && alerted !== "failed") ? 0 : report.exceptions.filter((e) => e.reason === "sentLate").length;
    return Response.json(alert === true ? { ...report, alerted } : report,
      // What could be read and recorded was sent. The error makes the timer try again and tell support.
      // The same when the provider refuses everything: no support email can go either, so the timer's own failed run is the record.
      { status: alerted === "failed" ? 502 : report.receiptsNotCleared || (report.providerRefused && !report.dryRun) || report.exceptions.some((e) => e.key === UNREADABLE || e.reason === "ledger" || e.reason === "badRecord") ? 503 : 200, headers: { ...AUTH_HEADERS, ...(report.providerRefused && !report.dryRun ? { "x-emails-refused": "1" } : {}),
        ...(late ? { "x-sent-late": String(late) } : {}) } });
  } catch (error) {
    // The same mark as above, so the timer's second try, with nothing left to send, doesn't hide it.
    const refused = error instanceof Error && error.message === "cancellation_sender_unavailable";
    return Response.json({ error: "unavailable" }, { status: 503, headers: { ...AUTH_HEADERS, ...(refused && { "x-emails-refused": "1" }) } });
  }
}
