// KW-CIRCLE2: optional drill reminder emails through the existing EmailSender (lib/notices/provider.ts).
// Only adults who switched reminders on for themselves get one, the day before or on the day.
// The email names no drill, plan, adult or household: it only says something is due on the Circle page.
// Run by the daily notices run (POST /api/ops/notices, mode "send"), after every notice, inside the same daily cap,
// and only while CIRCLE_PHASE2 is on (never in production). Each email carries the same signed one-click
// unsubscribe link as the opt-in notices (lib/notices/tokens.ts, kind "circle"); without NOTICES_TOKEN_SECRET none is sent.
// Every send is claimed and finished in the notices' own ledger (notice_sends, notice_deliveries) the way the notices'
// sends are, so the daily cap that later runs read (remainingBudget) counts Circle reminders too.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { EmailMessage, EmailSender } from "../notices/provider";
import { definitelyNotSent, optInHeaders } from "../notices/job";
import { unsubscribeQuery } from "../notices/tokens";
import { circle2Enabled } from "./entitlement";

export const drillReminderSubject = "A Circle practice is due";

export function drillReminder(to: string, reminderId: string, origin: string, unsubscribe: string): EmailMessage {
  const page = `${origin}/circle`;
  const lines = [
    "Something in your KeepWise Circle is due today or tomorrow.",
    "Open your Circle page to see it.",
    "You get this because you switched on Circle reminders. To stop them, switch them off on your Circle page or leave the Circle.",
  ];
  const html = lines.map(line => `<p>${line}</p>`).join("") + `<p><a href="${page}">Open your Circle page</a></p>` +
    `<p><a href="${unsubscribe}">Stop Circle reminders</a></p>`;
  return { to, subject: drillReminderSubject,
    text: `${lines.join("\n\n")}\n\nOpen your Circle page: ${page}\n\nStop Circle reminders: ${unsubscribe}\n`, html,
    idempotencyKey: `circle-drill-${reminderId}` };
}

export type ReminderReport = { due: number; sent: number; failed: number; capped?: number; skipped?: "off" | "sender" | "unsubscribe" | "cap" };

const PROBE = "00000000-0000-4000-8000-000000000000";

/**
 * Claims due reminders, sends each once, and records the outcome. A failed send, or one over today's cap,
 * is released for the next run. `limit` is what is left of the daily cap after the notices.
 */
export async function sendDrillReminders(db: SupabaseClient, sender: EmailSender | null, origin: string,
  options: { limit?: number; env?: Record<string, string | undefined> } = {}): Promise<ReminderReport> {
  const env = options.env ?? process.env;
  if (!circle2Enabled()) return { due: 0, sent: 0, failed: 0, skipped: "off" };
  if (!sender) return { due: 0, sent: 0, failed: 0, skipped: "sender" };
  // Same rule as the opt-in notices: no unsubscribe link, no email.
  if (!unsubscribeQuery(PROBE, "circle", env)) return { due: 0, sent: 0, failed: 0, skipped: "unsubscribe" };
  let budget = options.limit ?? Infinity;
  if (budget <= 0) return { due: 0, sent: 0, failed: 0, skipped: "cap" };
  const { data, error } = await db.rpc("kw_circle2_due_reminders");
  if (error || !Array.isArray(data)) throw Error("circle_reminders_unavailable");
  const report: ReminderReport = { due: data.length, sent: 0, failed: 0 };
  for (const row of data as { lease: string; reminder_id: string; member: string; email: string }[]) {
    const query = unsubscribeQuery(row.member, "circle", env);
    let sent = false;
    if (budget > 0 && query) {
      // Only the current lease may claim or finish this reminder. The provider key stays
      // the same on retries, even after a lease expires, and changes on the next UK date.
      const { data: claim, error: claimError } = await db.rpc("kw_circle2_reminder_claim", { p_drill: row.lease });
      if (claimError) {
        // No ledger row, no send: released for a later run, so the cap can never miss it.
        report.failed++;
        await db.rpc("kw_circle2_reminder_done", { p_drill: row.lease, p_sent: false });
        continue;
      }
      if (typeof claim !== "string") {
        await db.rpc("kw_circle2_reminder_done", { p_drill: row.lease, p_sent: true });
        continue;
      }
      budget--;
      let outcome: "sent" | "failed" | "unknown";
      let provider: string | null = null;
      let delivered = false;
      try {
        const result = await sender.send({ ...drillReminder(row.email, row.reminder_id, origin, `${origin}/emails/unsubscribe?${query}`),
          headers: optInHeaders(origin, row.member, "circle", env) });
        outcome = "sent"; provider = result.id; delivered = result.delivered === true;
        sent = true;
      } catch (error) {
        // Released below for a later run. As for the notices: failed only when the provider certainly did not send it.
        outcome = definitelyNotSent(error) ? "failed" : "unknown";
      }
      const { error: finishError } = await db.rpc("kwn_finish", { send: claim, outcome, provider, at: new Date().toISOString() });
      // Until the ledger records the outcome, the reminder stays open: released below, so a later run claims the same
      // ledger row again and resends under the same provider key (deduplicated), and the daily cap still counts it.
      const recorded = !finishError;
      if (!recorded) { console.error("circle_reminder_ledger_failed"); sent = false; }
      if (recorded && delivered && provider) {
        const at = new Date().toISOString();
        await db.rpc("kwn_delivery_event", { provider, event: "sent", at });
        await db.rpc("kwn_delivery_event", { provider, event: "delivered", at });
      }
      if (sent) report.sent++; else report.failed++;
    } else report.capped = (report.capped ?? 0) + 1;
    await db.rpc("kw_circle2_reminder_done", { p_drill: row.lease, p_sent: sent });
  }
  return report;
}

/** One-click unsubscribe (app/api/notices/unsubscribe): switches this adult's Circle reminders off. Safe at any time. */
export async function stopCircleReminders(db: SupabaseClient, userId: string): Promise<void> {
  const { error } = await db.rpc("kw_circle2", { p_actor: userId, p_action: "reminders", p_args: { on: false } });
  if (error) throw new Error("circle_unsubscribe");
}
