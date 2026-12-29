/**
 * The daily "something needs you" email about required notices, sent to the support inbox. The Worker keeps no logs
 * (wrangler.jsonc, the privacy notice), so a console line alone would never reach Ben. Only opaque ledger keys and
 * counts go in it: no address, name or household content.
 */
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supportPlace, type RunReport } from "./job";
import { COOLING_OFF_WITHIN_DAYS } from "./schedule";
import type { EmailSender } from "./provider";

const SUPPORT = "hello@keepwise.uk";
const LISTED = 50;

interface Missed { kind: string; key: string; renewed_at: string; cancel_until: string | null }

const listed = (lines: string[]) => lines.length > LISTED ? [...lines.slice(0, LISTED), `and ${lines.length - LISTED} more`] : lines;

/**
 * Records reminders that never arrived before their renewal, then emails support about every one not settled yet, about reminders still
 * undelivered, and about notices past their last safe day. An accepted email can still bounce, so a missed reminder is
 * listed every day until kwn_settle_missed records what came of it. Returns the number of lines sent.
 */
export async function alertOwner(db: SupabaseClient, sender: EmailSender | null, report: RunReport, now: Date, deletionStopped = false): Promise<number> {
  const at = now.toISOString();
  const { data, error } = await db.rpc("kwn_note_missed", { at, within_days: COOLING_OFF_WITHIN_DAYS });
  if (error || !Array.isArray(data)) throw new Error("notices_kwn_note_missed");
  const missed = data as Missed[];
  const unresolved = (report.renewalSupport ?? []).map((r) => `${r.kind}: ${r.unresolved} not confirmed delivered`);
  // One left over from this run's batch goes in the next, a few minutes later.
  const late = report.exceptions.filter((e) => e.reason !== "batched").map((e) => `${e.kind} ${e.key}: ${e.reason}, last safe day ${e.lastSafeDay}`);
  const lines = [
    ...(deletionStopped ? ["Automatic deletion is switched on but the timer has not finished a run without problems in the last 13 and a half hours. The privacy notice shows as a draft until it does. Check the timer, RETENTION_TIMER_SECRET and the last run’s report."] : []),
    ...(missed.length ? ["Renewals whose reminder did not arrive on one of its own days. Check each one, and settle it by hand (docs/launch/BREACH_CANCELLATION.md). Each is listed every day until you record the outcome with kwn_settle_missed:",
      ...listed(missed.map((m) => `${m.kind} ${m.key}${m.cancel_until ? `: the member may have a legal right to cancel until ${m.cancel_until}` : ""}`))] : []),
    ...(unresolved.length ? ["Reminders to check in notice_sends:", ...unresolved] : []),
    ...(late.length ? ["Notices at or past their last safe day:", ...listed(late)] : []),
  ];
  if (!lines.length || !sender) return 0;
  const text = ["See docs/notices/NOTICES.md, When a reminder fails.", "", ...lines].join("\n");
  const digest = createHash("sha256").update(text).digest("hex");
  // The same facts on the same day are one email, however often the job runs.
  const idempotencyKey = `renewal-support:${at.slice(0, 10)}:${digest}`;
  // Nothing is marked as told, and the run answers with an error, so it is tried again.
  if (!await supportPlace(db, sender, idempotencyKey, now)) throw new Error("notices_support_limit");
  await sender.send({ to: SUPPORT, subject: "KeepWise jobs need attention", text, html: `<pre>${text}</pre>`, idempotencyKey });
  if (missed.length) {
    // Only the ones named in the email. The rest come first in the next one.
    const marked = await db.rpc("kwn_missed_alerted", { at, keys: missed.slice(0, LISTED).map((m) => `${m.kind} ${m.key}`) });
    if (marked.error) throw new Error("notices_kwn_missed_alerted");
  }
  return lines.length;
}
