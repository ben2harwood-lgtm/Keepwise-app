/**
 * KW-S2 step 2: verified projection of Stripe subscription billing into kws_apply_event
 * (supabase/migrations/kws_subscriptions.sql; design docs/launch/SUBSCRIPTIONS.md).
 *
 * Same rules as the one-off projection in fulfilment.ts: the notification only names an object;
 * every fact is re-fetched from Stripe and checked before it is used, ownership comes only from
 * our own binding (billing_subscriptions, written at checkout), and anything we cannot fully
 * explain is held (the route answers 503 so Stripe retries) rather than acknowledged.
 *
 * API version 2026-10-28 (post-basil): invoices name their subscription under
 * parent.subscription_details, payments live in invoice_payments, and a subscription's period end
 * sits on its item.
 */
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { expectedPence, isPlan, plans, type Plan } from "../pricing";
export { expectedPence, type Plan } from "../pricing";
import { upgradeStartWording, type CheckoutIntent } from "../checkout";
import { addDays } from "./uk-days.mjs";
import { billingDate, firstRenewal, followingRenewal, isRunningSubscriptionStatus, refundRight, ukDate } from "./subscription";
import { type StripeConfig, validatePrice, stripeRequest, object, providerId, modeObject, refundModeMatches, timestamp, list, refundsFor } from "./fulfilment";

export const SUBSCRIPTION_EVENT_TYPES = ["invoice.paid", "invoice.payment_failed",
  "customer.subscription.updated", "customer.subscription.deleted"] as const;
const REFUND_EVENT_TYPES = ["charge.refunded", "refund.created", "refund.updated", "refund.failed"];
const STATUSES = ["incomplete", "incomplete_expired", "trialing", "active", "past_due", "canceled", "unpaid", "paused"];

interface Base { version: 1; id: string; occurredAt: string; subscription: string }
export interface InvoicePaid extends Base { kind: "invoice_paid"; invoice: string; paymentId: string; amountPence: number;
  currency: "GBP"; renewal: boolean; paidAt: string; periodEnd: string; familyInvoice?: string; upgradeAttempt?: string }
export interface InvoiceRefunded extends Base { kind: "invoice_refunded"; invoice: string; paymentId: string;
  family?: { invoice: string; cancelInfoAt: string | null; restore: boolean } }
export interface SubscriptionState extends Base { kind: "subscription_state"; status: string; periodEnd: string;
  cancelAtPeriodEnd: boolean; endedAt: string | null }
export type SubscriptionEvent = InvoicePaid | InvoiceRefunded | SubscriptionState;

export function isSubscriptionEventType(type: unknown): boolean {
  return (SUBSCRIPTION_EVENT_TYPES as readonly string[]).includes(String(type));
}

/** A provider time that may lie in the future (a period end). */
function instant(value: unknown): string {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) throw new Error("stripe_time");
  return new Date(value * 1000).toISOString();
}

export function invoiceSubscription(invoice: Record<string, unknown>): string {
  const parent = object(invoice.parent);
  if (parent.type !== "subscription_details") throw new Error("stripe_invoice_parent");
  return providerId(object(parent.subscription_details).subscription, "sub");
}

function subscriptionPeriod(invoice: Record<string, unknown>) {
  const lines = list(invoice.lines).filter((line) => object(line.parent ?? {}).type === "subscription_item_details");
  if (lines.length !== 1) throw new Error("stripe_invoice_lines");
  return object(lines[0].period);
}

export async function fetchInvoice(id: string, config: StripeConfig, fetcher: typeof fetch): Promise<Record<string, unknown>> {
  const invoice = modeObject(await stripeRequest(config, `/v1/invoices/${id}?expand[]=payments`, undefined, undefined, fetcher), "invoice", config);
  if (invoice.id !== id) throw new Error("stripe_invoice");
  return invoice;
}

interface Binding {
  intent_id: string; contract_made: string; billing_intents: { price_id: string };
  plan: Plan; access_starts: string; provider_subscription: string; checkout_plan: Plan;
  family_invoice: string | null; upgrade_day: string | null; upgrade_due: number | null;
  upgrade_price: string | null; upgrade_invoice: string | null;
}

async function boundSubscription(db: SupabaseClient, subscription: string): Promise<Binding> {
  const result = await db.from("billing_subscriptions").select(
    "intent_id,plan,access_starts,contract_made,provider_subscription,checkout_plan,family_invoice,upgrade_day,upgrade_due,upgrade_price,upgrade_invoice,billing_intents!billing_subscriptions_intent_id_fkey(price_id)")
    .eq("provider_subscription", subscription).single();
  const row = result.data as Binding | null;
  // Not bound yet (checkout completion still in flight): hold so Stripe retries.
  if (result.error || !row || row.provider_subscription !== subscription ||
      !isPlan(row.plan) || !Number.isFinite(Date.parse(row.access_starts))) {
    throw new Error("subscription_binding");
  }
  return row;
}

// A Plus upgrade changes the current item, but the original checkout still prices earlier invoices.
function boundPrice(bound: Binding, plan: Plan) {
  return providerId(plan === "plus-year" && bound.upgrade_invoice ? bound.upgrade_price : object(bound.billing_intents).price_id, "price");
}

function subscriptionItem(sub: Record<string, unknown>) {
  const items = list(sub.items);
  if (items.length !== 1 || items[0].quantity !== 1 || sub.currency !== "gbp") throw new Error("stripe_subscription_items");
  return items[0];
}

/** Compare both boundaries with the original day, even after a short February. */
function checkMonthlyPeriod(anchor: Date, start: Date, end: Date) {
  if (start < anchor || billingDate(anchor, start, 0).getTime() !== start.getTime() ||
      billingDate(anchor, start, 1).getTime() !== end.getTime()) throw new Error("stripe_invoice_period");
}

