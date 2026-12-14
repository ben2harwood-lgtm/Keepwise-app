import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { memberSubscription } from "../billing/membership-account";
import { addDays, endOfUkDay, ukDate, workingDayFrom } from "../billing/uk-days.mjs";
import { processCancellation, type Cancellation } from "./acknowledgement";
import { runNotices } from "./job";
import type { EmailSender } from "./provider";

interface Work extends Cancellation {
  user_id: string;
  subscription_id: string;
  channel: "account" | "email" | "post";
  billing_pending: boolean;
  check_end: boolean;
  retry_unconfirmed: boolean;
  ack_state: "queued" | "claimed" | "sent" | "failed" | "unknown" | "delivered";
}

const HOUR = 3_600_000;

// Aim for immediate dispatch for every cohort. Count from sending, including late-read post.
function deadlines(row: Work) {
  const start = new Date(row.notified_at);
  const day = ukDate(start);
  let ack = new Date(start.getTime() + 24 * HOUR);
  if (row.channel === "post") {
    let last = day;
    for (let i = 0; i < 3; i++) last = workingDayFrom(addDays(last, 1));
    ack = endOfUkDay(last);
  }
  return { ack, refund: endOfUkDay(addDays(day, 14)) };
}

function problem(row: Work, now: Date, pending: boolean) {
  const { ack, refund } = deadlines(row);
  const issues: string[] = [];
  const left = (date: Date) => date.getTime() - now.getTime();
  if (row.ack_state !== "delivered" &&
    (row.retry_unconfirmed || ["failed", "unknown", "queued"].includes(row.ack_state) || left(ack) <= 6 * HOUR)) {
    issues.push(`acknowledgement ${row.ack_state}, ${left(ack) <= 0 ? "overdue" : "due"} ${ack.toISOString()}`);
  }
  if (row.check_end) issues.push("check the end date and later charges now, correct the notice or refund as needed");
  if (pending) {
    issues.push(row.action === "cancel" ? "check renewal cancellation now" :
      `check cancellation and refund now, ${left(refund) <= 0 ? "overdue" : left(refund) <= 48 * HOUR ? "due soon" : "due"} ${refund.toISOString()}`);
  }
  return issues.length ? `${row.key} (${row.action}) — ${issues.join(". ")}` : null;
}

/** Only opaque request keys go to support. Repeated identical alerts share a key for six hours. */
async function alertBen(sender: EmailSender, lines: string[], now: Date) {
  const text = ["Check notice_acknowledgements by key. Verify delivery and Stripe before intervening. See docs/notices/NOTICES.md.", ...lines].join("\n");
  const digest = createHash("sha256").update(text).digest("hex");
  await sender.send({ to: "hello@keepwise.uk", subject: "KeepWise cancellations need attention", text,
    html: `<pre>${text}</pre>`, idempotencyKey: `cancellation-support:${Math.floor(now.getTime() / (6 * HOUR))}:${digest}` });
}

/** Run from the authenticated notices scheduler, including when the email provider is down. */
export async function recoverCancellations(db: SupabaseClient, sender: EmailSender | null, origin: string, now: Date, dryRun: boolean) {
  let sendUnavailable = false;
  try {
    await runNotices(db, sender, { origin, now, dryRun, only: { acknowledgement: null } });
  } catch { sendUnavailable = true; }

  const { data, error } = await db.rpc("kwn_cancellation_work", { at: now.toISOString() });
  if (error || !Array.isArray(data)) throw new Error("cancellation_work_unavailable");
  const alerts: string[] = [];
  let recovered = 0;
  for (const row of data as Work[]) {
    let pending = row.billing_pending;
    if (pending && !dryRun) {
      try {
        const sub = await memberSubscription(db, { id: row.user_id }, row.subscription_id);
        if (sub) {
          const result = await processCancellation(db, sub, row, "recovery");
          pending = result === false;
          if (result === true) recovered++;
        }
      } catch { /* Leave the original notice open for retry and alert below. */ }
    }
    const issue = problem(row, now, pending);
    if (issue) alerts.push(issue);
  }
  if (!dryRun && alerts.length) {
    console.error("cancellation_needs_support", { count: alerts.length });
    if (sender) await alertBen(sender, alerts, now);
  }
  if (sendUnavailable || (!dryRun && !sender)) throw new Error("cancellation_sender_unavailable");
  return { dryRun, outstanding: data.length, recovered, needsSupport: alerts.length };
}
