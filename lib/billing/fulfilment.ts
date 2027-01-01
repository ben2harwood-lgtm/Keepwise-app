/** Server-only native Stripe integration. Explicit mode. Auto-renewing memberships: ./subscription-events.ts. */
import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { checkoutPath, isBillingTier, checkoutOpenNow, checkoutSessionExpiry, type BillingTier, type CheckoutIntent, type CheckoutIo } from "../checkout";
import { monthlyReminders, yearlyReminderTiming } from "../notices/schedule";
import { commercialRefundEnds } from "./subscription";
import { GIFT_TERMS } from "./gift";
import { isPreviewSite } from "../preview";
import { expectedPence, gbpPence, isPlan, plans, type Plan } from "../pricing";
import { STRIPE_API_VERSION } from "./stripe-api-version.mjs";
import { fetchInvoice, invoiceSubscription, isSubscriptionEventType, subscriptionProjection, subscriptionRefundProjection, subscriptionEventDigest, endRefundedSubscription, settleRenewalAfterRefund, voidOpenInvoices, returnLateRenewal, lateRenewalRefunded, retryFailedRefund, recordDispute, keepOverduePayment, refundAlreadyMade, settleEnded,
  persistSubscriptionEvent, completeSubscriptionCheckout } from "./subscription-events";
export const BILLING_KINDS = ["paid", "refunded", "failed", "abandoned", "canceled", "reactivated"] as const;
export interface BillingEvent {
  version: 1; id: string; intentId: string; sessionId: string; paymentId: string | null;
  tier: BillingTier; amountPence: number; currency: "GBP";
  kind: typeof BILLING_KINDS[number]; occurredAt: string; capturedAt: string | null;
}
const keys = ["version", "id", "intentId", "sessionId", "paymentId", "tier", "amountPence", "currency", "kind", "occurredAt", "capturedAt"];
export function parseBillingEvent(input: unknown, now = Date.now()): BillingEvent {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("invalid_event");
  const e = input as BillingEvent;
  if (Object.keys(e).length !== keys.length || Object.keys(e).some(k => !keys.includes(k)) ||
      e.version !== 1 || !isBillingTier(e.tier) || !BILLING_KINDS.includes(e.kind) ||
      e.currency !== "GBP" || !validAmount(e.amountPence) ||
      !/^evt_[A-Za-z0-9_]{1,120}$/.test(e.id) || !/^cs_[A-Za-z0-9_]{1,120}$/.test(e.sessionId) ||
      !(e.paymentId === null && ["failed", "abandoned"].includes(e.kind) ||
        typeof e.paymentId === "string" && /^pi_[A-Za-z0-9_]{1,120}$/.test(e.paymentId)) ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(e.intentId) ||
      typeof e.occurredAt !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(e.occurredAt) ||
      !Number.isFinite(Date.parse(e.occurredAt)) || new Date(e.occurredAt).toISOString() !== e.occurredAt ||
      Date.parse(e.occurredAt) > now + 300_000 ||
      (e.capturedAt !== null && (!Number.isFinite(Date.parse(e.capturedAt)) ||
        new Date(e.capturedAt).toISOString() !== e.capturedAt || Date.parse(e.capturedAt) > now + 300_000 || Date.parse(e.capturedAt) > Date.parse(e.occurredAt))) ||
      (["paid", "refunded"].includes(e.kind) && e.capturedAt === null)) throw new Error("invalid_event");
  // Stable order: same event with different JSON ordering is an identical retry.
  return Object.fromEntries(keys.map(k => [k, e[k as keyof BillingEvent]])) as unknown as BillingEvent;
}
export function eventHash(event: BillingEvent): string {
  return createHash("sha256").update(JSON.stringify(event)).digest("hex");
}
/** Signature timestamp is delivery time; occurredAt may be old. Retries must be re-signed. */
export function verifyBillingSignature(body: string, signature: string | null, secret: string, now = Date.now()): boolean {
  if (secret.length < 32 || !signature) return false;
  if (signature.length > 4096) return false;
  const fields = signature.split(",").map(part => part.trim().split("="));
  const timestamps = fields.filter(([key]) => key === "t");
  if (timestamps.length !== 1 || !/^\d{10}$/.test(timestamps[0][1])) return false;
  const timestamp = timestamps[0][1];
  if (Math.abs(now / 1000 - Number(timestamp)) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest();
  // Stripe can send multiple v1 signatures during endpoint secret rotation.
  return fields.filter(([key]) => key === "v1").some(([, value]) =>
    /^[a-f0-9]{64}$/.test(value ?? "") && timingSafeEqual(expected, Buffer.from(value, "hex")));

}
export async function readBillingBody(request: Request): Promise<string> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("invalid_event");
  const chunks: Uint8Array[] = []; let size = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.byteLength;
    if (size > 65536) { await reader.cancel(); throw new Error("invalid_event"); }
    chunks.push(part.value);
  }
  return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(Buffer.concat(chunks));
}
export async function persistBillingEvent(db: SupabaseClient, event: BillingEvent, sourceDigest = eventHash(event)): Promise<void> {
  // Capture sets the minimum refund period. Only the saved gift confirmation can release the code.
  const e: BillingEvent & { giftRefundUntil?: string } = { ...event };
  if (event.tier === "gift" && event.capturedAt) {
    e.giftRefundUntil = commercialRefundEnds(new Date(event.capturedAt)).toISOString();
  }
  const result = await db.rpc("kw005_apply_event", { e, digest: sourceDigest });
  if (result.error) throw new Error("billing_unavailable");
}

