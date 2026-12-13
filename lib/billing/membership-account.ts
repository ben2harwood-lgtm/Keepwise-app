/**
 * KW-S2 step 4: the member's own auto-renewing membership on the account page: cancel and undo,
 * end a failed renewal now, or refund a payment still inside a refund right (design:
 * docs/launch/SUBSCRIPTIONS.md; rules: ./subscription.ts).
 *
 * Ownership comes only from our own records, found by the signed-in adult's id. Every change goes to
 * Stripe first; our records follow through the verified webhooks, never from here.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccessUser } from "../access";
import { accessOpen, endDateWords } from "../membership";
import { gbpPence, isPlan, plans } from "../pricing";
import { type StripeConfig, stripeRequest, modeObject, list, object, providerId } from "./fulfilment";
import { expectedPence, refundPaymentsSince, unrefundedSince, type Plan } from "./subscription-events";
import { refundRight, cancelEnds, type RefundRight } from "./subscription";

export interface MemberPayment {
  invoice: string; paymentId: string; amountPence: number; renewal: boolean; paidAt: string; periodEnd: string; refunded: boolean;
  /** When this payment's cancellation information was sent on a durable medium (null: not yet). */
  cancelInfoAt: string | null;
}
export interface MemberSubscription {
  id: string; intentId: string; providerSubscription: string; plan: Plan; status: string; cancelAtPeriodEnd: boolean;
  checkoutPlan?: Plan; upgradeInvoice?: string | null;
  accessStarts: string; currentPeriodEnd: string; endedAt: string | null; payments: MemberPayment[];
}

const LIVE = ["active", "trialing", "past_due"];

type SubscriptionDetails = Omit<MemberSubscription, "payments">;

/** The adult's latest subscription. The plan and dashboard don't need the payment history. */
export async function subscriptionDetails(db: SupabaseClient, adult: AccessUser): Promise<SubscriptionDetails | null> {
  const subs = await db.from("billing_subscriptions")
    .select("id,user_id,intent_id,provider_subscription,plan,checkout_plan,upgrade_invoice,status,cancel_at_period_end,access_starts,current_period_end,ended_at,created_at")
    .eq("user_id", adult.id);
  if (subs.error || !Array.isArray(subs.data)) throw new Error("membership_unavailable");
  const rows = subs.data.filter((row) => row.user_id === adult.id)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const row = rows[0];
  if (!row) return null;
  if (!isPlan(row.plan)) throw new Error("membership_unavailable");
  return {
    id: row.id, intentId: row.intent_id, providerSubscription: row.provider_subscription, plan: row.plan, status: row.status,
    checkoutPlan: row.checkout_plan ?? row.plan, upgradeInvoice: row.upgrade_invoice ?? null,
    cancelAtPeriodEnd: row.cancel_at_period_end === true, accessStarts: row.access_starts, currentPeriodEnd: row.current_period_end,
    endedAt: row.ended_at ?? null,
  };
}

/** The adult's latest subscription with its payments, newest first; null when there is none. Read errors throw. */
export async function memberSubscription(db: SupabaseClient, adult: AccessUser): Promise<MemberSubscription | null> {
  const sub = await subscriptionDetails(db, adult);
  if (!sub) return null;
  const pays = await db.from("billing_payments")
    .select("subscription_id,invoice_id,payment_id,amount_pence,renewal,paid_at,period_end,refunded,cancel_info_at").eq("subscription_id", sub.id);
  if (pays.error || !Array.isArray(pays.data)) throw new Error("membership_unavailable");
  return {
    ...sub,
    payments: pays.data.filter((p) => p.subscription_id === sub.id).map((p) => ({
      invoice: p.invoice_id, paymentId: p.payment_id, amountPence: p.amount_pence, renewal: p.renewal === true,
      paidAt: p.paid_at, periodEnd: p.period_end, refunded: p.refunded === true, cancelInfoAt: p.cancel_info_at ?? null,
    })).sort((a, b) => Date.parse(b.paidAt) - Date.parse(a.paidAt)),
  };
}

const cancel = { value: "cancel", label: "Cancel renewal" } as const;
const resume = { value: "resume", label: "Keep my membership" } as const;
export type RenewalState =
  | { kind: "renews"; message: string; control: typeof cancel; amount: string; date: string }
  | { kind: "ends"; message: string; control: typeof resume }
  | { kind: "past_due"; message: string; control: typeof cancel | typeof resume }
  | { kind: "ended" | "covered" | "one-off"; message: string; control: null };

export const ukDay = (value: string | Date) => new Date(value).toLocaleDateString("en-GB", {
  day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London",
});

