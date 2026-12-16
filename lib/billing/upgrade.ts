import type { SupabaseClient } from "@supabase/supabase-js";
import { checkoutOpenNow, liveCheckoutAllowed, upgradeStartWording } from "../checkout";
import { canSell } from "../legal";
import { expectedPence, isOfferedPlan, plans } from "../pricing";
import { list, modeObject, object, providerId, stripePriceId, stripeRequest, validatePrice, type StripeConfig } from "./fulfilment";
import type { MemberSubscription } from "./membership-account";
import { isRunningSubscriptionStatus, ukDate } from "./subscription";

export function upgradeAvailable(config: StripeConfig | null, now: Date) {
  return config?.mode === "test" && liveCheckoutAllowed(config.mode) && canSell() && checkoutOpenNow(now)
    && isOfferedPlan("plus-year")
    && !!stripePriceId("system", "plus-year");
}

// Count UK dates, not 24-hour blocks across a clock change. Only the current paid invoice earns credit.
export function upgradeQuote(sub: MemberSubscription, now: Date) {
  const payment = sub.payments[0];
  if (!isRunningSubscriptionStatus(sub.status) || sub.endedAt || sub.cancelAtPeriodEnd || plans[sub.plan].tier !== "family" ||
      !payment || sub.payments.some(p => p.refunded) || !Number.isSafeInteger(payment.amountPence) || payment.amountPence <= 0 ||
      !(Date.parse(payment.paidAt) <= +now && +now < Date.parse(payment.periodEnd) && +now < Date.parse(sub.currentPeriodEnd))) return null;
  const day = ukDate(now);
  const end = Date.parse(ukDate(new Date(payment.periodEnd)));
  const days = (end - Date.parse(ukDate(new Date(payment.paidAt)))) / 86_400_000;
  const unusedDays = (end - Date.parse(day)) / 86_400_000;
  if (days <= 0) return null;
  const credit = Math.min(payment.amountPence, Math.round(payment.amountPence * unusedDays / days));
  const due = expectedPence("plus-year") - credit;
  if (due < 100) return null;
  return { credit, due, day, invoice: payment.invoice, token: [payment.invoice, day, due].join(".") };
}

/** Replace the existing item. A failed collection must leave Family untouched. Only invoice.paid grants Plus. */
export async function upgradeToPlus(db: SupabaseClient, config: StripeConfig, sub: MemberSubscription,
  token: string, wording: string, now = new Date(), fetcher: typeof fetch = fetch) {
  const quote = upgradeQuote(sub, now);
  const priceId = stripePriceId("system", "plus-year");
  if (!quote || quote.token !== token || !priceId || !upgradeAvailable(config, now) ||
      wording !== upgradeStartWording(now).version) throw new Error("upgrade_unavailable");

  const path = `/v1/subscriptions/${providerId(sub.providerSubscription, "sub")}`;
  const provider = modeObject(await stripeRequest(config, path, undefined, undefined, fetcher), "subscription", config);
  const items = list(provider.items);
  if (provider.id !== sub.providerSubscription || !isRunningSubscriptionStatus(provider.status) || provider.ended_at !== null ||
      provider.cancel_at_period_end !== false || provider.cancel_at || provider.pending_update || provider.pause_collection ||
      provider.collection_method !== "charge_automatically" || provider.currency !== "gbp" || provider.latest_invoice !== quote.invoice ||
      items.length !== 1 || items[0].quantity !== 1 || object(items[0].price).id !== stripePriceId("system", sub.plan) ||
      !(Number(items[0].current_period_end) * 1000 > +now)) throw new Error("upgrade_subscription");
  const item = providerId(items[0].id, "si");
  const price = await stripeRequest(config, `/v1/prices/${priceId}`, undefined, undefined, fetcher);
  validatePrice(price, { priceId, plan: "plus-year", amountPence: expectedPence("plus-year") }, config, true, true);

  // A refund may have reached Stripe before our ledger.
  const paid = sub.payments[0];
  const payment = modeObject(await stripeRequest(config, `/v1/payment_intents/${providerId(paid.paymentId, "pi")}?expand[]=latest_charge`,
    undefined, undefined, fetcher), "payment_intent", config);
  const charge = modeObject(payment.latest_charge, "charge", config);
  if (payment.id !== paid.paymentId || payment.status !== "succeeded" || payment.currency !== "gbp" ||
      payment.amount_received !== paid.amountPence || charge.payment_intent !== paid.paymentId ||
      charge.amount_captured !== paid.amountPence || charge.amount_refunded !== 0 || charge.disputed !== false) throw new Error("upgrade_payment");

  const body = new URLSearchParams({
    "items[0][id]": item, "items[0][price]": priceId, "items[0][quantity]": "1",
    proration_behavior: "none", payment_behavior: "error_if_incomplete",
    "metadata[kws_upgrade]": quote.token,
  });
  // End the paid first year's alignment trial in the same update that starts Plus.
  body.set(provider.status === "trialing" ? "trial_end" : "billing_cycle_anchor[type]", "now");
  if (quote.credit) {
    body.set("add_invoice_items[0][price_data][product]", providerId(price.product, "prod"));
    body.set("add_invoice_items[0][price_data][currency]", "gbp");
    body.set("add_invoice_items[0][price_data][unit_amount]", String(-quote.credit));
    body.set("add_invoice_items[0][quantity]", "1");
  }
  const prepared = await db.rpc("kws_prepare_upgrade", { sub: sub.id, family: quote.invoice, quoted_day: quote.day,
    due: quote.due, plus_price: priceId, wording });
  const { attempt, retry } = prepared.data ?? {};
  if (prepared.error || typeof attempt !== "string" || !/^[1-9]\d*$/.test(attempt) || typeof retry !== "boolean") {
    throw new Error("upgrade_unavailable");
  }
  body.set("metadata[kws_upgrade_attempt]", attempt);
  // Preserve the first write's key. A replacement after expiry must not replay a declined collection.
  const key = `kws-upgrade-${quote.invoice}` + (retry ? `-${attempt}` : "");
  const updated = modeObject(await stripeRequest(config, path, body, key, fetcher), "subscription", config);
  const changed = list(updated.items);
  if (updated.id !== provider.id || updated.status !== "active" || changed.length !== 1 ||
      changed[0].id !== item || object(changed[0].price).id !== priceId ||
      providerId(updated.latest_invoice, "in") === quote.invoice) throw new Error("upgrade_unconfirmed");
}
