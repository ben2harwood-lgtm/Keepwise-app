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
import { followingRenewal } from "../notices/templates";
import type { CheckoutIntent } from "../checkout";
import { firstRenewal, refundRight, ukDate } from "./subscription";
import { type StripeConfig, stripeRequest, object, providerId, modeObject, refundModeMatches, timestamp, list } from "./fulfilment";

export const SUBSCRIPTION_EVENT_TYPES = ["invoice.paid", "invoice.payment_failed",
  "customer.subscription.updated", "customer.subscription.deleted"] as const;
const REFUND_EVENT_TYPES = ["charge.refunded", "refund.created", "refund.updated"];
const STATUSES = ["incomplete", "incomplete_expired", "trialing", "active", "past_due", "canceled", "unpaid", "paused"];

interface Base { version: 1; id: string; occurredAt: string; subscription: string }
export interface InvoicePaid extends Base { kind: "invoice_paid"; invoice: string; paymentId: string; amountPence: number;
  currency: "GBP"; renewal: boolean; paidAt: string; periodEnd: string; familyInvoice?: string }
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

function invoiceSubscription(invoice: Record<string, unknown>): string {
  const parent = object(invoice.parent);
  if (parent.type !== "subscription_details") throw new Error("stripe_invoice_parent");
  return providerId(object(parent.subscription_details).subscription, "sub");
}

async function fetchInvoice(id: string, config: StripeConfig, fetcher: typeof fetch): Promise<Record<string, unknown>> {
  const invoice = modeObject(await stripeRequest(config, `/v1/invoices/${id}?expand[]=payments`, undefined, undefined, fetcher), "invoice", config);
  if (invoice.id !== id) throw new Error("stripe_invoice");
  return invoice;
}

interface Binding {
  plan: Plan; access_starts: string; provider_subscription: string; checkout_plan: Plan;
  family_invoice: string | null; upgrade_day: string | null; upgrade_due: number | null;
  upgrade_price: string | null; upgrade_invoice: string | null;
}

async function boundSubscription(db: SupabaseClient, subscription: string): Promise<Binding> {
  const result = await db.from("billing_subscriptions").select("plan,access_starts,provider_subscription,checkout_plan,family_invoice,upgrade_day,upgrade_due,upgrade_price,upgrade_invoice")
    .eq("provider_subscription", subscription).single();
  const row = result.data as Binding | null;
  // Not bound yet (checkout completion still in flight): hold so Stripe retries.
  if (result.error || !row || row.provider_subscription !== subscription ||
      !isPlan(row.plan) || !Number.isFinite(Date.parse(row.access_starts))) {
    throw new Error("subscription_binding");
  }
  return row;
}

