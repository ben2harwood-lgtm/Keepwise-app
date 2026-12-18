// KW-CIRCLE2: optional drill reminder emails through the existing EmailSender (lib/notices/provider.ts).
// Only adults who switched reminders on for themselves get one, the day before or on the day.
// The email names no drill, plan, adult or household: it only says something is due on the Circle page.
// Not wired to any schedule: the daily notices run (Team 12) would call this once Ben releases Circle.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { EmailMessage, EmailSender } from "../notices/provider";
import { circle2Enabled } from "./entitlement";

export const drillReminderSubject = "A Circle practice is due";

export function drillReminder(to: string, drill: string, origin: string): EmailMessage {
  const page = `${origin}/circle`;
  const lines = [
    "Something in your KeepWise Circle is due today or tomorrow.",
    "Open your Circle page to see it.",
    "You get this because you switched on Circle reminders. To stop them, switch them off on your Circle page or leave the Circle.",
  ];
  const html = lines.map(line => `<p>${line}</p>`).join("") + `<p><a href="${page}">Open your Circle page</a></p>`;
  return { to, subject: drillReminderSubject, text: `${lines.join("\n\n")}\n\nOpen your Circle page: ${page}\n`, html,
    idempotencyKey: `circle-drill-${drill}` };
}

export type ReminderReport = { due: number; sent: number; failed: number; skipped?: "off" | "sender" };

/** Claims due reminders, sends each once, and records the outcome. A failed send is released for the next run. */
export async function sendDrillReminders(db: SupabaseClient, sender: EmailSender | null, origin: string): Promise<ReminderReport> {
  if (!circle2Enabled()) return { due: 0, sent: 0, failed: 0, skipped: "off" };
  if (!sender) return { due: 0, sent: 0, failed: 0, skipped: "sender" };
  const { data, error } = await db.rpc("kw_circle2_due_reminders");
  if (error || !Array.isArray(data)) throw Error("circle_reminders_unavailable");
  const report: ReminderReport = { due: data.length, sent: 0, failed: 0 };
  for (const row of data as { drill: string; email: string }[]) {
    let sent = false;
    try {
      await sender.send(drillReminder(row.email, row.drill, origin));
      sent = true;
    } catch { /* released below for a later run */ }
    await db.rpc("kw_circle2_reminder_done", { p_drill: row.drill, p_sent: sent });
    if (sent) report.sent++; else report.failed++;
  }
  return report;
}
