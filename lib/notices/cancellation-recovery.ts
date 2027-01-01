import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CHECKOUT_CALLS, recheckCheckout, stripeConfig } from "../billing/fulfilment";
import { refundPayment, settleOwedRefunds } from "../billing/subscription-events";
import { memberSubscription } from "../billing/membership-account";
import { addDays, endOfUkDay, ukDate } from "../billing/uk-days.mjs";
import { ackDeadline } from "./ack-deadline";
import { processCancellation, type Cancellation } from "./acknowledgement";
import { giftMode, runNotices, SUPPORT_EMAILS_A_DAY, supportPlace } from "./job";
import { RequestBudget } from "./request-budget";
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
  return { ack: ackDeadline(row.channel, start), refund: endOfUkDay(addDays(ukDate(start), 14)) };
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
/** The most calls one refund, and one cancellation with its refund, normally take. Neither starts without room for them. */
const GIFT_CALLS = 5;
export const CANCELLATION_CALLS = 21;
/** Left for the gift list, the held refunds, the payment list and support's email. */
const LAST_CALLS = 5;
/** Of those, support's email: its place, then the email. */
const SUPPORT_CALLS = 2;
const TICK_MS = 5 * 60_000;
/** Starts one further along on each run, so one that always fails never keeps the others waiting. */
const inTurn = <T,>(rows: T[], now: Date): T[] => {
  const from = rows.length ? Math.floor(now.getTime() / TICK_MS) % rows.length : 0;
  return [...rows.slice(from), ...rows.slice(0, from)];
};