async function verifiedSubscription(id: string, bound: Binding, config: StripeConfig, fetcher: typeof fetch) {
  const sub = modeObject(await stripeRequest(config, `/v1/subscriptions/${id}`, undefined, undefined, fetcher), "subscription", config);
  if (sub.id !== id || !STATUSES.includes(String(sub.status)) || typeof sub.cancel_at_period_end !== "boolean") {
    throw new Error("stripe_subscription");
  }
  const item = subscriptionItem(sub);
  // A refund can restore Family access locally, but the cancelled Stripe item stays on Plus.
  const itemPlan = bound.upgrade_invoice ? "plus-year" : bound.plan;
  validatePrice(item.price, { plan: itemPlan, priceId: boundPrice(bound, itemPlan), amountPence: expectedPence(itemPlan) }, config, true);
  if (itemPlan === "family-month") {
    const anchor = new Date(bound.contract_made);
    if (instant(sub.billing_cycle_anchor) !== anchor.toISOString()) throw new Error("stripe_monthly_anchor");
    checkMonthlyPeriod(anchor, new Date(instant(item.current_period_start)), new Date(instant(item.current_period_end)));
  }
  return { sub, item, itemPlan, cancelAtPeriodEnd: sub.cancel_at_period_end };
}

async function stateProjection(eventId: string, occurredAt: string, subscriptionId: string, config: StripeConfig,
  db: SupabaseClient, fetcher: typeof fetch): Promise<SubscriptionState> {
  const bound = await boundSubscription(db, subscriptionId);
  const { sub, item, cancelAtPeriodEnd } = await verifiedSubscription(subscriptionId, bound, config, fetcher);
  return { version: 1, id: eventId, kind: "subscription_state", occurredAt, subscription: subscriptionId,
    status: String(sub.status), periodEnd: instant(item.current_period_end), cancelAtPeriodEnd,
    endedAt: sub.ended_at === null ? null : instant(sub.ended_at) };
}

/** A charge can be created before capture. Only its balance transaction dates the payment. */
function captureTime(charge: Record<string, unknown>): string {
  try {
    const balance = object(charge.balance_transaction);
    if (charge.status === "succeeded" && charge.paid === true && charge.captured === true && charge.amount_captured === charge.amount &&
        balance.object === "balance_transaction" && balance.source === charge.id && balance.type === "charge" &&
        balance.amount === charge.amount && balance.currency === "gbp") return timestamp(balance.created);
  } catch {
    // Missing or malformed capture data is held for retry just like a mismatched transaction.
  }
  throw new Error("stripe_capture_time");
}

/** The one succeeded card payment behind a paid invoice, checked down to the captured balance transaction. */
async function verifiedInvoicePayment(invoice: Record<string, unknown>, invoiceId: string, amount: number, config: StripeConfig,
  fetcher: typeof fetch): Promise<{ paymentId: string; paidAt: string }> {
  const paid = list(invoice.payments).filter((p) => p.status === "paid");
  if (paid.length !== 1) throw new Error("stripe_invoice_payments");
  const record = paid[0]; const pay = object(record.payment);
  if (record.object !== "invoice_payment" || record.invoice !== invoiceId || record.amount_paid !== amount ||
      record.currency !== "gbp" || pay.type !== "payment_intent") throw new Error("stripe_invoice_payments");
  const paymentId = providerId(pay.payment_intent, "pi");
  const payment = modeObject(await stripeRequest(config, `/v1/payment_intents/${paymentId}`, undefined, undefined, fetcher), "payment_intent", config);
  if (payment.id !== paymentId || payment.status !== "succeeded" || payment.amount !== amount ||
      payment.amount_received !== amount || payment.currency !== "gbp") throw new Error("stripe_payment");
  const chargeId = providerId(payment.latest_charge, "ch");
  const charge = modeObject(await stripeRequest(config, `/v1/charges/${chargeId}?expand[]=balance_transaction`, undefined, undefined, fetcher), "charge", config);
  if (charge.id !== chargeId || charge.payment_intent !== paymentId || charge.amount !== amount ||
      charge.currency !== "gbp") throw new Error("stripe_charge");
  return { paymentId, paidAt: captureTime(charge) };
}

/** An invoice total alone cannot distinguish a full plan period from adjustments or a plan switch. */
function paidPeriodEnd(invoice: Record<string, unknown>, bound: { plan: Plan; priceId: string; contractMade: string }, paidAt: string): string {
  const lines = list(invoice.lines);
  if (lines.length !== 1) throw new Error("stripe_invoice_lines");
  const line = lines[0];
  const parent = object(line.parent);
  const pricing = object(line.pricing);
  if (parent.type !== "subscription_item_details" || object(parent.subscription_item_details).proration !== false ||
      pricing.type !== "price_details" || object(pricing.price_details).price !== bound.priceId ||
      line.quantity !== 1 || line.currency !== "gbp" || line.amount !== expectedPence(bound.plan)) {
    throw new Error("stripe_invoice_line");
  }
  const first = invoice.billing_reason === "subscription_create";
  const period = object(line.period);
  const start = new Date(instant(period.start));
  const end = new Date(instant(period.end));
  if (end <= start || end <= new Date(paidAt)) throw new Error("stripe_invoice_period");
  if (bound.plan === "family-month") {
    // No custom anchor or trial on monthly checkout. Capture can be later than the order.
    const anchor = new Date(bound.contractMade);
    if (first !== (start.getTime() === anchor.getTime())) throw new Error("stripe_invoice_period");
    checkMonthlyPeriod(anchor, start, end);
    return end.toISOString();
  }
  if (bound.plan === "plus-year" && ![365, 366].includes((end.getTime() - start.getTime()) / 86_400_000)) {
    throw new Error("stripe_invoice_period");
  }
  // Only the first annual period is adjusted. The invoice keeps its original cycle on replay.
  return first ? firstRenewal(new Date(paidAt)).toISOString() : end.toISOString();
}