export interface StripeConfig { key: string; webhookSecret: string; mode: "test" | "live" }
/**
 * The only reader of BILLING_MODE. Incomplete or mixed settings switch billing off. No price is needed here: a member must be
 * able to cancel and be refunded even when nothing is on sale. Each sale checks its own price (stripePriceId).
 */
export function stripeConfig(): StripeConfig | null {
  if (isPreviewSite()) return null; // a preview build never takes payments
  const mode = process.env.BILLING_MODE;
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET ?? "";
  if (mode !== "test" && mode !== "live") return null;
  if (!(mode === "test" ? /^sk_test_[A-Za-z0-9]+$/ : /^(sk|rk)_live_[A-Za-z0-9]+$/).test(key) ||
      !/^whsec_[A-Za-z0-9]{32,}$/.test(webhookSecret)) return null;
  return { key, webhookSecret, mode };
}
function validAmount(amount: unknown): amount is number {
  return typeof amount === "number" && Number.isSafeInteger(amount) && amount >= 100 && amount <= 100000;
}
function sessionPrefix(config: StripeConfig): string { return `cs_${config.mode}`; }
export function stripePriceId(tier: BillingTier, plan: Plan = "family-year"): string | null {
  if (!isPlan(plan)) return null;
  // A one-off renewal needs a one-time price of its own: the membership price repeats, and Stripe can't use one price for both.
  const price = (tier === "gift" ? process.env.STRIPE_PRICE_GIFT : tier === "system"
    ? plan === "plus-year" ? process.env.STRIPE_PRICE_PLUS_YEAR
      : plan === "family-month" ? process.env.STRIPE_PRICE_MONTH : process.env.STRIPE_PRICE_SYSTEM
    : process.env.STRIPE_PRICE_MEMBERSHIP) ?? "";
  return /^price_[A-Za-z0-9]+$/.test(price) ? price : null;
}
export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("stripe_shape");
  return value as Record<string, unknown>;
}
export function providerId(value: unknown, prefix: string): string {
  if (typeof value !== "string" || !new RegExp(`^${prefix}_[A-Za-z0-9_]{1,120}$`).test(value)) throw new Error("stripe_id");
  return value;
}
export function modeObject(value: unknown, type: string, config: StripeConfig): Record<string, unknown> {
  const obj = object(value);
  if (obj.object !== type || obj.livemode !== (config.mode === "live")) throw new Error("stripe_mode");
  return obj;
}
/** Refund has no documented livemode; an explicit contradictory field still fails. */
export function refundModeMatches(refund: Record<string, unknown>, config: StripeConfig): boolean {
  return !Object.prototype.hasOwnProperty.call(refund, "livemode") || refund.livemode === (config.mode === "live");
}
export function timestamp(value: unknown): string {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0 || value * 1000 > Date.now() + 300000) {
    throw new Error("stripe_time");
  }
  return new Date(value * 1000).toISOString();
}
/** Fixed host/version, injected fetch for fixtures. Never log response bodies or credentials. */
export async function stripeRequest(config: StripeConfig, path: string, body?: URLSearchParams,
  idempotencyKey?: string, fetcher: typeof fetch = fetch, method?: "DELETE"): Promise<Record<string, unknown>> {
  const current = stripeConfig();
  if (!current || current.key !== config.key || current.mode !== config.mode || current.webhookSecret !== config.webhookSecret || !path.startsWith("/v1/")) {
    throw new Error("stripe_unavailable");
  }
  // Never follow a redirect with the key. Cloudflare refuses the "error" setting, so a redirect comes back as a 3xx,
  // which is not ok (tests/worker/outbound.test.ts).
  const response = await fetcher(`https://api.stripe.com${path}`, {
    method: method ?? (body ? "POST" : "GET"), cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(10000),
    headers: { Authorization: `Bearer ${config.key}`, "Stripe-Version": STRIPE_API_VERSION,
      ...(body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    }, ...(body ? { body: body.toString() } : {}),
  });
  // 400 is Stripe's answer to the request itself, so asking again won't help.
  if (!response.ok) throw new Error(response.status === 400 ? "stripe_refused" : "stripe_unavailable");
  return object(await response.json());
}
export function list(value: unknown): Record<string, unknown>[] {
  const result = object(value);
  if (result.object !== "list" || result.has_more !== false || !Array.isArray(result.data)) throw new Error("stripe_list");
  return result.data.map(object);
}
/** Every page of a Stripe list (at most 5,000 entries). A gap, a repeat or a list that never ends is held, never read as complete. */
export async function listAll(config: StripeConfig, path: string, query: URLSearchParams, fetcher: typeof fetch): Promise<Record<string, unknown>[]> {
  const all: Record<string, unknown>[] = []; const seen = new Set<string>();
  for (let page = 0; page < 50; page++) {
    const part = object(await stripeRequest(config, `${path}?${query}`, undefined, undefined, fetcher));
    const more = part.has_more;
    for (const entry of list({ ...part, has_more: typeof more === "boolean" ? false : more })) {
      if (typeof entry.id !== "string" || !entry.id || seen.has(entry.id)) throw new Error("stripe_list");
      seen.add(entry.id); all.push(entry);
    }
    if (!more) return all;
    if (!(part.data as unknown[]).length) break;
    query = new URLSearchParams(query); query.set("starting_after", String(all[all.length - 1].id));
  }
  throw new Error("stripe_list");
}
/**
 * Every refund asked for on one charge or payment. Failed and cancelled ones returned nothing. Anything else that has
 * not succeeded may still go through, so the caller waits.
 */
export async function refundsFor(on: "charge" | "payment_intent", id: string, config: StripeConfig, fetcher: typeof fetch, expand = "") {
  const refunds = await listAll(config, "/v1/refunds", new URLSearchParams({ [on]: id, limit: "100", ...(expand && { "expand[]": expand }) }), fetcher);
  if (refunds.some(r => !providerId(r.id, "re") || r.object !== "refund" ||
      !refundModeMatches(r, config) || r[on] !== id || r.currency !== "gbp" || typeof r.amount !== "number" ||
      !Number.isSafeInteger(r.amount) || r.amount <= 0)) throw new Error("stripe_refund");
  const succeeded = refunds.filter(r => r.status === "succeeded");
  const failed = refunds.filter(r => r.status === "failed" || r.status === "canceled").map(r => String(r.id));
  return { succeeded, failed, waiting: refunds.length > succeeded.length + failed.length,
    returned: succeeded.reduce((sum, r) => sum + Number(r.amount), 0) };
}
export function validatePrice(value: unknown, intent: Pick<CheckoutIntent, "plan" | "priceId" | "amountPence">, config: StripeConfig, recurring: boolean, requireActive = false): void {
  const price = modeObject(value, "price", config);
  const termsMatch = recurring
    ? isPlan(intent.plan) && price.type === "recurring" && object(price.recurring).interval === plans[intent.plan].interval && object(price.recurring).interval_count === 1 &&
      object(price.recurring).usage_type === "licensed" && price.unit_amount === intent.amountPence
    : price.type === "one_time" && price.recurring === null && price.unit_amount === intent.amountPence;
  if (price.id !== intent.priceId || !termsMatch || price.currency !== "gbp" || (requireActive && price.active !== true) ||
      price.billing_scheme !== "per_unit" || price.transform_quantity !== null) throw new Error("stripe_price");
}
async function validateSession(session: Record<string, unknown>, intent: CheckoutIntent,
  config: StripeConfig, fetcher: typeof fetch): Promise<void> {
  modeObject(session, "checkout.session", config);
  const sessionId = providerId(session.id, sessionPrefix(config));
  // Old one-off receipts and refunds have no plan. A plan-bound intent can only settle as a subscription.
  const recurring = isPlan(intent.plan);
  if (recurring) {
    if (intent.tier !== "system" || session.mode !== "subscription" || session.payment_intent !== null ||
        (session.status !== "complete" && session.invoice != null) ||
        !(session.subscription === null || (session.status === "complete" && typeof session.subscription === "string" &&
          /^sub_[A-Za-z0-9]{1,120}$/.test(session.subscription)))) throw new Error("stripe_session");
  } else if (intent.plan != null || session.mode !== "payment" || session.subscription !== null) throw new Error("stripe_session");
  if (session.client_reference_id !== intent.id ||
      session.payment_link !== null || Object.keys(object(session.metadata)).length !== 0 || session.currency !== "gbp" || session.amount_total !== intent.amountPence ||
      session.amount_subtotal !== intent.amountPence || !["open", "complete", "expired"].includes(String(session.status)) ||
      !["paid", "unpaid"].includes(String(session.payment_status)) || object(session.automatic_tax).enabled !== false ||
      (intent.sessionId !== null && intent.sessionId !== sessionId)) throw new Error("stripe_session");
  const totals = object(session.total_details);
  if (totals.amount_discount !== 0 || totals.amount_tax !== 0 || totals.amount_shipping !== 0) throw new Error("stripe_terms");
  const items = list(await stripeRequest(config, `/v1/checkout/sessions/${sessionId}/line_items?limit=2`, undefined, undefined, fetcher));
  if (items.length !== 1) throw new Error("stripe_package");
  const item = items[0]; validatePrice(item.price, intent, config, recurring);
  if (item.quantity !== 1 || item.currency !== "gbp" || item.amount_subtotal !== intent.amountPence ||
      item.amount_total !== intent.amountPence || item.amount_discount !== 0 || item.amount_tax !== 0) throw new Error("stripe_package");
}
/** Stamp the offer catalogue in the existing intent digest. The selected plan and the
 * buyer's dated start request are recorded separately. No clock or buyer data here. */
export function checkoutContext(config: StripeConfig, origin: string): string {
  const offers = (Object.keys(plans) as Plan[]).sort().map(plan => [plan, plans[plan], renewalSummary(plan)]);
  return createHash("sha256").update(JSON.stringify(["kws-plan-checkout-v5", config.mode, origin, offers])).digest("hex");
}
/** Stripe can stay open past midnight, so give the rule here and the date on our checkout and receipt. */
export function renewalSummary(plan: Plan = "family-year"): string {
  const { pence, interval } = plans[plan];
  const timing = interval === "year" ? "365 days after the day you pay (UK time)" : "one calendar month from the start of your subscription (UTC)";
  const reminder = interval === "year" ? `We email you ${yearlyReminderTiming("each renewal")}.` : monthlyReminders();
  return `Your membership starts on the day you pay. It opens when we record delivery of your confirmation email, or when you confirm that you have saved your copy. It renews automatically at ${gbpPence(pence)} a ${interval}, ${timing}, unless you cancel. ${reminder} On your account page, “Cancel renewal” stops future payments at any time. For a full refund, choose “Refund this payment” there within 14 days of paying.`;
}
/** Ordinary checkout creation retries reuse the original idempotency key. */
async function checkoutSession(intent: CheckoutIntent, config: StripeConfig, origin: string,
  fetcher: typeof fetch): Promise<Record<string, unknown>> {
  if (!isBillingTier(intent.tier) || !validAmount(intent.amountPence) || intent.currency !== "GBP") {
    throw new Error("stripe_package");
  }
  providerId(intent.priceId, "price");
  let session: Record<string, unknown>;
  if (intent.sessionId) {
    const id = providerId(intent.sessionId, sessionPrefix(config));
    session = await stripeRequest(config, `/v1/checkout/sessions/${id}`, undefined, undefined, fetcher);
  } else {
    // A missing local ID is NOT proof that creation failed. Reuse the original
    // request within retention; beyond that window only manual reconciliation is safe.
    if (intent.providerContext !== checkoutContext(config, origin)) throw new Error("stripe_recovery_required");
    const age = Date.now() - Date.parse(intent.createdAt);
    if (!Number.isFinite(age) || age < -300000 || age > 23 * 3600000) throw new Error("stripe_recovery_required");
    const recurring = intent.tier === "system";
    if (recurring ? !isPlan(intent.plan) || intent.amountPence !== expectedPence(intent.plan) : intent.plan != null) {
      throw new Error("stripe_package");
    }
    validatePrice(await stripeRequest(config, `/v1/prices/${intent.priceId}`, undefined, undefined, fetcher), intent, config, recurring, true);
    const body = new URLSearchParams({ mode: recurring ? "subscription" : "payment", client_reference_id: intent.id,
      "line_items[0][price]": intent.priceId, "line_items[0][quantity]": "1",
      "allowed_payment_method_types[0]": "card",
      success_url: `${origin}/library?checkout=returned`, cancel_url: intent.tier === "gift" ? `${origin}/gift` : origin + checkoutPath(intent.tier, intent.plan ?? undefined),
    });
    if (intent.plan) body.set("custom_text[submit][message]", renewalSummary(intent.plan));
    else body.set("payment_intent_data[capture_method]", "automatic");
    if (intent.tier === "gift") {
      body.set("success_url", `${origin}/gift?result=returned`);
      body.set("custom_text[submit][message]", GIFT_TERMS);
    }
    // A session created before the new contract rules start (UK midnight, 1 January 2027) closes at that midnight
    // (lib/checkout.ts checkoutSessionExpiry), counted from when it is actually created: a checkout made on
    // 30 December and retried on 31 December still closes at midnight (Astra round 4). Too close to midnight, none
    // is created. Only near that midnight can a retry's body differ, and Stripe then refuses it: fail closed.
    const created = new Date();
    if (!checkoutOpenNow(created)) throw new Error("checkout_wording");
    const expiry = checkoutSessionExpiry(created);
    if (expiry !== null) body.set("expires_at", String(expiry));
    session = await stripeRequest(config, "/v1/checkout/sessions", body, intent.id, fetcher);
  }
  await validateSession(session, intent, config, fetcher);
  return session;
}
export function nativeCheckoutSession(config: StripeConfig, origin: string, fetcher: typeof fetch = fetch): CheckoutIo["createSession"] {
  return async intent => {
    const session = await checkoutSession(intent, config, origin, fetcher);
    if (session.status !== "open" || session.payment_status !== "unpaid" || typeof session.url !== "string") throw new Error("stripe_checkout_closed");
    const url = new URL(session.url);
    const pathMatches = url.pathname === `/c/pay/${session.id}` || url.pathname === `/g/pay/${session.id}`;
    if (url.origin !== "https://checkout.stripe.com" || url.username || url.password || !pathMatches) throw new Error("stripe_url");
    return { id: String(session.id), url: url.href, intentId: intent.id, tier: intent.tier,
      amountPence: intent.amountPence, currency: intent.currency };
  };
}
/**
 * What became of a completed checkout Stripe does not call paid. The pages and a fresh attempt both ask this, so neither says
 * the way is clear while the other refuses. "over" only once nothing can still be taken: the subscription's first bill is void,
 * or a one-off payment is cancelled with nothing received. A payment that could still be put right is never over.
 */
export async function unpaidCheckout(session: Record<string, unknown>, amountPence: number | null, config: StripeConfig,
  fetcher: typeof fetch): Promise<"paid" | "processing" | "over" | "unclear"> {
  if (session.status !== "complete" || session.payment_status !== "unpaid") return "unclear";
  const subscription = session.mode === "subscription";
  let paymentId = session.payment_intent;
  if (subscription) {
    // Stripe leaves payment_intent empty here. The payment belongs to the subscription's first bill.
    const invoice = await fetchInvoice(providerId(session.invoice, "in"), config, fetcher);
    if (invoiceSubscription(invoice) !== session.subscription || invoice.billing_reason !== "subscription_create" ||
        invoice.currency !== "gbp" || (amountPence !== null && invoice.amount_due !== amountPence)) return "unclear";
    if (invoice.status === "paid") return "paid";
    if (invoice.status === "void") return invoice.amount_paid === 0 ? "over" : "unclear";
    const payments = list(invoice.payments);
    if (payments.length !== 1) return "unclear";
    paymentId = object(payments[0].payment).payment_intent;
  }
  const id = providerId(paymentId, "pi");
  const payment = modeObject(await stripeRequest(config, `/v1/payment_intents/${id}`, undefined, undefined, fetcher), "payment_intent", config);
  if (payment.id !== id || payment.currency !== "gbp" || (amountPence !== null && payment.amount !== amountPence)) return "unclear";
  if (payment.status === "processing") return "processing";
  return !subscription && payment.status === "canceled" && payment.amount_received === 0 ? "over" : "unclear";
}
/** Read-only unless a buyer explicitly switches from one subscription plan to another. */
export function nativeTerminalUnpaid(config: StripeConfig, origin: string, fetcher: typeof fetch = fetch) {
  return async (intent: CheckoutIntent, replacement?: Plan): Promise<string> => {
    if (!intent.sessionId) throw new Error("intent_recovery_required");
    let session = await checkoutSession(intent, config, origin, fetcher);
    if (session.status === "open" && session.payment_status === "unpaid" &&
        isPlan(intent.plan) && isPlan(replacement) && intent.plan !== replacement) {
      // validateSession checked the binding, line item and absence of a subscription, invoice or payment intent.
      // If payment wins the race, Stripe refuses expiry. Never retire on the POST alone.
      const closed = modeObject(await stripeRequest(config, `/v1/checkout/sessions/${intent.sessionId}/expire`,
        new URLSearchParams(), `kws-expire-${intent.id}`, fetcher), "checkout.session", config);
      if (closed.id !== intent.sessionId || closed.status !== "expired" || closed.payment_status !== "unpaid" ||
          closed.payment_intent !== null || closed.subscription !== null || closed.invoice != null) throw new Error("intent_recovery_required");
      session = await checkoutSession(intent, config, origin, fetcher);
    }
    // Expired and unpaid, or complete with a delayed payment that failed (KW-A9). Never paid or still processing.
    const expired = session.status === "expired";
    if (session.mode === "subscription" && session.status === "complete" &&
        await unpaidCheckout(session, intent.amountPence, config, fetcher) === "over") return String(session.id);
    if (session.payment_status !== "unpaid" || !(expired || session.status === "complete" && session.payment_intent !== null)) {
      throw new Error("intent_recovery_required");
    }
    if (session.payment_intent !== null) {
      const id = providerId(session.payment_intent, "pi");
      const payment = modeObject(await stripeRequest(config, `/v1/payment_intents/${id}`, undefined, undefined, fetcher), "payment_intent", config);
      // A failed payment created by a Checkout Session cannot be cancelled at the provider, and a complete session
      // cannot be expired, so that case stays held for recovery. Only an already-cancelled, exactly bound payment
      // with nothing received is terminal proof.
      if (payment.status !== "canceled" || payment.id !== id || payment.amount_received !== 0 ||
          payment.amount !== intent.amountPence || payment.currency !== "gbp") throw new Error("intent_recovery_required");
    }
    return String(session.id);
  };
}
interface BoundIntent extends CheckoutIntent { paymentId: string | null }
async function boundIntent(db: SupabaseClient, sessionId: string): Promise<BoundIntent> {
  const result = await db.from("billing_intents").select("*").eq("session_id", sessionId).single();
  const row = result.data;
  if (result.error || !row || row.session_id !== sessionId || !isBillingTier(row.tier) ||
      !validAmount(row.amount_pence) || row.currency !== "GBP") throw new Error("billing_binding");
  if (row.erased_at !== null && row.erased_at !== undefined && row.user_id === null && row.auth_subject === null) {
    return { id: row.id, tier: row.tier, plan: row.plan, amountPence: row.amount_pence, currency: row.currency,
      priceId: row.price_id, sessionId: row.session_id, createdAt: row.created_at, paymentId: row.payment_id };
  }
  const owner = await db.from("users").select("id,auth_subject").eq("id", row.user_id).single();
  if (owner.error || !owner.data?.auth_subject || owner.data.id !== row.user_id || owner.data.auth_subject !== row.auth_subject) {
    throw new Error("billing_identity");
  }
  return { id: row.id, tier: row.tier, plan: row.plan, amountPence: row.amount_pence, currency: row.currency,
    priceId: row.price_id, sessionId: row.session_id, createdAt: row.created_at, paymentId: row.payment_id };
}
const sessionEvents: Record<string, BillingEvent["kind"]> = {
  "checkout.session.completed": "paid", "checkout.session.async_payment_succeeded": "paid",
  "checkout.session.async_payment_failed": "failed", "checkout.session.expired": "abandoned",
};
const refundEvents = ["charge.refunded", "refund.created", "refund.updated"];
/** Native objects are freshly retrieved; notification metadata never supplies ownership. */
async function nativeProjection(event: Record<string, unknown>, config: StripeConfig, db: SupabaseClient,
  fetcher: typeof fetch): Promise<BillingEvent | null> {
  const type = String(event.type); const notification = object(object(event.data).object);
  let sessionId: string; let notifiedCharge: string | null = null;
  if (Object.prototype.hasOwnProperty.call(sessionEvents, type)) {
    if (notification.object !== "checkout.session" || notification.livemode !== (config.mode === "live")) throw new Error("stripe_notification");
    sessionId = providerId(notification.id, sessionPrefix(config));
  } else if (refundEvents.includes(type)) {
    if (type === "charge.refunded") {
      modeObject(notification, "charge", config); notifiedCharge = providerId(notification.id, "ch");
    } else {
      if (notification.object !== "refund" || !refundModeMatches(notification, config)) throw new Error("stripe_notification");
      const refundId = providerId(notification.id, "re");
      const refund = await stripeRequest(config, `/v1/refunds/${refundId}`, undefined, undefined, fetcher);
      if (refund.id !== refundId || refund.object !== "refund" || !refundModeMatches(refund, config) || refund.status !== "succeeded") throw new Error("stripe_refund_pending");
      notifiedCharge = providerId(refund.charge, "ch");
    }
    const charge = modeObject(await stripeRequest(config, `/v1/charges/${notifiedCharge}`, undefined, undefined, fetcher), "charge", config);
    if (charge.id !== notifiedCharge) throw new Error("stripe_charge");
    const payment = providerId(charge.payment_intent, "pi");
    const sessions = list(await stripeRequest(config, `/v1/checkout/sessions?payment_intent=${payment}&limit=2`, undefined, undefined, fetcher));
    if (sessions.length !== 1 || sessions[0].payment_intent !== payment) throw new Error("stripe_session");
    sessionId = providerId(sessions[0].id, sessionPrefix(config));
  } else {
    // Recurring cancellation/reactivation and unknown terms need an explicit method.
    // No successful ACK falsely implies native subscription handling is implemented.
    throw new Error("stripe_unsupported_event");
  }
  const intent = await boundIntent(db, sessionId);
  const session = await stripeRequest(config, `/v1/checkout/sessions/${sessionId}`, undefined, undefined, fetcher);
  if (session.id !== sessionId) throw new Error("stripe_session");
  await validateSession(session, intent, config, fetcher);
  if (session.mode === "subscription") {
    // KW-S2: access comes from the subscription records, not from a one-off purchase event. An expired or
    // failed subscription checkout records nothing (the intent is retired by the next checkout, as before).
    if (refundEvents.includes(type)) throw new Error("stripe_session");
    if (type === "checkout.session.completed" || type === "checkout.session.async_payment_succeeded") {
      if (session.status === "complete" && session.payment_status === "paid") {
        await completeSubscriptionCheckout(event, session, intent, config, db, fetcher);
      } else if (type === "checkout.session.async_payment_succeeded") throw new Error("stripe_payment_pending");
    }
    return null;
  }
  let kind = sessionEvents[type] ?? "refunded";
  let occurredAt = timestamp(event.created); let capturedAt: string | null = null;
  let paymentId: string | null = session.payment_intent === null ? null : providerId(session.payment_intent, "pi");
  if (intent.paymentId && intent.paymentId !== paymentId) throw new Error("stripe_payment_binding");
  if (session.payment_status === "paid") {
    if (session.status !== "complete" || !paymentId) throw new Error("stripe_payment");
    const payment = modeObject(await stripeRequest(config, `/v1/payment_intents/${paymentId}`, undefined, undefined, fetcher), "payment_intent", config);
    if (payment.id !== paymentId || payment.status !== "succeeded" || payment.amount !== intent.amountPence ||
        payment.amount_received !== intent.amountPence || payment.currency !== "gbp" ||
        payment.capture_method !== "automatic") throw new Error("stripe_payment");
    const chargeId = providerId(payment.latest_charge, "ch");
    if (notifiedCharge && chargeId !== notifiedCharge) throw new Error("stripe_charge_binding");
    const charge = modeObject(await stripeRequest(config, `/v1/charges/${chargeId}?expand[]=balance_transaction`, undefined, undefined, fetcher), "charge", config);
    if (charge.id !== chargeId || charge.payment_intent !== paymentId || charge.amount !== intent.amountPence ||
        charge.amount_captured !== intent.amountPence || charge.currency !== "gbp" || charge.paid !== true ||
        charge.captured !== true || charge.status !== "succeeded" || charge.disputed !== false) throw new Error("stripe_charge");
    const balance = object(charge.balance_transaction);
    if (balance.object !== "balance_transaction" || balance.source !== chargeId || balance.type !== "charge" ||
        balance.amount !== intent.amountPence || balance.currency !== "gbp") throw new Error("stripe_capture_time");
    capturedAt = timestamp(balance.created);
    if (charge.amount_refunded !== 0) {
      if (charge.amount_refunded !== intent.amountPence || charge.refunded !== true) throw new Error("stripe_partial_refund_held");
      const { succeeded, waiting, returned } = await refundsFor("charge", chargeId, config, fetcher);
      if (waiting || returned !== intent.amountPence || succeeded.some(r => r.payment_intent !== paymentId)) throw new Error("stripe_refund");
      kind = "refunded"; occurredAt = timestamp(Math.max(...succeeded.map(r => Number(r.created))));
    } else {
      if (charge.refunded !== false || refundEvents.includes(type)) throw new Error("stripe_refund");
      // Stale failure/expiry after actual capture is reconciled to verified payment.
      kind = "paid"; occurredAt = capturedAt;
    }
  } else {
    if (refundEvents.includes(type) || type === "checkout.session.async_payment_succeeded") throw new Error("stripe_payment_pending");
    if (type === "checkout.session.completed") return null; // delayed payment: no grant until paid
    if (kind === "abandoned" && session.status !== "expired") throw new Error("stripe_expiry");
    if (kind === "failed" && paymentId) {
      const payment = modeObject(await stripeRequest(config, `/v1/payment_intents/${paymentId}`, undefined, undefined, fetcher), "payment_intent", config);
      if (payment.id !== paymentId || payment.currency !== "gbp" || payment.amount !== intent.amountPence ||
          !["requires_payment_method", "canceled"].includes(String(payment.status)) || payment.amount_received !== 0) throw new Error("stripe_failure");
    }
  }
  return parseBillingEvent({ version: 1, id: event.id, intentId: intent.id, sessionId, paymentId,
    tier: intent.tier, amountPence: intent.amountPence, currency: intent.currency, kind, occurredAt, capturedAt });
}
export async function receiveStripeEvent(request: Request, config: StripeConfig, db: SupabaseClient,
  fetcher: typeof fetch = fetch): Promise<Response> {
  const headers = { "Cache-Control": "no-store" }; let event: Record<string, unknown>;
  try {
    const body = await readBillingBody(request);
    if (!config.webhookSecret || !verifyBillingSignature(body, request.headers.get("stripe-signature"), config.webhookSecret)) {
      return new Response("Invalid signature", { status: 400, headers });
    }
    event = object(JSON.parse(body));
    providerId(event.id, "evt"); timestamp(event.created);
    if (event.object !== "event" || event.livemode !== (config.mode === "live") || event.account || event.context) throw new Error("stripe_mode");
  } catch { return new Response("Invalid event", { status: 400, headers }); }
  try { await applyStripeEvent(event, config, db, fetcher); return new Response(null, { status: 204, headers }); }
  catch { return new Response("Billing reconciliation held; retry later", { status: 503, headers }); }
}
/** Everything one message leads to. It only names an object: every fact is read again from Stripe. Anything not fully explained throws. */
export async function applyStripeEvent(event: Record<string, unknown>, config: StripeConfig, db: SupabaseClient, fetcher: typeof fetch): Promise<void> {
  // KW-S2: auto-renewing memberships. Subscription events, and refunds of subscription invoices,
  // go to the subscription projection; everything else stays on the one-off path below.
  if (isSubscriptionEventType(event.type)) {
    if (await returnLateRenewal(event, config, db, fetcher) || await keepOverduePayment(event, config, db, fetcher)) return;
    const projection = await subscriptionProjection(event, config, db, fetcher);
    // Once the ending is on record the adult can buy again, so any bill they could still pay is cleared first.
    if (projection?.kind === "subscription_state" && projection.status === "canceled") await voidOpenInvoices(config, projection.subscription, fetcher);
    const refunded = projection?.kind === "invoice_paid" ? await refundAlreadyMade(projection, config, db, fetcher) : null;
    if (projection) await persistSubscriptionEvent(db, projection, subscriptionEventDigest(event), refunded);
    if (refunded) await endRefundedSubscription(refunded, config, db, fetcher);
    // "End now" ends the subscription first and refunds second. If it stopped in between, the refund is made here.
    if (projection?.kind === "subscription_state" && projection.status === "canceled") await settleEnded(projection.subscription, config, db, fetcher);
    // A renewal collected across a refund made outside the account: recorded first, then refunded (Astra round 6).
    if (projection?.kind === "invoice_paid" && !refunded) await settleRenewalAfterRefund(projection, config, db, fetcher);
    return;
  }
  if (await recordDispute(event, config, db, fetcher)) return;
  if (await retryFailedRefund(event, config, db, fetcher)) return;
  const subscriptionRefund = await subscriptionRefundProjection(event, config, db, fetcher);
  if (subscriptionRefund) {
    if (await lateRenewalRefunded(subscriptionRefund, config, db, fetcher)) return;
    await persistSubscriptionEvent(db, subscriptionRefund, subscriptionEventDigest(event));
    // Recorded first, then the subscription ends: a failure here answers 503, Stripe retries, and the record is
    // the same event again (no-op).
    await endRefundedSubscription(subscriptionRefund, config, db, fetcher);
    return;
  }
  const projection = await nativeProjection(event, config, db, fetcher);
  if (projection) {
    // Stable native identity digest: mutable retrieved state must not create a
    // conflicting digest when the same success event is retried after a refund.
    const sourceDigest = createHash("sha256").update(JSON.stringify({ id: event.id, type: event.type,
      objectId: object(object(event.data).object).id, created: event.created, livemode: event.livemode })).digest("hex");
    await persistBillingEvent(db, projection, sourceDigest);
  }
}

/** A message of our own, named the same on every try, so a second one never records anything twice. */
const ownMessage = (config: StripeConfig, type: string, on: string, object: string, created: unknown) => ({ object: "event", type, created, livemode: config.mode === "live",
  id: `evt_kwsrecheck_${createHash("sha256").update(`${type}:${on}`).digest("hex").slice(0, 40)}`,
  data: { object: { id: on, object, livemode: config.mode === "live" } } });

/** Records a paid membership bill exactly as Stripe's message about it would have, for one that hasn't reached us. */
export async function recordPaidInvoice(invoiceId: string, config: StripeConfig, db: SupabaseClient, fetcher: typeof fetch): Promise<void> {
  // Dated by the payment itself, so the date never changes between tries and is never before it.
  const paid = list((await fetchInvoice(invoiceId, config, fetcher)).payments).find((p) => p.status === "paid");
  const { paid_at } = object(object(paid).status_transitions);
  await applyStripeEvent(ownMessage(config, "invoice.paid", invoiceId, "invoice", paid_at), config, db, fetcher);
}

/** The most calls one paid checkout takes to record, with room for a payment that has been refunded since. */
export const CHECKOUT_CALLS = 27;
/**
 * A payment page Stripe should have told us the end of (H03 J01-1). Stripe stops repeating a message after three days, and only the
 * first payment opens a membership, so the timer asks about each of our own unfinished checkouts and records what it finds exactly as
 * the message would have. waiting: not paid, or Stripe didn't answer. settled: recorded, or over without a payment. stuck: paid, and it
 * could not be recorded, or nobody could say for two days.
 */
export async function recheckCheckout(row: { id: string; session: string; made: string }, config: StripeConfig, db: SupabaseClient, now: Date,
  fetcher: typeof fetch): Promise<"waiting" | "settled" | "stuck"> {
  let paid = false;
  try {
    const sessionId = providerId(row.session, sessionPrefix(config));
    const session = modeObject(await stripeRequest(config, `/v1/checkout/sessions/${sessionId}`, undefined, undefined, fetcher), "checkout.session", config);
    if (session.id !== sessionId || session.client_reference_id !== row.id) throw new Error("stripe_session");
    if (session.payment_status !== "paid") return session.status === "expired" ? "settled" : "waiting";
    paid = true;
    const recurring = session.mode === "subscription";
    await applyStripeEvent(ownMessage(config, "checkout.session.completed", sessionId, "checkout.session",
      recurring ? Math.floor(now.getTime() / 1000) : session.created), config, db, fetcher);
    if (recurring) await recordPaidInvoice(providerId(session.invoice, "in"), config, db, fetcher);
    return "settled";
  } catch { return paid || now.getTime() - Date.parse(row.made) > 2 * 86_400_000 ? "stuck" : "waiting"; }
}