/** Cancelled gifts whose money or record is still owed. Never lets a fault here hold back a membership. */
async function recoverGifts(db: SupabaseClient, budget: RequestBudget, now: Date, dryRun: boolean) {
  const { data, error } = await db.rpc("kws_gift_refund_work", { at: now.toISOString(), mode: giftMode() });
  if (error || !Array.isArray(data)) return { outstanding: 0, alerts: ["gift refunds: the list could not be read, check kws_gift_refund_work"] };
  const alerts: string[] = [];
  for (const row of inTurn(data as GiftWork[], now)) {
    const notified_at = row.requested_at; const { ack, refund } = deadlines({ channel: "account", notified_at });
    const left = (date: Date) => date.getTime() - now.getTime();
    const issues: string[] = [];
    if (row.refund_due) {
      let sent = false;
      if (!dryRun && budget.room(GIFT_CALLS + LAST_CALLS)) {
        try {
          const config = stripeConfig();
          if (!config) throw new Error("billing_unavailable");
          // The first key is the buyer's own (lib/billing/gift-refund.ts). A closed one is never asked for again.
          await refundPayment(row.payment, row.amount, config, db, budget.fetch(fetch, LAST_CALLS), `kws-gift-refund-${row.payment}`); sent = true;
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
async function heldRefunds(db: SupabaseClient, budget: RequestBudget, now: Date, dryRun: boolean): Promise<string[]> {
  let left: number;
  try { left = await settleOwedRefunds(db, stripeConfig(), now, budget.fetch(fetch, SUPPORT_CALLS + 1), dryRun, () => budget.room(GIFT_CALLS + SUPPORT_CALLS + 1)); }
  catch { return ["failed refunds: the list could not be read, check kws_refund_holds"]; }
  return left ? [`failed refunds: ${left} to return by hand, check kws_refund_holds and "A refund that failed" in docs/launch/SUBSCRIPTIONS.md`] : [];
}

/** Paid checkouts we were never told about, and payments a bank is asking about (H03 J01-1, J01-3). Told on every run until each is closed. */
async function checkPayments(db: SupabaseClient, budget: RequestBudget, now: Date, dryRun: boolean): Promise<string[]> {
  const { data, error } = await db.rpc("kws_payment_work", { at: now.toISOString(), mode: giftMode() });
  if (error || !Array.isArray(data)) return ["payments: the list could not be read, check kws_payment_work"];
  const alerts: string[] = []; const config = stripeConfig();
  for (const row of data as { kind: "dispute" | "checkout"; id: string; session: string; made: string; stuck: boolean; due: boolean }[]) {
    if (row.kind === "dispute") { alerts.push(`dispute:${row.id} — a bank is asking about this payment, see "A payment dispute" in docs/launch/SUBSCRIPTIONS.md`); continue; }
    let stuck = row.stuck;
    if (row.due && config && !dryRun && budget.room(CHECKOUT_CALLS + SUPPORT_CALLS + 1)) {
      const outcome = await recheckCheckout(row, config, db, now, budget.fetch(fetch, SUPPORT_CALLS + 1));
      // Not noted: it stays on the list and is looked at again on the next run.
      if (!(await db.rpc("kws_note_checkout", { intent: row.id, outcome })).error) stuck = outcome === "stuck";
    }
    if (stuck) alerts.push(`checkout:${row.id} — check this payment at Stripe now, see "Paid, but nothing opened" in docs/launch/SUBSCRIPTIONS.md`);
  }
  return alerts;
}

/** Only opaque request keys go to support. Each run starts at a different place in the work, so the lines are sorted. Repeated identical alerts share a key for six hours. */
async function alertBen(db: SupabaseClient, sender: EmailSender, budget: RequestBudget, lines: string[], now: Date): Promise<boolean> {
  const text = ["Check notice_acknowledgements by key. Verify delivery and Stripe before intervening. See docs/notices/NOTICES.md.", ...[...lines].sort()].join("\n");
  const digest = createHash("sha256").update(text).digest("hex");
  const idempotencyKey = `cancellation-support:${Math.floor(now.getTime() / (6 * HOUR))}:${digest}`;
  // Two of the day's support emails are kept for the one about reminders (owner-alert.ts).
  if (!await supportPlace(db, sender, idempotencyKey, now, SUPPORT_EMAILS_A_DAY - 2)) return false;
  budget.spend();
  await sender.send({ to: "hello@keepwise.uk", subject: "KeepWise cancellations need attention", text, html: `<pre>${text}</pre>`, idempotencyKey });
  return true;
}

/** Run from the authenticated notices scheduler, including when the email provider is down. */
export async function recoverCancellations(client: SupabaseClient, sender: EmailSender | null, origin: string, now: Date, dryRun: boolean) {
  const budget = new RequestBudget(); const db = budget.db(client);
  let sendUnavailable = false;
  try {
    // Half the run at most, so a busy hour of records never holds up the refunds behind it, or the other way round.
    const sent = await runNotices(db, sender, { origin, now, dryRun, only: { acknowledgement: null }, budget, keep: CANCELLATION_CALLS + GIFT_CALLS + LAST_CALLS + 1 });
    // The provider took none of them, which it reports without a fault (roll-106 Q04 J01-5). Everything else below still runs first.
    sendUnavailable = !dryRun && !!sent.providerRefused;
  } catch { sendUnavailable = true; }

  const { data, error } = await db.rpc("kwn_cancellation_work", { at: now.toISOString() });
  if (error || !Array.isArray(data)) throw new Error("cancellation_work_unavailable");
  const alerts: string[] = [];
  let recovered = 0; let waiting = 0;
  for (const row of inTurn(data as Work[], now)) {
    let pending = row.billing_pending;
    // No room left: it goes on the next run, minutes later, and is still told to support below if it is late.
    if (pending && !dryRun && !budget.room(CANCELLATION_CALLS + LAST_CALLS)) waiting++;
    else if (pending && !dryRun) {
      try {
        const sub = await memberSubscription(db, { id: row.user_id }, row.subscription_id);
        if (sub) {
          const result = await processCancellation(db, sub, row, "recovery", budget.fetch(fetch, LAST_CALLS));
          pending = result === false;
          if (result === true) recovered++;
        }
      } catch { /* Leave the original notice open for retry and alert below. */ }
    }
    const issue = problem(row, now, pending);
    if (issue) alerts.push(issue);
  }
  const gifts = await recoverGifts(db, budget, now, dryRun);
  alerts.push(...gifts.alerts, ...await heldRefunds(db, budget, now, dryRun), ...await checkPayments(db, budget, now, dryRun));
  let alerted: boolean | undefined;
  if (!dryRun && alerts.length) {
    console.error("cancellation_needs_support", { count: alerts.length });
    if (sender) alerted = await alertBen(db, sender, budget, alerts, now);
  }
  if (sendUnavailable || (!dryRun && !sender)) throw new Error("cancellation_sender_unavailable");
  return { dryRun, outstanding: data.length + gifts.outstanding, recovered, waiting, needsSupport: alerts.length,
    // Today's few support emails have gone. What needs doing is still here and in the ledger.
    ...(alerted === false ? { supportEmail: "limit" as const } : {}) };
}