/** A price change is payable only against the precise quote saved before the Stripe write. */
async function upgradeTerms(invoice: Record<string, unknown>, bound: Binding, db: SupabaseClient) {
  const { family_invoice: familyInvoice, upgrade_due: due, upgrade_price: price, upgrade_day: day } = bound;
  const details = object(object(invoice.parent).subscription_details);
  const { kws_upgrade: token, kws_upgrade_attempt: attempt } = object(details.metadata);
  const full = expectedPence("plus-year");
  if (!bound.intent_id || !familyInvoice || !day || !price || !due || due > full ||
      (bound.upgrade_invoice && bound.upgrade_invoice !== invoice.id) ||
      typeof attempt !== "string" || !/^[1-9]\d*$/.test(attempt) ||
      token !== [familyInvoice, day, due].join(".")) throw new Error("upgrade_binding");
  const lines = list(invoice.lines);
  const term = lines.find(l => object(l.parent).type === "subscription_item_details");
  const credit = lines.find(l => object(l.parent).type === "invoice_item_details");
  const adjustment = credit ? credit.amount : 0;
  if (!term || term.amount !== full || term.quantity !== 1 || term.currency !== "gbp" ||
      object(object(term.pricing).price_details).price !== price ||
      lines.length !== (due === full ? 1 : 2) ||
      (credit && credit.currency !== "gbp") || typeof adjustment !== "number" || !Number.isSafeInteger(adjustment)) throw new Error("upgrade_lines");
  const amount = full + adjustment;
  if (amount !== due) throw new Error("upgrade_lines");
  const period = object(term.period);
  const start = new Date(timestamp(period.start));
  const startDay = ukDate(start);
  if (startDay !== day && startDay !== addDays(day, 1)) throw new Error("upgrade_period");
  const end = followingRenewal(start, false);
  if (instant(period.end) !== end.toISOString()) throw new Error("upgrade_period");

  // Only the invoice's attempt identifies consent. Check elapsed time at Stripe's whole-second precision.
  const created = timestamp(invoice.created);
  const { data, error } = await db.rpc("kws_upgrade_request", { intent: bound.intent_id, attempt, created });
  if (error || !data || data.length !== 1) throw new Error("upgrade_period");
  const [request] = data;
  const prepared = new Date(request.requested_at);
  const elapsed = Date.parse(created) / 1000 - Math.floor(prepared.getTime() / 1000);
  if (!(elapsed >= 0 && elapsed <= 3600) || ukDate(prepared) !== day ||
      request.wording !== upgradeStartWording(prepared).version) throw new Error("upgrade_period");
  return { amount, familyInvoice, attempt, periodStart: start, periodEnd: end };
}

/** The plan a bill is for. A Plus upgrade changes the current plan, never the bills before it. */
function billPlan(invoice: Record<string, unknown>, bound: Binding): Plan {
  // Earlier cycles ended by the UK upgrade day. Only the credited Family term can overlap Plus.
  const earlierCycle = invoice.billing_reason === "subscription_cycle" && bound.upgrade_invoice && bound.upgrade_day &&
    ukDate(new Date(instant(subscriptionPeriod(invoice).end))) <= bound.upgrade_day;
  return invoice.billing_reason === "subscription_create" || invoice.id === bound.family_invoice || earlierCycle
    ? bound.checkout_plan ?? bound.plan : bound.plan;
}

/** The end of the period a bill buys when paid at this time, once its price line and dates match the membership. */
async function billPeriodEnd(invoice: Record<string, unknown>, bound: Binding, paidAt: string, config: StripeConfig,
  fetcher: typeof fetch): Promise<string> {
  const plan = billPlan(invoice, bound);
  const periodEnd = paidPeriodEnd(invoice, { plan, priceId: boundPrice(bound, plan), contractMade: bound.contract_made }, paidAt);
  if (invoice.billing_reason === "subscription_cycle") {
    const { item, itemPlan } = await verifiedSubscription(invoiceSubscription(invoice), bound, config, fetcher);
    if (plan === "family-month" && itemPlan === plan && periodEnd > instant(item.current_period_end)) throw new Error("stripe_invoice_period");
  }
  return periodEnd;
}

/** An unpaid renewal we would record if it were paid now, so nobody is sent to pay for something we would then refuse. */
export async function payableRenewal(id: string, config: StripeConfig, db: SupabaseClient, fetcher: typeof fetch): Promise<Record<string, unknown>> {
  const invoice = await fetchInvoice(id, config, fetcher);
  if (invoice.status !== "open" || invoice.currency !== "gbp" || invoice.billing_reason !== "subscription_cycle") throw new Error("stripe_invoice");
  const bound = await boundSubscription(db, invoiceSubscription(invoice));
  const amount = expectedPence(billPlan(invoice, bound));
  if (invoice.amount_due !== amount || invoice.amount_remaining !== amount || invoice.amount_paid !== 0) throw new Error("stripe_invoice_amount");
  await billPeriodEnd(invoice, bound, new Date().toISOString(), config, fetcher);
  return invoice;
}

async function paidProjection(eventId: string, occurredAt: string, invoice: Record<string, unknown>, config: StripeConfig,
  db: SupabaseClient, fetcher: typeof fetch): Promise<InvoicePaid | null> {
  // A zero invoice never grants access.
  if (invoice.amount_due === 0 && invoice.amount_paid === 0) return null;
  const invoiceId = providerId(invoice.id, "in");
  const subscription = invoiceSubscription(invoice);
  if (invoice.status !== "paid" || invoice.currency !== "gbp") throw new Error("stripe_invoice");
  const change = invoice.billing_reason === "subscription_update";
  const renewal = change || invoice.billing_reason === "subscription_cycle";
  if (!renewal && invoice.billing_reason !== "subscription_create") throw new Error("stripe_invoice_reason");
  const bound = await boundSubscription(db, subscription);
  const upgrade = change ? await upgradeTerms(invoice, bound, db) : null;
  const plan = billPlan(invoice, bound);
  const amount = upgrade?.amount ?? expectedPence(plan);
  if (invoice.amount_paid !== amount || invoice.amount_due !== amount || invoice.amount_remaining !== 0) throw new Error("stripe_invoice_amount");

  const { paymentId, paidAt } = await verifiedInvoicePayment(invoice, invoiceId, amount, config, fetcher);

  if (!renewal && Date.parse(bound.access_starts) !== Date.parse(paidAt)) throw new Error("subscription_binding");
  if (upgrade && (+upgrade.periodStart > Date.parse(paidAt) || +upgrade.periodEnd <= Date.parse(paidAt))) throw new Error("upgrade_period");
  // Upgrade terms already verify both the annual line and the separate Family credit.
  const periodEnd = upgrade ? upgrade.periodEnd.toISOString() : await billPeriodEnd(invoice, bound, paidAt, config, fetcher);
  return { version: 1, id: eventId, kind: "invoice_paid", occurredAt, subscription, invoice: invoiceId, paymentId,
    amountPence: amount, currency: "GBP", renewal, paidAt, periodEnd,
    ...(upgrade && { familyInvoice: upgrade.familyInvoice, upgradeAttempt: upgrade.attempt }) };
}

async function fetchRefund(notification: Record<string, unknown>, config: StripeConfig, fetcher: typeof fetch) {
  if (notification.object !== "refund" || !refundModeMatches(notification, config)) throw new Error("stripe_notification");
  const refundId = providerId(notification.id, "re");
  const refund = await stripeRequest(config, `/v1/refunds/${refundId}`, undefined, undefined, fetcher);
  if (refund.id !== refundId || refund.object !== "refund" || !refundModeMatches(refund, config)) throw new Error("stripe_refund");
  return refund;
}

