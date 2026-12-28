import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { stripeConfig } from "../billing/fulfilment";
import { refundPayment, settleOwedRefunds } from "../billing/subscription-events";
import { memberSubscription } from "../billing/membership-account";
import { addDays, endOfUkDay, ukDate, workingDayFrom } from "../billing/uk-days.mjs";
import { processCancellation, type Cancellation } from "./acknowledgement";
import { giftMode, runNotices } from "./job";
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
function deadlines(row: Pick<Work, "channel" | "notified_at">) {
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

interface GiftWork { intent: string; payment: string; amount: number; requested_at: string; refund_due: boolean;
  ack_state: Work["ack_state"] | "none"; retry_unconfirmed: boolean }
/** Retried in small groups, so a run stays inside the host's limit on outgoing calls. */
const GIFTS_PER_RUN = 10;

/** Cancelled gifts whose money or record is still owed. Never lets a fault here hold back a membership. */
async function recoverGifts(db: SupabaseClient, now: Date, dryRun: boolean) {
  const { data, error } = await db.rpc("kws_gift_refund_work", { at: now.toISOString(), mode: giftMode() });
  if (error || !Array.isArray(data)) return { outstanding: 0, alerts: ["gift refunds: the list could not be read, check kws_gift_refund_work"] };
  const alerts: string[] = []; let tried = 0;
  for (const row of data as GiftWork[]) {
    const notified_at = row.requested_at; const { ack, refund } = deadlines({ channel: "account", notified_at });
    const left = (date: Date) => date.getTime() - now.getTime();
    const issues: string[] = [];
    if (row.refund_due) {
      let sent = false;
      if (!dryRun && tried < GIFTS_PER_RUN) {
        tried++;
        try {
          const config = stripeConfig();
          if (!config) throw new Error("billing_unavailable");
          // The first key is the buyer's own (lib/billing/gift-refund.ts). A closed one is never asked for again.
          await refundPayment(row.payment, row.amount, config, db, fetch, `kws-gift-refund-${row.payment}`); sent = true;
        } catch { /* Told below, and tried again on the next run. */ }
      }
      // Stripe's own message marks it refunded, usually within a minute.
      if (!sent || now.getTime() - Date.parse(notified_at) > HOUR) issues.push(`check the gift refund at Stripe now, ${left(refund) <= 0 ? "overdue" : "due"} ${refund.toISOString()}`);
    }
    if (row.ack_state !== "none" && row.ack_state !== "delivered" &&
      (row.retry_unconfirmed || ["failed", "unknown", "queued"].includes(row.ack_state) || left(ack) <= 6 * HOUR)) {
      issues.push(`acknowledgement ${row.ack_state}, ${left(ack) <= 0 ? "overdue" : "due"} ${ack.toISOString()}`);
    }
    if (issues.length) alerts.push(`gift:${row.intent} — ${issues.join(". ")}`);
  }
  return { outstanding: data.length, alerts };
}

/** Finishes the refunds we owe, then says how many need a person. Told on every run until each is closed (docs/launch/SUBSCRIPTIONS.md). */
async function heldRefunds(db: SupabaseClient, now: Date, dryRun: boolean): Promise<string[]> {
  let left: number;
  try { left = await settleOwedRefunds(db, stripeConfig(), now, fetch, dryRun); }
  catch { return ["failed refunds: the list could not be read, check kws_refund_holds"]; }
  return left ? [`failed refunds: ${left} to return by hand, check kws_refund_holds and "A refund that failed" in docs/launch/SUBSCRIPTIONS.md`] : [];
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
  const gifts = await recoverGifts(db, now, dryRun);
  alerts.push(...gifts.alerts, ...await heldRefunds(db, now, dryRun));
  if (!dryRun && alerts.length) {
    console.error("cancellation_needs_support", { count: alerts.length });
    if (sender) await alertBen(sender, alerts, now);
  }
  if (sendUnavailable || (!dryRun && !sender)) throw new Error("cancellation_sender_unavailable");
  return { dryRun, outstanding: data.length + gifts.outstanding, recovered, needsSupport: alerts.length };
}