async function stateProjection(eventId: string, occurredAt: string, subscriptionId: string, config: StripeConfig,
  fetcher: typeof fetch): Promise<SubscriptionState> {
  const sub = modeObject(await stripeRequest(config, `/v1/subscriptions/${subscriptionId}`, undefined, undefined, fetcher), "subscription", config);
  if (sub.id !== subscriptionId || !STATUSES.includes(String(sub.status)) || typeof sub.cancel_at_period_end !== "boolean" ||
      sub.currency !== "gbp") throw new Error("stripe_subscription");
  const items = list(sub.items);
  if (items.length !== 1) throw new Error("stripe_subscription_items");
  return { version: 1, id: eventId, kind: "subscription_state", occurredAt, subscription: subscriptionId,
    status: String(sub.status), periodEnd: instant(items[0].current_period_end), cancelAtPeriodEnd: sub.cancel_at_period_end,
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

/** A price change is payable only against the precise quote saved before the Stripe write. */
function upgradeTerms(invoice: Record<string, unknown>, bound: Binding) {
  const { family_invoice: familyInvoice, upgrade_due: amount, upgrade_price: price, upgrade_day: day } = bound;
  const details = object(object(invoice.parent).subscription_details);
  const full = expectedPence("plus-year");
  if (!familyInvoice || !day || !price || !amount || amount > full ||
      (bound.upgrade_invoice && bound.upgrade_invoice !== invoice.id) ||
      object(details.metadata).kws_upgrade !== [familyInvoice, day, amount].join(".")) throw new Error("upgrade_binding");
  const lines = list(invoice.lines);
  const term = lines.find(l => object(l.parent).type === "subscription_item_details");
  const credit = lines.find(l => object(l.parent).type === "invoice_item_details");
  if (!term || term.amount !== full || term.quantity !== 1 || term.currency !== "gbp" ||
      object(object(term.pricing).price_details).price !== price ||
      lines.length !== (amount === full ? 1 : 2) ||
      (amount < full && (!credit || credit.amount !== amount - full || credit.currency !== "gbp"))) throw new Error("upgrade_lines");
  const period = object(term.period);
  const start = new Date(timestamp(period.start));
  if (ukDate(start) !== day) throw new Error("upgrade_period");
  const end = followingRenewal(start, false);
  if (instant(period.end) !== end.toISOString()) throw new Error("upgrade_period");
  return { amount, familyInvoice, periodStart: start, periodEnd: end.toISOString() };
}

async function paidProjection(eventId: string, occurredAt: string, invoice: Record<string, unknown>, config: StripeConfig,
  db: SupabaseClient, fetcher: typeof fetch): Promise<InvoicePaid | null> {
  // A zero invoice never grants access.
  if (invoice.amount_due === 0 && invoice.amount_paid === 0) return null;
  const invoiceId = providerId(invoice.id, "in");
  const subscription = invoiceSubscription(invoice);
  if (invoice.status !== "paid" || invoice.currency !== "gbp") throw new Error("stripe_invoice");
  const change = invoice.billing_reason === "subscription_update";
  const renewal = invoice.billing_reason === "subscription_cycle" || change;
  if (!renewal && invoice.billing_reason !== "subscription_create") throw new Error("stripe_invoice_reason");
  const bound = await boundSubscription(db, subscription);
  const upgrade = change ? upgradeTerms(invoice, bound) : null;
  // The first or credited Family invoice can be redelivered after the plan changed.
  const plan = !renewal || invoiceId === bound.family_invoice ? bound.checkout_plan ?? bound.plan : bound.plan;
  const amount = upgrade?.amount ?? expectedPence(plan);
  if (invoice.amount_paid !== amount || invoice.amount_due !== amount || invoice.amount_remaining !== 0) throw new Error("stripe_invoice_amount");

  const { paymentId, paidAt } = await verifiedInvoicePayment(invoice, invoiceId, amount, config, fetcher);

  let periodEnd: string;
  if (upgrade) {
    if (+upgrade.periodStart > Date.parse(paidAt)) throw new Error("upgrade_period");
    periodEnd = upgrade.periodEnd;
  } else if (!renewal) {
    if (Date.parse(bound.access_starts) !== Date.parse(paidAt)) throw new Error("subscription_binding");
    periodEnd = firstRenewal(new Date(paidAt), plans[plan].interval).toISOString();
  } else {
    const lines = list(invoice.lines).filter((line) => object(line.parent ?? {}).type === "subscription_item_details");
    if (lines.length !== 1) throw new Error("stripe_invoice_lines");
    periodEnd = instant(object(lines[0].period).end);
  }
  if (Date.parse(periodEnd) <= Date.parse(paidAt)) throw new Error("stripe_invoice_period");
  return { version: 1, id: eventId, kind: "invoice_paid", occurredAt, subscription, invoice: invoiceId, paymentId,
    amountPence: amount, currency: "GBP", renewal, paidAt, periodEnd,
    ...(upgrade && { familyInvoice: upgrade.familyInvoice }) };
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
    if (notification.object !== "refund" || !refundModeMatches(notification, config)) throw new Error("stripe_notification");
    const refundId = providerId(notification.id, "re");
    const refund = await stripeRequest(config, `/v1/refunds/${refundId}`, undefined, undefined, fetcher);
    if (refund.id !== refundId || refund.object !== "refund" || !refundModeMatches(refund, config) || refund.status !== "succeeded") throw new Error("stripe_refund_pending");
    chargeId = providerId(refund.charge, "ch");
  }
  const charge = modeObject(await stripeRequest(config, `/v1/charges/${chargeId}`, undefined, undefined, fetcher), "charge", config);
  if (charge.id !== chargeId) throw new Error("stripe_charge");
  const paymentId = providerId(charge.payment_intent, "pi");
  const query = new URLSearchParams({ "payment[type]": "payment_intent", "payment[payment_intent]": paymentId, limit: "2" });
  const records = list(await stripeRequest(config, `/v1/invoice_payments?${query}`, undefined, undefined, fetcher));
  if (records.length === 0) return null;
  if (records.length !== 1 || records[0].object !== "invoice_payment" || object(records[0].payment).payment_intent !== paymentId) {
    throw new Error("stripe_invoice_payments");
  }
  const invoiceId = providerId(records[0].invoice, "in");
  const amount = charge.amount;
  if (typeof amount !== "number" || charge.currency !== "gbp" || charge.refunded !== true || charge.amount_refunded !== amount) {
    throw new Error("stripe_partial_refund_held");
  }
  const occurredAt = await fullRefundTime(chargeId, amount, config, fetcher);
  const invoice = await fetchInvoice(invoiceId, config, fetcher);
  const subscription = invoiceSubscription(invoice);
  const result: InvoiceRefunded = { version: 1, id: providerId(event.id, "evt"), kind: "invoice_refunded",
    occurredAt, subscription, invoice: invoiceId, paymentId };
  if (invoice.billing_reason === "subscription_update") {
    const bound = await boundSubscription(db, subscription);
    if (bound.upgrade_invoice !== invoiceId || !bound.family_invoice || amount !== bound.upgrade_due) throw new Error("upgrade_binding");
    const { data: p, error } = await db.from("billing_payments").select("invoice_id,paid_at,period_end,cancel_info_at,renewal,refunded")
      .eq("invoice_id", bound.family_invoice).single();
    if (error || !p || p.invoice_id !== bound.family_invoice) throw new Error("upgrade_payment");
    // Use the time the refund succeeded, even if delivery is late. The database rechecks the row under lock.
    const at = new Date(occurredAt);
    const right = refundRight({ paidAt: new Date(p.paid_at), renewal: p.renewal, refunded: p.refunded,
      cancelInfoAt: p.cancel_info_at ? new Date(p.cancel_info_at) : null }, at);
    result.family = { invoice: p.invoice_id, cancelInfoAt: p.cancel_info_at, restore: !!right && +at < Date.parse(p.period_end) };
  }
  return result;
}

/** A split refund closes access when the last part succeeds. */
async function fullRefundTime(chargeId: string, amount: number, config: StripeConfig, fetcher: typeof fetch): Promise<string> {
  const refunds = list(await stripeRequest(config, `/v1/refunds?charge=${chargeId}&limit=100`, undefined, undefined, fetcher));
  if (!refunds.length || new Set(refunds.map((r) => providerId(r.id, "re"))).size !== refunds.length ||
      refunds.some((r) => r.object !== "refund" || !refundModeMatches(r, config) || r.status !== "succeeded" || r.charge !== chargeId ||
        typeof r.created !== "number" || !Number.isSafeInteger(r.created) || r.created <= 0 ||
        r.currency !== "gbp" || typeof r.amount !== "number" || !Number.isSafeInteger(r.amount) || r.amount <= 0) ||
      refunds.reduce((sum, r) => sum + Number(r.amount), 0) !== amount) throw new Error("stripe_refund");
  return timestamp(Math.max(...refunds.map((r) => Number(r.created))));
}

/**
 * A refund always ends the membership (terms s6), however it was made: the account's "Refund this payment" ends the
 * subscription first (lib/billing/membership-account.ts refundAndEnd), and a refund made another way (in Stripe's
 * dashboard, or the hosted rehearsal's direct refund) is caught here, after it is recorded, so no renewal can be
 * charged to a household whose access the refund closed (Astra, PR 78 round 5). A renewal collected in the moment
 * before the subscription ended is refunded too (refundPaymentsAfterRefund, Astra round 6). Safe to repeat: an ended
 * subscription is left alone, and the follow-on refunds use the account's own idempotency keys.
 */
export async function endRefundedSubscription(refund: InvoiceRefunded, config: StripeConfig, fetcher: typeof fetch = fetch): Promise<void> {
  await endSubscription(providerId(refund.subscription, "sub"), refund.paymentId, config, fetcher);
  await refundPaymentsAfterRefund(refund.subscription, config, fetcher);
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

interface SubscriptionCharge { paymentId: string; amount: number; created: string; refunded: number }

/** The first full refund and the remaining payments on the subscription, from Stripe's own record. */
async function subscriptionCharges(id: string, config: StripeConfig, fetcher: typeof fetch) {
  const query = new URLSearchParams({ subscription: id, status: "paid", limit: "100", "expand[]": "data.payments" });
  const invoices = list(await stripeRequest(config, `/v1/invoices?${query}`, undefined, undefined, fetcher));
  const charges: SubscriptionCharge[] = [];
  let firstRefund: { paymentId: string; at: string } | null = null;
  for (const invoice of invoices) {
    if (invoice.object !== "invoice" || invoice.livemode !== (config.mode === "live")) throw new Error("stripe_invoice");
    if (invoiceSubscription(invoice) !== id) throw new Error("stripe_invoice");
    if (invoice.amount_paid === 0) continue;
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
export async function refundPaymentsAfterRefund(subscription: string, config: StripeConfig, fetcher: typeof fetch = fetch): Promise<string | null> {
  const { firstRefund, charges } = await subscriptionCharges(providerId(subscription, "sub"), config, fetcher);
  if (!firstRefund) return null;
  await refundChargesSince(charges, firstRefund.at, config, fetcher);
  return firstRefund.paymentId;
}

/** A retry that paid during end-now is no longer on the list of invoices to void. */
export async function refundPaymentsSince(subscription: string, startedAt: Date, config: StripeConfig, fetcher: typeof fetch): Promise<void> {
  const { charges } = await subscriptionCharges(providerId(subscription, "sub"), config, fetcher);
  await refundChargesSince(charges, startedAt.toISOString(), config, fetcher);
}

/** Whether a payment captured since the cutoff is still waiting to be refunded. */
export async function unrefundedSince(subscription: string, since: Date, config: StripeConfig, fetcher: typeof fetch): Promise<boolean> {
  const { charges } = await subscriptionCharges(providerId(subscription, "sub"), config, fetcher);
  return charges.some((c) => c.created >= since.toISOString());
}

async function refundChargesSince(charges: SubscriptionCharge[], since: string, config: StripeConfig, fetcher: typeof fetch): Promise<void> {
  const after = charges.filter((c) => c.created >= since);
  if (after.some((c) => c.refunded !== 0)) throw new Error("stripe_partial_refund_held");
  for (const charge of after) {
    const refund = await stripeRequest(config, "/v1/refunds", new URLSearchParams({
      payment_intent: charge.paymentId, amount: String(charge.amount), reason: "requested_by_customer",
    }), `kws-refund-${charge.paymentId}`, fetcher);
    if (refund.object !== "refund" || refund.payment_intent !== charge.paymentId || refund.amount !== charge.amount ||
        refund.currency !== "gbp" || !["succeeded", "pending"].includes(String(refund.status))) throw new Error("stripe_refund");
  }
}

/**
 * A full refund ends the membership even if its webhook hasn't arrived. Recheck after cancellation
 * for payments collected between the refund and the end of the subscription.
 */
export async function settleRenewalAfterRefund(paid: InvoicePaid, config: StripeConfig, fetcher: typeof fetch = fetch): Promise<void> {
  if (!paid.renewal) return;
  const { firstRefund } = await subscriptionCharges(providerId(paid.subscription, "sub"), config, fetcher);
  if (!firstRefund) return;
  await endSubscription(providerId(paid.subscription, "sub"), firstRefund.paymentId, config, fetcher);
  await refundPaymentsAfterRefund(paid.subscription, config, fetcher);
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
    return stateProjection(eventId, occurredAt, invoiceSubscription(invoice), config, fetcher);
  }
  if (type === "customer.subscription.updated" || type === "customer.subscription.deleted") {
    if (notification.object !== "subscription" || notification.livemode !== (config.mode === "live")) throw new Error("stripe_notification");
    return stateProjection(eventId, occurredAt, providerId(notification.id, "sub"), config, fetcher);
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

/** Bind the first captured invoice to the plan we stored before redirect. Retries never modify Stripe. */
export async function completeSubscriptionCheckout(event: Record<string, unknown>, session: Record<string, unknown>,
  intent: CheckoutIntent, config: StripeConfig, db: SupabaseClient, fetcher: typeof fetch = fetch): Promise<void> {
  const subscriptionId = providerId(session.subscription, "sub");
  const sub = modeObject(await stripeRequest(config, `/v1/subscriptions/${subscriptionId}`, undefined, undefined, fetcher), "subscription", config);
  const items = list(sub.items);
  if (!isPlan(intent.plan) || intent.amountPence !== expectedPence(intent.plan) ||
      sub.id !== subscriptionId || sub.status !== "active" || sub.currency !== "gbp" ||
      items.length !== 1 || object(items[0].price).id !== intent.priceId || items[0].quantity !== 1) throw new Error("stripe_subscription");
  const invoice = await fetchInvoice(providerId(session.invoice ?? sub.latest_invoice, "in"), config, fetcher);
  const invoiceId = providerId(invoice.id, "in");
  if (invoice.billing_reason !== "subscription_create" || invoiceSubscription(invoice) !== subscriptionId ||
      invoice.status !== "paid" || invoice.currency !== "gbp" || invoice.amount_paid !== intent.amountPence ||
      invoice.amount_due !== intent.amountPence || invoice.amount_remaining !== 0) throw new Error("stripe_invoice");
  const { paidAt } = await verifiedInvoicePayment(invoice, invoiceId, intent.amountPence, config, fetcher);
  const periodEnd = firstRenewal(new Date(paidAt), plans[intent.plan].interval);
  const bind = await db.rpc("kws_bind_subscription", { intent: intent.id, provider_subscription: subscriptionId, plan: intent.plan,
    access_starts: paidAt, period_end: periodEnd.toISOString(), observed_at: timestamp(event.created) });
  if (bind.error) throw new Error("subscription_binding");
}