/** The charge, its payment and the subscription invoice it paid, or a null invoice when it was not for a subscription. */
async function chargeInvoice(chargeId: string, config: StripeConfig, fetcher: typeof fetch) {
  const charge = modeObject(await stripeRequest(config, `/v1/charges/${chargeId}`, undefined, undefined, fetcher), "charge", config);
  if (charge.id !== chargeId) throw new Error("stripe_charge");
  const paymentId = providerId(charge.payment_intent, "pi");
  const query = new URLSearchParams({ "payment[type]": "payment_intent", "payment[payment_intent]": paymentId, limit: "2" });
  const records = list(await stripeRequest(config, `/v1/invoice_payments?${query}`, undefined, undefined, fetcher));
  if (records.length === 0) return { charge, paymentId, invoiceId: null };
  if (records.length !== 1 || records[0].object !== "invoice_payment" || object(records[0].payment).payment_intent !== paymentId) {
    throw new Error("stripe_invoice_payments");
  }
  return { charge, paymentId, invoiceId: providerId(records[0].invoice, "in") };
}

/**
 * The invoice-bound refund adapter. Returns null when the refunded charge is not a subscription
 * payment, so the one-off (Checkout Session) projection handles it as before. Only full,
 * succeeded refunds are projected; anything partial or pending is held.
 */
export async function subscriptionRefundProjection(event: Record<string, unknown>, config: StripeConfig, db: SupabaseClient,
  fetcher: typeof fetch = fetch): Promise<InvoiceRefunded | null> {
  const type = String(event.type); const notification = object(object(event.data).object);
  if (!REFUND_EVENT_TYPES.includes(type)) return null;
  let chargeId: string;
  if (type === "charge.refunded") {
    modeObject(notification, "charge", config); chargeId = providerId(notification.id, "ch");
  } else {
    const refund = await fetchRefund(notification, config, fetcher);
    if (refund.status !== "succeeded") throw new Error("stripe_refund_pending");
    chargeId = providerId(refund.charge, "ch");
  }
  const { charge, paymentId, invoiceId } = await chargeInvoice(chargeId, config, fetcher);
  if (!invoiceId) return null;
  const amount = charge.amount;
  if (typeof amount !== "number" || charge.currency !== "gbp" || charge.refunded !== true || charge.amount_refunded !== amount) {
    throw new Error("stripe_partial_refund_held");
  }
  const invoice = await fetchInvoice(invoiceId, config, fetcher);
  const subscription = invoiceSubscription(invoice);
  const upgrade = invoice.billing_reason === "subscription_update";
  const occurredAt = await fullRefundTime(chargeId, amount, config, fetcher, upgrade);
  const result: InvoiceRefunded = { version: 1, id: providerId(event.id, "evt"), kind: "invoice_refunded",
    occurredAt, subscription, invoice: invoiceId, paymentId };
  if (upgrade) {
    const bound = await boundSubscription(db, subscription);
    if (bound.upgrade_invoice !== invoiceId || !bound.family_invoice || amount !== bound.upgrade_due) throw new Error("upgrade_binding");
    const { data: p, error } = await db.from("kwn_payment_dates")
      .select("invoice_id,paid_at,period_end,cancel_info_at,renewal,refunded,contract_made,renewed_at,dispatched_at,info_duty_met,info_corrected_at")
      .eq("invoice_id", bound.family_invoice).single();
    if (error || !p || p.invoice_id !== bound.family_invoice) throw new Error("upgrade_payment");
    // Use the time the refund succeeded, even if delivery is late. The database rechecks the row under lock.
    const at = new Date(occurredAt);
    const right = refundRight({ paidAt: new Date(p.paid_at), renewal: p.renewal, refunded: p.refunded,
      plan: bound.checkout_plan, contractMade: p.contract_made ? new Date(p.contract_made) : undefined,
      renewedAt: p.renewed_at ? new Date(p.renewed_at) : undefined, infoDutyMet: p.info_duty_met,
      correctedAt: p.info_corrected_at ? new Date(p.info_corrected_at) : null,
      dispatchedAt: p.dispatched_at == null ? p.dispatched_at : new Date(p.dispatched_at),
      cancelInfoAt: p.cancel_info_at ? new Date(p.cancel_info_at) : null }, at);
    result.family = { invoice: p.invoice_id, cancelInfoAt: p.cancel_info_at, restore: !!right && +at < Date.parse(p.period_end) };
  }
  return result;
}

/** Family restoration needs the last successful debit, even if the first request was pending longest. */
async function fullRefundTime(chargeId: string, amount: number, config: StripeConfig, fetcher: typeof fetch,
  upgrade = false): Promise<string> {
  const expand = upgrade ? "&expand[]=data.balance_transaction" : "";
  const { succeeded, waiting, returned } = await refundsFor("charge", chargeId, config, fetcher, expand);
  if (waiting) throw new Error("stripe_refund_pending");
  if (returned !== amount || succeeded.some((r) => typeof r.created !== "number" || !Number.isSafeInteger(r.created) || r.created <= 0)) {
    throw new Error("stripe_refund");
  }
  return timestamp(Math.max(...succeeded.map((r) => {
    if (!upgrade) return Number(r.created);
    const balance = object(r.balance_transaction);
    if (balance.object !== "balance_transaction" || balance.source !== r.id || balance.type !== "refund" ||
        balance.amount !== -Number(r.amount) || balance.currency !== r.currency ||
        typeof balance.created !== "number" || !Number.isSafeInteger(balance.created) || balance.created < Number(r.created)) {
      throw new Error("stripe_refund_time");
    }
    return balance.created;
  })));
}

/**
 * A refund always ends the membership (terms s6), however it was made: the account's "Refund this payment" ends the
 * subscription first (lib/billing/membership-account.ts refundAndEnd), and a refund made another way (in Stripe's
 * dashboard, or the hosted rehearsal's direct refund) is caught here, after it is recorded, so no renewal can be
 * charged to a household whose access the refund closed (Astra, PR 78 round 5). A renewal collected in the moment
 * before the subscription ended is refunded too (refundPaymentsAfterRefund, Astra round 6). Safe to repeat: an ended
 * subscription is left alone, and the follow-on refunds use the account's own idempotency keys.
 */