/** Only the adult's own subscription can offer a billing action. Household access carries no payer details. */
export function renewalState(sub: SubscriptionDetails | null, adult?: AccessUser): RenewalState {
  if (!sub) {
    const end = adult?.accessEndsAt;
    if (adult?.viaHousehold) return { kind: "covered", control: null, message: end && accessOpen(end)
      ? `Another adult in your household covers your library access until ${endDateWords(end)} unless their membership ends sooner. Leaving the household ends your access.`
      : "Your library access came from a membership in your household, and it has ended." };
    return { kind: "one-off", control: null, message: end ? `Your membership runs until ${endDateWords(end)}.` : "" };
  }
  if (sub.upgradeInvoice && sub.status === "canceled" && sub.plan !== "plus-year" && sub.endedAt && accessOpen(sub.endedAt)) {
    return { kind: "covered", control: null, message: `Your Family membership runs until ${ukDay(sub.endedAt)}. It will not renew.` };
  }
  if (sub.endedAt || !LIVE.includes(sub.status)) return { kind: "ended", control: null,
    message: `Your membership has ended${sub.endedAt ? ` (${ukDay(sub.endedAt)})` : ""}.` };
  if (sub.status === "past_due") return { kind: "past_due", control: sub.cancelAtPeriodEnd ? resume : cancel,
    message: "Your renewal payment failed." };
  const date = ukDay(sub.currentPeriodEnd);
  if (sub.cancelAtPeriodEnd) return { kind: "ends", control: resume,
    message: `Your membership will not renew. It ends on ${date}.` };
  const interval = plans[sub.plan].interval;
  const amount = gbpPence(nextRenewalPence(sub));
  return { kind: "renews", control: cancel, amount, date: sub.currentPeriodEnd,
    message: `It renews on ${date} at ${amount} a ${interval} unless you cancel.` };
}

/** The amount the next renewal will charge. */
export function nextRenewalPence(sub: SubscriptionDetails): number {
  return expectedPence(sub.plan);
}

/** Which right, if any, lets this payment be refunded now, and until when. */
export function paymentRefund(payment: MemberPayment, now = new Date()): { right: RefundRight; until: Date | null } {
  const period = { paidAt: new Date(payment.paidAt), renewal: payment.renewal, refunded: payment.refunded,
    cancelInfoAt: payment.cancelInfoAt ? new Date(payment.cancelInfoAt) : null };
  const right = refundRight(period, now);
  if (!right) return { right: null, until: null };
  return { right, until: cancelEnds(period) };
}

async function liveSubscription(config: StripeConfig, sub: MemberSubscription, fetcher: typeof fetch) {
  const provider = modeObject(await stripeRequest(config, `/v1/subscriptions/${sub.providerSubscription}`, undefined, undefined, fetcher),
    "subscription", config);
  if (provider.id !== sub.providerSubscription) throw new Error("stripe_subscription");
  return provider;
}

function endedFor(provider: Record<string, unknown>, marker: string): boolean {
  return provider.status === "canceled" && object(provider.cancellation_details ?? {}).comment === marker;
}

async function cancelImmediately(config: StripeConfig, id: string, marker: string, fetcher: typeof fetch) {
  const query = new URLSearchParams({ "cancellation_details[comment]": marker });
  const ended = modeObject(await stripeRequest(config, `/v1/subscriptions/${id}?${query}`, undefined, undefined, fetcher, "DELETE"),
    "subscription", config);
  if (ended.id !== id || ended.status !== "canceled") throw new Error("stripe_subscription");
  return ended;
}

// Keep the original end date on a retry, even when our webhook hasn't arrived yet.
function providerTime(seconds: unknown, fallback: string): string {
  const date = new Date(typeof seconds === "number" ? seconds * 1000 : NaN);
  return Number.isFinite(date.getTime()) ? date.toISOString() : fallback;
}

const END_NOW = "kws-end-now";

/** The cutoff is recorded at Stripe with the accepted cancellation (kws-end-now:<epoch seconds>), so a retry reuses it. */
function endNowCutoff(provider: Record<string, unknown>): Date | null {
  const comment = provider.status === "canceled" ? object(provider.cancellation_details ?? {}).comment : null;
  const match = typeof comment === "string" ? /^kws-end-now:(\d{1,12})$/.exec(comment) : null;
  return match ? new Date(Number(match[1]) * 1000) : null;
}

/** A failed renewal need not be the only open invoice. Never accept a partial list or another membership's invoice. */
async function openInvoices(config: StripeConfig, id: string, fetcher: typeof fetch) {
  const query = new URLSearchParams({ subscription: id, status: "open", limit: "100" });
  return list(await stripeRequest(config, `/v1/invoices?${query}`, undefined, undefined, fetcher)).map((entry) => {
    const invoice = modeObject(entry, "invoice", config);
    const parent = object(invoice.parent);
    if (invoice.status !== "open" || parent.type !== "subscription_details" ||
        object(parent.subscription_details).subscription !== id) throw new Error("stripe_invoice");
    return providerId(invoice.id, "in");
  });
}