export async function endRefundedSubscription(refund: InvoiceRefunded, config: StripeConfig, db: SupabaseClient, fetcher: typeof fetch = fetch): Promise<void> {
  await endSubscription(providerId(refund.subscription, "sub"), refund.paymentId, config, fetcher);
  await refundPaymentsAfterRefund(refund.subscription, config, db, fetcher);
}

async function endSubscription(id: string, refundedPayment: string, config: StripeConfig, fetcher: typeof fetch): Promise<void> {
  const sub = modeObject(await stripeRequest(config, `/v1/subscriptions/${id}`, undefined, undefined, fetcher), "subscription", config);
  if (sub.id !== id) throw new Error("stripe_subscription");
  if (sub.status === "canceled" || sub.status === "incomplete_expired") return;
  const query = new URLSearchParams({ "cancellation_details[comment]": `kws-refund:${refundedPayment}` });
  const ended = modeObject(await stripeRequest(config, `/v1/subscriptions/${id}?${query}`, undefined, undefined, fetcher, "DELETE"),
    "subscription", config);
  if (ended.id !== id || ended.status !== "canceled") throw new Error("stripe_subscription");
}

/** A failed renewal need not be the only open invoice. Never accept a partial list or another membership's invoice. */
export async function openInvoices(config: StripeConfig, id: string, fetcher: typeof fetch, status: "open" | "uncollectible" = "open") {
  const query = new URLSearchParams({ subscription: id, status, limit: "100" });
  return list(await stripeRequest(config, `/v1/invoices?${query}`, undefined, undefined, fetcher)).map((entry) => {
    const invoice = modeObject(entry, "invoice", config);
    const parent = object(invoice.parent);
    if (invoice.status !== status || parent.type !== "subscription_details" ||
        object(parent.subscription_details).subscription !== id) throw new Error("stripe_invoice");
    return providerId(invoice.id, "in");
  });
}

/**
 * Clears every unpaid bill on a subscription that has ended. Stripe stops asking for them by itself but leaves its payment
 * page open, so a member could still pay there for a membership they no longer have.
 */
export async function voidOpenInvoices(config: StripeConfig, id: string, fetcher: typeof fetch): Promise<void> {
  // Stripe can still take payment for a bill it has marked uncollectible.
  const unpaid = async () => [...await openInvoices(config, id, fetcher), ...await openInvoices(config, id, fetcher, "uncollectible")];
  // A void is terminal. Re-list on retry instead of replaying a cached Stripe v1 error with a fixed key.
  for (const invoice of await unpaid()) {
    const voided = modeObject(await stripeRequest(config, `/v1/invoices/${invoice}/void`, new URLSearchParams(), undefined, fetcher)
      // End now and Stripe's own message about it can both get here. Whoever is second finds it already void.
      .catch(() => stripeRequest(config, `/v1/invoices/${invoice}`, undefined, undefined, fetcher)), "invoice", config);
    if (voided.id !== invoice || voided.status !== "void") throw new Error("stripe_invoice");
  }
  if ((await unpaid()).length) throw new Error("stripe_invoice_open");
}

interface SubscriptionCharge { paymentId: string; amount: number; created: string; refunded: number }

/** The first full refund and the remaining payments on the subscription, from Stripe's own record. */
async function subscriptionCharges(id: string, config: StripeConfig, fetcher: typeof fetch, renewalsAfter?: string) {
  const query = new URLSearchParams({ subscription: id, status: "paid", limit: "100", "expand[]": "data.payments" });
  const invoices = list(await stripeRequest(config, `/v1/invoices?${query}`, undefined, undefined, fetcher));
  const charges: SubscriptionCharge[] = [];
  let firstRefund: { paymentId: string; at: string } | null = null;
  for (const invoice of invoices) {
    if (invoice.object !== "invoice" || invoice.livemode !== (config.mode === "live")) throw new Error("stripe_invoice");
    if (invoiceSubscription(invoice) !== id) throw new Error("stripe_invoice");
    if (invoice.amount_paid === 0) continue;
    if (renewalsAfter) {
      // Cancel renewal leaves an existing debt payable, even if Stripe collects it later.
      if (invoice.billing_reason === "subscription_create" || timestamp(invoice.created) < renewalsAfter) continue;
      if (invoice.billing_reason !== "subscription_cycle") throw new Error("stripe_invoice_reason");
      const start = instant(subscriptionPeriod(invoice).start);
      if (start < renewalsAfter) continue;
      if (start === renewalsAfter) throw new Error("stripe_invoice_period"); // Same second: flag for support.
    }
    const paid = list(invoice.payments).filter((p) => p.status === "paid");
    if (paid.length !== 1 || object(paid[0].payment).type !== "payment_intent") throw new Error("stripe_invoice_payments");
    const paymentId = providerId(object(paid[0].payment).payment_intent, "pi");
    const payment = modeObject(await stripeRequest(config, `/v1/payment_intents/${paymentId}`, undefined, undefined, fetcher), "payment_intent", config);
    const chargeId = providerId(typeof payment.latest_charge === "string" ? payment.latest_charge : object(payment.latest_charge).id, "ch");
    const charge = modeObject(await stripeRequest(config, `/v1/charges/${chargeId}?expand[]=balance_transaction`, undefined, undefined, fetcher), "charge", config);
    if (payment.id !== paymentId || charge.id !== chargeId || charge.payment_intent !== paymentId || charge.currency !== "gbp" ||
        typeof charge.amount !== "number" || typeof charge.amount_refunded !== "number" ||
        charge.refunded !== (charge.amount_refunded === charge.amount)) throw new Error("stripe_charge");
    const created = captureTime(charge);
    if (charge.refunded) {
      const at = await fullRefundTime(chargeId, charge.amount, config, fetcher);
      if (!firstRefund || at < firstRefund.at) firstRefund = { paymentId, at };
    } else {
      charges.push({ paymentId, amount: charge.amount, created, refunded: charge.amount_refunded });
    }
  }
  return { firstRefund, charges };
}

/**
 * A refund ends the membership, so a payment taken at or after the first full refund buys nothing: the
 * household's access closed with the refund (kws_access_window). That happens when a renewal is collected between a
 * refund made outside the account and endRefundedSubscription. Each such payment is refunded in full, with the same
 * request and idempotency key as the account's own refund, so a repeat or an earlier account refund is never doubled.
 * Reads Stripe's own record, so the answer is the same whichever webhook arrives first: it runs after a refund is
 * recorded and after a renewal is recorded (Astra, PR 78 round 6). Returns the earliest fully refunded payment, or null.
 * A partly refunded later payment is held (503) for a person to look at.
 */
export async function refundPaymentsAfterRefund(subscription: string, config: StripeConfig, db: SupabaseClient, fetcher: typeof fetch = fetch): Promise<string | null> {
  const { firstRefund, charges } = await subscriptionCharges(providerId(subscription, "sub"), config, fetcher);
  if (!firstRefund) return null;
  await returnChargesSince(charges, firstRefund.at, config, db, fetcher);
  return firstRefund.paymentId;
}

/** For every cancellation, include the notification second because Stripe dates captures to whole seconds. */
export async function refundPaymentsSince(subscription: string, notifiedAt: Date, config: StripeConfig, db: SupabaseClient, fetcher: typeof fetch,
  scope: "all" | "new-renewals" = "all"): Promise<boolean> {
  const since = timestamp(Math.floor(notifiedAt.getTime() / 1000));
  const { charges } = await subscriptionCharges(providerId(subscription, "sub"), config, fetcher,
    scope === "new-renewals" ? since : undefined);
  return refundChargesSince(charges, since, config, db, fetcher);
}

/** Whether a payment captured since the cutoff is still waiting to be refunded. */
export async function unrefundedSince(subscription: string, since: Date, config: StripeConfig, db: SupabaseClient, fetcher: typeof fetch): Promise<boolean> {
  const { charges } = await subscriptionCharges(providerId(subscription, "sub"), config, fetcher);
  return (await stillOwed(charges, since.toISOString(), db)).length > 0;
}

/** Payments since the cutoff, without any that support has closed as returned in full another way. */
async function stillOwed(charges: SubscriptionCharge[], since: string, db: SupabaseClient): Promise<SubscriptionCharge[]> {
  const owed: SubscriptionCharge[] = [];
  for (const charge of charges) if (charge.created >= since && !await returnedAnotherWay(db, charge.paymentId, charge.amount)) owed.push(charge);
  return owed;
}

async function refundChargesSince(charges: SubscriptionCharge[], since: string, config: StripeConfig, db: SupabaseClient, fetcher: typeof fetch): Promise<boolean> {
  let complete = true;
  const after = await stillOwed(charges, since, db);
  if (after.some((c) => c.refunded !== 0)) throw new Error("stripe_partial_refund_held");
  for (const charge of after) {
    if (!await refundPayment(charge.paymentId, charge.amount, config, db, fetcher)) complete = false;
  }
  return complete;
}

/** For the webhook: a refund still on its way holds the message (503), so Stripe sends it again until the money is back. */
async function returnChargesSince(charges: SubscriptionCharge[], since: string, config: StripeConfig, db: SupabaseClient, fetcher: typeof fetch): Promise<void> {
  if (!await refundChargesSince(charges, since, config, db, fetcher)) throw new Error("stripe_refund_pending");
}

/** After this many failures the card can't take the money back, so a person has to return it another way. */
const REFUND_TRIES = 3;

/**
 * True once support has closed a refund of this whole payment with kws_close_refund. It is then never asked for again.
 * Closing a smaller one settles only that one, named by `refund`: the rest of the payment may still be owed.
 */
async function returnedAnotherWay(db: SupabaseClient, paymentId: string, amount: unknown, refund?: string): Promise<boolean> {
  const { data, error } = await db.from("kws_refund_holds").select("closed_at,amount_pence,refund_id").eq("payment_id", paymentId).maybeSingle();
  if (error) throw new Error("billing_unavailable");
  return !!data?.closed_at && ((typeof amount === "number" && data.amount_pence >= amount) || (!!refund && data.refund_id === refund));
}

/** Keeps a failed refund on the support alert until someone closes it. A gift refund the job still retries is left to the job. */
async function holdRefund(db: SupabaseClient, payment: string, refund: string | null, amount: unknown, gave_up: boolean): Promise<void> {
  if ((await db.rpc("kws_hold_refund", { payment, refund, amount, gave_up })).error) throw new Error("billing_unavailable");
}

/**
 * Refunds one payment in full. True only once Stripe says the money has gone back, false while that is still on its way.
 * A key answers with its first result for as long as Stripe keeps it, so a try after a failure needs a key of its own.
 */
export async function refundPayment(paymentId: string, amount: number, config: StripeConfig, db: SupabaseClient, fetcher: typeof fetch,
  key = `kws-refund-${paymentId}`): Promise<boolean> {
  if (await returnedAnotherWay(db, paymentId, amount)) return true;
  const { failed, waiting, returned } = await refundsFor("payment_intent", paymentId, config, fetcher);
  if (waiting) return false;
  if (returned === amount) return true;
  if (failed.length && (returned || failed.length >= REFUND_TRIES)) {
    await holdRefund(db, paymentId, failed[0], amount, true);
    throw new Error("stripe_refund_failed");
  }
  if (returned) {
    // Stripe can't take the whole amount any more, so a person returns the rest.
    await holdRefund(db, paymentId, null, amount, true);
    throw new Error("stripe_partial_refund_held");
  }
  const refund = await stripeRequest(config, "/v1/refunds", new URLSearchParams({
    payment_intent: paymentId, amount: String(amount), reason: "requested_by_customer",
  }), `${key}${failed.length ? `-${failed.length}` : ""}`, fetcher).catch(async (error: Error) => {
    // Refused outright, so there may be no refund at Stripe to point to.
    if (error.message === "stripe_refused") await holdRefund(db, paymentId, failed[0] ?? null, amount, true);
    throw error;
  });
  if (refund.object !== "refund" || !refundModeMatches(refund, config) || refund.payment_intent !== paymentId || refund.amount !== amount ||
      refund.currency !== "gbp" || !["succeeded", "pending"].includes(String(refund.status))) throw new Error("stripe_refund");
  return refund.status === "succeeded";
}

/**
 * Stripe can report a refund as failed days after it was asked for, even one it had called succeeded. The money is still
 * owed, so it is kept for support first, then asked for again. Only for a payment the ended membership owes back: anything
 * else stays with support. False for any other message, and for a payment that was not for a subscription.
 */