/** The cancellation webhook can arrive before voiding finishes. Only our own accepted request can be retried. */
export async function endNow(config: StripeConfig, sub: MemberSubscription, fetcher: typeof fetch = fetch): Promise<string> {
  const pastDue = sub.status === "past_due" && !sub.endedAt;
  if (!pastDue && sub.status !== "canceled") throw new Error("membership_not_past_due");
  const startedAt = new Date();
  startedAt.setUTCMilliseconds(0); // Stripe dates captures to the second. Include the starting second.
  let provider = await liveSubscription(config, sub, fetcher);
  const id = sub.providerSubscription;
  const accepted = endNowCutoff(provider);
  if (accepted) startedAt.setTime(accepted.getTime());
  else {
    if (!pastDue || provider.status !== "past_due" || provider.ended_at !== null) throw new Error("membership_not_past_due");
    provider = await cancelImmediately(config, id, `${END_NOW}:${Math.floor(startedAt.getTime() / 1000)}`, fetcher);
  }
  // A void is terminal. Re-list on retry instead of replaying a cached Stripe v1 error with a fixed key.
  for (const invoice of await openInvoices(config, id, fetcher)) {
    const voided = modeObject(await stripeRequest(config, `/v1/invoices/${invoice}/void`, new URLSearchParams(),
      undefined, fetcher), "invoice", config);
    if (voided.id !== invoice || voided.status !== "void") throw new Error("stripe_invoice");
  }
  if ((await openInvoices(config, id, fetcher)).length) throw new Error("stripe_invoice_open");
  await refundPaymentsSince(id, startedAt, config, fetcher);
  return providerTime(provider.ended_at, sub.endedAt ?? startedAt.toISOString());
}

/** A redirect alone cannot confirm that the unpaid renewal was cleared. */
export async function endNowProgress(config: StripeConfig, sub: MemberSubscription, fetcher: typeof fetch = fetch) {
  const cutoff = endNowCutoff(await liveSubscription(config, sub, fetcher));
  if (!cutoff) return null;
  if ((await openInvoices(config, sub.providerSubscription, fetcher)).length) return "pending";
  return (await unrefundedSince(sub.providerSubscription, cutoff, config, fetcher)) ? "pending" : "complete";
}

/**
 * One-step cancel (cancel = true) or undo (cancel = false): the membership runs to the end of the
 * paid period and then stops, or carries on renewing. Setting the same value twice is harmless.
 */
export async function setRenewal(config: StripeConfig, sub: MemberSubscription, cancel: boolean,
  fetcher: typeof fetch = fetch) {
  const provider = await liveSubscription(config, sub, fetcher);
  // past_due is still running (Stripe is retrying a failed renewal), so it can be cancelled or resumed too.
  if (!LIVE.includes(String(provider.status)) || provider.ended_at !== null) throw new Error("membership_not_live");
  const updated = provider.cancel_at_period_end === cancel ? provider : modeObject(await stripeRequest(config, `/v1/subscriptions/${sub.providerSubscription}`,
    new URLSearchParams({ cancel_at_period_end: String(cancel) }), undefined, fetcher), "subscription", config);
  if (updated.id !== sub.providerSubscription || updated.cancel_at_period_end !== cancel) throw new Error("stripe_subscription");
  return { endsAt: providerTime(updated.cancel_at, sub.currentPeriodEnd), pastDue: updated.status === "past_due",
    cancelledAt: typeof updated.canceled_at === "number" ? updated.canceled_at : null };
}

/**
 * Full refund of one payment, which ends the membership straight away (terms section 6). The
 * subscription is ended first so no renewal can be charged meanwhile, then the payment is refunded
 * in full. Both steps are safe to repeat: an ended subscription is left alone, and the refund
 * carries a fixed idempotency key per payment.
 */
export async function refundAndEnd(config: StripeConfig, sub: MemberSubscription, payment: MemberPayment,
  now = new Date(), fetcher: typeof fetch = fetch): Promise<string> {
  if (!sub.payments.some((p) => p.invoice === payment.invoice && p.paymentId === payment.paymentId)) throw new Error("payment_unknown");
  const provider = await liveSubscription(config, sub, fetcher);
  // The accepted request is recorded at Stripe on the ending itself, before any money moves. A retry of
  // an accepted request (ended for this payment's refund) may finish after the window has closed.
  const marker = `kws-refund:${payment.paymentId}`;
  const accepted = endedFor(provider, marker);
  if (!accepted && !paymentRefund(payment, now).right) throw new Error("refund_window_ended");
  const ended = provider.status === "canceled" ? provider : await cancelImmediately(config, sub.providerSubscription, marker, fetcher);
  const refund = await stripeRequest(config, "/v1/refunds", new URLSearchParams({
    payment_intent: payment.paymentId, amount: String(payment.amountPence), reason: "requested_by_customer",
  }), `kws-refund-${payment.paymentId}`, fetcher);
  if (refund.object !== "refund" || refund.payment_intent !== payment.paymentId || refund.amount !== payment.amountPence ||
      refund.currency !== "gbp" || !["succeeded", "pending"].includes(String(refund.status))) throw new Error("stripe_refund");
  return providerTime(ended.ended_at, sub.endedAt ?? now.toISOString());
}