export async function retryFailedRefund(event: Record<string, unknown>, config: StripeConfig, db: SupabaseClient, fetcher: typeof fetch = fetch): Promise<boolean> {
  if (!["refund.updated", "refund.failed"].includes(String(event.type))) return false;
  const refund = await fetchRefund(object(object(event.data).object), config, fetcher);
  if (refund.status !== "failed" && refund.status !== "canceled") return false;
  const { charge, paymentId, invoiceId } = await chargeInvoice(providerId(refund.charge, "ch"), config, fetcher);
  if (await returnedAnotherWay(db, paymentId, charge.amount, String(refund.id))) return true;
  // Before anything that can fail, so it is never lost if Stripe stops sending this message.
  await holdRefund(db, paymentId, String(refund.id), refund.amount, false);
  if (!invoiceId) return false;
  const release = async () => {
    if ((await db.rpc("kws_release_refund", { payment: paymentId })).error) throw new Error("billing_unavailable");
  };
  const id = invoiceSubscription(await fetchInvoice(invoiceId, config, fetcher));
  const { firstRefund, charges } = await subscriptionCharges(id, config, fetcher);
  if (charge.refunded === true) { await release(); return true; } // A later try worked.
  const sub = modeObject(await stripeRequest(config, `/v1/subscriptions/${id}`, undefined, undefined, fetcher), "subscription", config);
  const owed = charges.find((c) => c.paymentId === paymentId);
  if (sub.id !== id || sub.status !== "canceled" || !owed || owed.refunded !== 0) throw new Error("stripe_refund_failed");
  const { comment } = object(sub.cancellation_details ?? {});
  const since = endNowCutoff(sub)?.toISOString() ?? timestamp(sub.ended_at);
  if (comment !== `kws-refund:${paymentId}` && owed.created < since && !(firstRefund && owed.created >= firstRefund.at)) {
    throw new Error("stripe_refund_failed");
  }
  const returned = await refundPayment(paymentId, owed.amount, config, db, fetcher);
  await release(); // Asked again. If that fails too, Stripe says so in a new message.
  if (!returned) throw new Error("stripe_refund_pending");
  return true;
}

/** The cutoff is recorded at Stripe with the accepted cancellation (kws-end-now:<epoch seconds>), so a retry reuses it. */
export function endNowCutoff(provider: Record<string, unknown>): Date | null {
  const comment = provider.status === "canceled" ? object(provider.cancellation_details ?? {}).comment : null;
  const match = typeof comment === "string" ? /^kws-end-now:(\d{1,12})$/.exec(comment) : null;
  return match ? new Date(Number(match[1]) * 1000) : null;
}

/**
 * A full refund ends the membership even if its webhook hasn't arrived. Recheck after cancellation
 * for payments collected between the refund and the end of the subscription. A renewal paid once the membership has
 * ended buys nothing either (Stripe's payment page was still open, say), so it is given back too.
 */
export async function settleRenewalAfterRefund(paid: InvoicePaid, config: StripeConfig, db: SupabaseClient, fetcher: typeof fetch = fetch): Promise<void> {
  if (!paid.renewal) return;
  const id = providerId(paid.subscription, "sub");
  const { firstRefund, charges } = await subscriptionCharges(id, config, fetcher);
  if (!firstRefund) {
    const sub = modeObject(await stripeRequest(config, `/v1/subscriptions/${id}`, undefined, undefined, fetcher), "subscription", config);
    if (sub.id !== id) throw new Error("stripe_subscription");
    if (sub.status === "canceled" && sub.ended_at !== null) await returnChargesSince(charges, timestamp(sub.ended_at), config, db, fetcher);
    return;
  }
  await endSubscription(providerId(paid.subscription, "sub"), firstRefund.paymentId, config, fetcher);
  await refundPaymentsAfterRefund(paid.subscription, config, db, fetcher);
}

/**
 * A renewal paid after the membership had already ended buys nothing, so it never enters our record: that would send a
 * "your membership renewed" email, and once the period has passed too the record would refuse it for good. Returns when the
 * membership ended, or null for any payment that is recorded as usual.
 */
async function lateRenewalSince(invoiceId: string, config: StripeConfig, db: SupabaseClient, fetcher: typeof fetch): Promise<string | null> {
  const invoice = await fetchInvoice(invoiceId, config, fetcher);
  if (invoice.billing_reason !== "subscription_cycle" || invoice.status !== "paid" || typeof invoice.amount_paid !== "number" ||
      invoice.amount_paid <= 0) return null;
  const id = invoiceSubscription(invoice);
  const sub = modeObject(await stripeRequest(config, `/v1/subscriptions/${id}`, undefined, undefined, fetcher), "subscription", config);
  if (sub.id !== id) throw new Error("stripe_subscription");
  if (sub.status !== "canceled" || sub.ended_at === null) return null;
  const endedAt = timestamp(sub.ended_at);
  const { paidAt } = await verifiedInvoicePayment(invoice, invoiceId, invoice.amount_paid, config, fetcher);
  if (paidAt < endedAt) return null;
  await boundSubscription(db, id);
  const recorded = await db.from("billing_payments").select("invoice_id").eq("invoice_id", invoiceId).maybeSingle();
  if (recorded.error) throw new Error("billing_unavailable");
  return recorded.data ? null : endedAt;
}

/** Gives a late renewal straight back. True once Stripe says it has gone back, so there is nothing to record. */
export async function returnLateRenewal(event: Record<string, unknown>, config: StripeConfig, db: SupabaseClient,
  fetcher: typeof fetch = fetch): Promise<boolean> {
  if (event.type !== "invoice.paid") return false;
  const notification = modeObject(object(event.data).object, "invoice", config);
  const invoiceId = providerId(notification.id, "in");
  const endedAt = await lateRenewalSince(invoiceId, config, db, fetcher);
  if (!endedAt) return false;
  const { charges } = await subscriptionCharges(invoiceSubscription(await fetchInvoice(invoiceId, config, fetcher)), config, fetcher);
  await returnChargesSince(charges, endedAt, config, db, fetcher);
  return true;
}

/** Stripe also reports the refund of that late renewal. We hold no record of the payment, so there is nothing to change. */
export async function lateRenewalRefunded(refund: InvoiceRefunded, config: StripeConfig, db: SupabaseClient,
  fetcher: typeof fetch = fetch): Promise<boolean> {
  return await lateRenewalSince(refund.invoice, config, db, fetcher) !== null;
}

/** Projects one of SUBSCRIPTION_EVENT_TYPES. Null means "verified, nothing to record". */
export async function subscriptionProjection(event: Record<string, unknown>, config: StripeConfig, db: SupabaseClient,
  fetcher: typeof fetch = fetch): Promise<SubscriptionEvent | null> {
  const type = String(event.type); const notification = object(object(event.data).object);
  const eventId = providerId(event.id, "evt"); const occurredAt = timestamp(event.created);
  if (type === "invoice.paid" || type === "invoice.payment_failed") {
    if (notification.object !== "invoice" || notification.livemode !== (config.mode === "live")) throw new Error("stripe_notification");
    const invoice = await fetchInvoice(providerId(notification.id, "in"), config, fetcher);
    if (type === "invoice.paid") return paidProjection(eventId, occurredAt, invoice, config, db, fetcher);
    // A failed renewal changes nothing by itself; the subscription's own state (past_due, then
    // unpaid or canceled) is what we record.
    return stateProjection(eventId, occurredAt, invoiceSubscription(invoice), config, db, fetcher);
  }
  if (type === "customer.subscription.updated" || type === "customer.subscription.deleted") {
    if (notification.object !== "subscription" || notification.livemode !== (config.mode === "live")) throw new Error("stripe_notification");
    return stateProjection(eventId, occurredAt, providerId(notification.id, "sub"), config, db, fetcher);
  }
  throw new Error("stripe_unsupported_event");
}

/** Stable identity digest: mutable re-fetched state must not make a retry look like a conflict. */
export function subscriptionEventDigest(event: Record<string, unknown>): string {
  return createHash("sha256").update(JSON.stringify({ id: event.id, type: event.type,
    objectId: object(object(event.data).object).id, created: event.created, livemode: event.livemode })).digest("hex");
}

export async function persistSubscriptionEvent(db: SupabaseClient, projection: SubscriptionEvent, digest: string): Promise<void> {
  const result = await db.rpc("kws_apply_event", { e: projection, digest });
  if (result.error) throw new Error("billing_unavailable");
}

/** Bind the first captured invoice to the plan we stored before redirect. */
export async function completeSubscriptionCheckout(event: Record<string, unknown>, session: Record<string, unknown>,
  intent: CheckoutIntent & { paymentId?: string | null }, config: StripeConfig, db: SupabaseClient, fetcher: typeof fetch = fetch): Promise<void> {
  const subscriptionId = providerId(session.subscription, "sub");
  const sub = modeObject(await stripeRequest(config, `/v1/subscriptions/${subscriptionId}`, undefined, undefined, fetcher), "subscription", config);
  const contractMade = timestamp(sub.created);
  if (!isPlan(intent.plan) || intent.amountPence !== expectedPence(intent.plan) ||
      sub.id !== subscriptionId || !isRunningSubscriptionStatus(sub.status)) throw new Error("stripe_subscription");
  const item = subscriptionItem(sub);
  const currentPrice = object(item.price).id;
  const invoice = await fetchInvoice(providerId(session.invoice ?? sub.latest_invoice, "in"), config, fetcher);
  const invoiceId = providerId(invoice.id, "in");
  if (invoice.billing_reason !== "subscription_create" || invoiceSubscription(invoice) !== subscriptionId ||
      invoice.status !== "paid" || invoice.currency !== "gbp" || invoice.amount_paid !== intent.amountPence ||
      invoice.amount_due !== intent.amountPence || invoice.amount_remaining !== 0) throw new Error("stripe_invoice");
  const { paymentId, paidAt } = await verifiedInvoicePayment(invoice, invoiceId, intent.amountPence, config, fetcher);
  const { interval } = plans[intent.plan];
  const periodEnd = paidPeriodEnd(invoice, { plan: intent.plan, priceId: intent.priceId, contractMade }, paidAt);
  if (currentPrice === intent.priceId) validatePrice(item.price, intent, config, true);
  if (currentPrice === intent.priceId && interval === "month") {
    // Recovery can follow a renewal. Only the checkout invoice dates the first period.
    if (instant(sub.billing_cycle_anchor) !== contractMade) throw new Error("stripe_first_renewal");
    checkMonthlyPeriod(new Date(contractMade), new Date(instant(item.current_period_start)), new Date(instant(item.current_period_end)));
  }
  let runningStatus = sub.status;
  // Stripe's calendar anniversary can differ from the 365 UK days promised at checkout.
  // Never move a later cycle on a webhook replay.
  const end = Date.parse(periodEnd) / 1000;
  if (currentPrice !== intent.priceId) {
    // A paid upgrade replaces the item and starts a new term. Only replay the verified original checkout.
    const bound = await boundSubscription(db, subscriptionId);
    if (bound.plan !== "plus-year" || !bound.upgrade_invoice || !bound.upgrade_price || bound.upgrade_price !== currentPrice ||
        bound.checkout_plan !== intent.plan || intent.paymentId !== paymentId ||
        Date.parse(bound.access_starts) !== Date.parse(paidAt)) throw new Error("stripe_subscription");
    validatePrice(item.price, { plan: bound.plan, priceId: bound.upgrade_price, amountPence: expectedPence(bound.plan) }, config, true);
  } else if (sub.status === "trialing" && (interval !== "year" || sub.trial_end !== end || item.current_period_end !== end)) {
    throw new Error("stripe_first_renewal");
  } else if (interval === "year" && item.current_period_end !== end) {
    if (sub.latest_invoice !== invoiceId || instant(item.current_period_end) <= paidAt || end <= Date.now() / 1000) {
      throw new Error("stripe_first_renewal");
    }
    const moved = modeObject(await stripeRequest(config, `/v1/subscriptions/${subscriptionId}`,
      new URLSearchParams({ trial_end: String(end), proration_behavior: "none" }),
      `kws-first-renewal-${subscriptionId}-${end}`, fetcher), "subscription", config);
    const updated = subscriptionItem(moved);
    validatePrice(updated.price, intent, config, true);
    if (moved.id !== subscriptionId || moved.status !== "trialing" || moved.currency !== "gbp" ||
        moved.trial_end !== end || updated.current_period_end !== end) throw new Error("stripe_first_renewal");
    runningStatus = moved.status;
  }
  const bind = await db.rpc("kws_bind_subscription", { intent: intent.id, provider_subscription: subscriptionId, plan: intent.plan,
    running_status: runningStatus,
    contract_made: contractMade, access_starts: paidAt, period_end: periodEnd, observed_at: timestamp(event.created) });
  if (bind.error) throw new Error("subscription_binding");
}
