/** KW-S2 step 3: full-price membership subscriptions (mocked Stripe and database). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { recurringPrice, subscriptionLine } from "./helpers/subscription-line";
import { createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { POST } from "../app/api/billing/webhook/route";
import { nativeCheckoutSession, stripeConfig, checkoutContext, renewalSummary } from "../lib/billing/fulfilment";
import type { CheckoutIntent } from "../lib/checkout";
vi.mock("../lib/db", () => ({ getDb: vi.fn() }));
import { getDb } from "../lib/db";

const now = Date.parse("2026-12-20T10:00:00.000Z");
const seconds = now / 1000;
const secret = "whsec_" + "f".repeat(40);
const INTENT_ID = "12345678-1234-4234-8234-123456789abc";
// A December payment (Ben, 11 Dec 2026: access starts the day you pay), 5 minutes before "now".
const PAID_ISO = new Date((seconds - 300) * 1000).toISOString();
const RENEWAL_ISO = new Date((seconds - 300 + 365 * 86400) * 1000).toISOString();


function fixture() {
  const intent: CheckoutIntent = { id: INTENT_ID, tier: "system", plan: "family-year", amountPence: 9900, currency: "GBP", priceId: "price_year",
    sessionId: null, createdAt: new Date(now - 60_000).toISOString(), providerContext: checkoutContext(stripeConfig()!, "https://keepwise.test") };
  const price = { object: "price", id: "price_year", livemode: false, active: true, type: "recurring", currency: "gbp", unit_amount: 9900,
    recurring: { interval: "year", interval_count: 1, usage_type: "licensed" }, billing_scheme: "per_unit", transform_quantity: null };
  const session = { object: "checkout.session", id: "cs_test_sub", livemode: false, mode: "subscription", subscription: null as string | null,
    payment_intent: null, payment_link: null, client_reference_id: INTENT_ID, metadata: {}, currency: "gbp",
    amount_subtotal: 9900, amount_total: 9900, automatic_tax: { enabled: false },
    total_details: { amount_discount: 0, amount_tax: 0, amount_shipping: 0 },
    status: "open", payment_status: "unpaid", url: "https://checkout.stripe.com/c/pay/cs_test_sub" };
  const item = { price, quantity: 1, currency: "gbp", amount_subtotal: 9900, amount_total: 9900, amount_discount: 0, amount_tax: 0 };
  const subscription = { object: "subscription", id: "sub_new", created: seconds - 310, livemode: false, status: "active", currency: "gbp",
    billing_cycle_anchor: seconds - 300, latest_invoice: "in_first", trial_end: null as number | null,
    items: { object: "list", has_more: false, data: [{ price: recurringPrice("price_year", 9900, "year"), quantity: 1, current_period_start: seconds - 300, current_period_end: Date.parse(RENEWAL_ISO) / 1000 }] } };
  const invoice = { object: "invoice", id: "in_first", livemode: false, status: "paid", currency: "gbp", billing_reason: "subscription_create",
    amount_due: 9900, amount_paid: 9900, amount_remaining: 0,
    parent: { type: "subscription_details", subscription_details: { subscription: "sub_new" } },
    lines: { object: "list", has_more: false, data: [subscriptionLine("price_year", 9900, seconds - 300, subscription.items.data[0].current_period_end)] },
    payments: { object: "list", has_more: false, data: [{ object: "invoice_payment", invoice: "in_first", amount_paid: 9900, currency: "gbp",
      status: "paid", get status_transitions() { return { paid_at: charge.balance_transaction.created, canceled_at: null }; }, payment: { type: "payment_intent", payment_intent: "pi_first" } }] } };
  const payment = { object: "payment_intent", id: "pi_first", livemode: false, status: "succeeded", amount: 9900, amount_received: 9900,
    currency: "gbp", latest_charge: "ch_first" };
  const charge = { object: "charge", id: "ch_first", livemode: false, payment_intent: "pi_first", amount: 9900, amount_captured: 9900, amount_refunded: 0, refunded: false,
    created: seconds - 300, currency: "gbp", paid: true, captured: true, status: "succeeded",
    balance_transaction: { object: "balance_transaction", source: "ch_first", type: "charge", amount: 9900, currency: "gbp", created: seconds - 300 } };
  const row = { id: INTENT_ID, user_id: "adult", auth_subject: "subject", tier: "system", plan: "family-year", amount_pence: 9900, currency: "GBP",
    price_id: "price_year", session_id: "cs_test_sub", payment_id: null, created_at: intent.createdAt };
  const posts: { path: string; body: URLSearchParams; key: string | null }[] = [];
  const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const path = new URL(String(input)).pathname;
    if (init?.method === "POST") {
      posts.push({ path, body: new URLSearchParams(String(init.body)), key: new Headers(init.headers).get("Idempotency-Key") });
      if (path === "/v1/checkout/sessions") return Response.json(session);
      if (path === "/v1/subscriptions/sub_new") {
        const end = Number(posts.at(-1)!.body.get("trial_end"));
        subscription.items.data[0].current_period_end = end;
        return Response.json(Object.assign(subscription, { status: "trialing", trial_end: end }));
      }
    }
    if (path === "/v1/prices/price_year") return Response.json(price);
    if (path.endsWith("/line_items")) return Response.json({ object: "list", has_more: false, data: [item] });
    if (path === "/v1/checkout/sessions/cs_test_sub") return Response.json(session);
    if (path === "/v1/subscriptions/sub_new") return Response.json(subscription);
    if (path === `/v1/invoices/${invoice.id}`) return Response.json(invoice);
    if (path === "/v1/payment_intents/pi_first") return Response.json(payment);
    if (path === "/v1/charges/ch_first") return Response.json(charge);
    throw new Error(`unexpected fixture request ${path}`);
  });
  const rpc = vi.fn(async (_name: string, _args: Record<string, unknown>) => ({ error: null, data: null }));
  const binding = { plan: "family-year", checkout_plan: "family-year", access_starts: PAID_ISO, provider_subscription: "sub_new" };
  const from = vi.fn((table: string) => ({ select: vi.fn(() => ({ eq: vi.fn(() => ({
    single: vi.fn(async () => ({ error: null, data: table === "billing_intents" ? row
      : table === "users" ? { id: "adult", auth_subject: "subject" }
      : binding })),
  })) })) }));
  const db = { from, rpc } as unknown as SupabaseClient;
  vi.mocked(getDb).mockReturnValue(db); vi.stubGlobal("fetch", fetcher);
  return { intent, row, price, session, item, subscription, invoice, payment, charge, posts, fetcher, rpc, binding };
}
function completed(type = "checkout.session.completed", created = seconds - 30) {
  const event = { object: "event", livemode: false, id: "evt_done", created, type,
    data: { object: { object: "checkout.session", id: "cs_test_sub", livemode: false } } };
  const body = JSON.stringify(event); const t = Date.now() / 1000;
  return new Request("https://keepwise.test/api/billing/webhook", { method: "POST", body, headers: {
    "Stripe-Signature": `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}` } });
}
function paidSession(f: ReturnType<typeof fixture>) {
  Object.assign(f.session, { status: "complete", payment_status: "paid", subscription: "sub_new", invoice: "in_first" });
}
beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(now); vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("BILLING_MODE", "test"); vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_year"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

function planFixture(plan: NonNullable<CheckoutIntent["plan"]>, amount: number, interval: string) {
  const f = fixture();
  f.intent.plan = f.row.plan = plan;
  f.intent.amountPence = f.row.amount_pence = f.price.unit_amount = amount;
  f.price.recurring.interval = interval;
  f.subscription.items.data[0].price = recurringPrice(f.price.id, amount, interval);
  f.invoice.lines.data[0].amount = amount;
  if (interval === "month") {
    f.subscription.created = f.subscription.billing_cycle_anchor;
    f.invoice.lines.data[0].period.end = f.subscription.items.data[0].current_period_end = Date.parse("2027-01-20T09:55:00Z") / 1000;
  }
  f.item.amount_total = f.item.amount_subtotal = f.session.amount_total = f.session.amount_subtotal = amount;
  f.invoice.amount_paid = f.invoice.amount_due = f.invoice.payments.data[0].amount_paid = amount;
  f.payment.amount = f.payment.amount_received = f.charge.amount = f.charge.amount_captured = f.charge.balance_transaction.amount = amount;
  return f;
}

function monthlyCheckoutAfterRenewal() {
  const f = planFixture("family-month", 1100, "month");
  paidSession(f);
  vi.setSystemTime(Date.parse("2027-01-21T10:00:00Z"));
  f.subscription.latest_invoice = "in_renewal";
  const item = f.subscription.items.data[0];
  item.current_period_start = f.invoice.lines.data[0].period.end;
  item.current_period_end = Date.parse("2027-02-20T09:55:00Z") / 1000;
  return f;
}

describe("membership subscription checkout", () => {
  it("binds the original monthly invoice when checkout is recovered after the first renewal", async () => {
    const f = monthlyCheckoutAfterRenewal();
    expect((await POST(completed())).status).toBe(204);
    expect(f.rpc).toHaveBeenCalledTimes(1);
    expect(f.rpc).toHaveBeenCalledWith("kws_bind_subscription", expect.objectContaining({
      intent: INTENT_ID, provider_subscription: "sub_new", plan: "family-month",
      contract_made: PAID_ISO, access_starts: PAID_ISO, period_end: "2027-01-20T09:55:00.000Z",
    }));
    expect(f.posts).toHaveLength(0);
  });
  it.each(["current_period_start", "current_period_end"] as const)(
    "holds monthly checkout recovery when the renewed item's %s is off the original anchor", async field => {
      const f = monthlyCheckoutAfterRenewal();
      f.subscription.items.data[0][field] += 86400;
      expect((await POST(completed())).status).toBe(503);
      expect(f.rpc).not.toHaveBeenCalled();
      expect(f.posts).toHaveLength(0);
    });
  it.each([
    ["family-year", 9900, "year"], ["family-month", 1100, "month"], ["plus-year", 19900, "year"],
  ] as const)("creates and binds %s at list price with no discounts or subscription edits", async (plan, amount, interval) => {
    const f = planFixture(plan, amount, interval);
    const created = await nativeCheckoutSession(stripeConfig()!, "https://keepwise.test", f.fetcher)(f.intent);
    expect(created.amountPence).toBe(amount);
    expect(f.posts[0].body.get("custom_text[submit][message]")).toContain(`£${amount / 100} a ${interval}`);
    expect(f.posts[0].body.has("discounts[0][coupon]")).toBe(false);
    paidSession(f);
    expect((await POST(completed())).status).toBe(204);
    expect(f.rpc).toHaveBeenCalledWith("kws_bind_subscription", expect.objectContaining({
      running_status: "active",
      plan, access_starts: PAID_ISO, period_end: interval === "month" ? "2027-01-20T09:55:00.000Z" : RENEWAL_ISO,
    }));
    expect(f.posts).toHaveLength(1);
  });
  it("creates a card-only subscription-mode session on the yearly price", async () => {
    const f = fixture();
    const created = await nativeCheckoutSession(stripeConfig()!, "https://keepwise.test", f.fetcher)(f.intent);
    expect(created).toMatchObject({ id: "cs_test_sub", amountPence: 9900, intentId: INTENT_ID });
    const create = f.posts.find((p) => p.path === "/v1/checkout/sessions")!;
    expect(create.key).toBe(INTENT_ID);
    expect(Object.fromEntries(create.body)).toEqual({ mode: "subscription", client_reference_id: INTENT_ID,
      "line_items[0][price]": "price_year", "line_items[0][quantity]": "1",
      "allowed_payment_method_types[0]": "card",
      success_url: "https://keepwise.test/library?checkout=returned", cancel_url: "https://keepwise.test/checkout/system",
      // Astra round 3: the renewal summary on Stripe's own page, fixed from the checkout's creation.
      "custom_text[submit][message]": renewalSummary() });
  });
  it.each([
    ["a one-off price", (f: ReturnType<typeof fixture>) => Object.assign(f.price, { type: "one_time", recurring: null })],
    ["a monthly price", (f: ReturnType<typeof fixture>) => { f.price.recurring.interval = "month"; }],
    ["a list price other than £99", (f: ReturnType<typeof fixture>) => { f.price.unit_amount = 12900; }],
    ["an inactive price", (f: ReturnType<typeof fixture>) => { f.price.active = false; }],
    ["a multi-year price", (f: ReturnType<typeof fixture>) => { f.price.recurring.interval_count = 2; }],
    ["a metered price", (f: ReturnType<typeof fixture>) => { f.price.recurring.usage_type = "metered"; }],
    ["an intent for the wrong plan", (f: ReturnType<typeof fixture>) => { f.intent.plan = "plus-year"; }],
  ])("refuses to sell on %s", async (_label, change) => {
    const f = fixture(); change(f);
    await expect(nativeCheckoutSession(stripeConfig()!, "https://keepwise.test", f.fetcher)(f.intent)).rejects.toThrow();
    expect(f.posts).toHaveLength(0);
  });
  it.each([
    ["a discounted line", (f: ReturnType<typeof fixture>) => { f.item.amount_discount = 1; }],
    ["a session discount", (f: ReturnType<typeof fixture>) => { f.session.total_details.amount_discount = 1; }],
    ["a bigger discount", (f: ReturnType<typeof fixture>) => { f.session.total_details.amount_discount = 5000; f.session.amount_total = 4900; }],
    ["a payment-mode session", (f: ReturnType<typeof fixture>) => { f.session.mode = "payment"; }],
    ["tax added", (f: ReturnType<typeof fixture>) => { f.session.total_details.amount_tax = 100; }],
  ])("refuses a returned session with %s", async (_label, change) => {
    const f = fixture(); change(f);
    await expect(nativeCheckoutSession(stripeConfig()!, "https://keepwise.test", f.fetcher)(f.intent)).rejects.toThrow();
  });
  it("on a December payment, binds the subscription with access from the payment and records the first renewal 365 days on", async () => {
    const f = fixture(); paidSession(f);
    expect((await POST(completed())).status).toBe(204);
    expect(f.rpc).toHaveBeenCalledTimes(1);
    expect(f.rpc).toHaveBeenCalledWith("kws_bind_subscription", { intent: INTENT_ID, provider_subscription: "sub_new", plan: "family-year",
      running_status: "active",
      contract_made: new Date(f.subscription.created * 1000).toISOString(), access_starts: PAID_ISO, period_end: RENEWAL_ISO, observed_at: new Date((seconds - 30) * 1000).toISOString() });
    expect(f.posts).toHaveLength(0);
  });
  it("a change to the price setting does not strand a paid subscription checkout", async () => {
    const f = fixture(); paidSession(f); vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_other");
    expect((await POST(completed())).status).toBe(204);
    expect(f.rpc).toHaveBeenCalledWith("kws_bind_subscription", expect.objectContaining({ provider_subscription: "sub_new" }));
  });
  it("binds the December subscription order even when capture and checkout notification cross UK midnight", async () => {
    const f = fixture(); paidSession(f);
    f.subscription.created = Date.parse("2026-12-31T23:59:58Z") / 1000;
    const paid = Date.parse("2027-01-01T00:02:00Z") / 1000;
    vi.setSystemTime((paid + 60) * 1000);
    f.charge.balance_transaction.created = paid;
    expect((await POST(completed("checkout.session.completed", paid + 30))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1]).toMatchObject({ contract_made: "2026-12-31T23:59:58.000Z", access_starts: "2027-01-01T00:02:00.000Z" });
  });
  it("a buyer after 1 January 2027 (DMCC subscription rules in force) also gets 365 days from their payment", async () => {
    vi.setSystemTime(Date.parse("2027-03-01T10:00:00.000Z"));
    const f = fixture(); paidSession(f);
    const paid = Date.parse("2027-03-01T09:55:00.000Z") / 1000; f.charge.balance_transaction.created = paid;
    f.subscription.items.data[0].current_period_end = Date.parse("2028-03-01T09:55:00Z") / 1000;
    f.subscription.created = paid - 1;
    const event = { object: "event", livemode: false, id: "evt_done", created: paid + 60, type: "checkout.session.completed",
      data: { object: { object: "checkout.session", id: "cs_test_sub", livemode: false } } };
    const body = JSON.stringify(event); const t = Date.now() / 1000;
    const request = () => new Request("https://keepwise.test/api/billing/webhook", { method: "POST", body, headers: {
      "Stripe-Signature": `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}` } });
    expect((await POST(request())).status).toBe(204);
    expect(f.rpc.mock.calls[0][1]).toMatchObject({ access_starts: new Date(paid * 1000).toISOString(),
      period_end: new Date((paid + 365 * 86400) * 1000).toISOString() });
    const end = Date.parse("2028-02-29T09:55:00Z") / 1000;
    expect(f.posts).toHaveLength(1);
    expect(f.posts[0].path).toBe("/v1/subscriptions/sub_new");
    expect(Object.fromEntries(f.posts[0].body)).toEqual({ trial_end: String(end), proration_behavior: "none" });
    expect(f.posts[0].key).toBe(`kws-first-renewal-sub_new-${end}`);
    expect(f.subscription.items.data[0].current_period_end).toBe(end);
    expect(f.rpc.mock.calls[0][1].running_status).toBe("trialing");
    f.subscription.latest_invoice = "in_zero";
    expect((await POST(request())).status).toBe(204);
    expect(f.posts).toHaveLength(1);
    expect(f.rpc.mock.calls[1][1]).toEqual(expect.objectContaining({ period_end: "2028-02-29T09:55:00.000Z" }));
    expect(f.rpc.mock.calls[1][1].running_status).toBe("trialing");
  });
  it("holds the binding if Stripe does not confirm the corrected first renewal", async () => {
    const f = fixture(); paidSession(f);
    f.subscription.items.data[0].current_period_end += 86400;
    const original = f.fetcher;
    vi.stubGlobal("fetch", (input: string, init: RequestInit) =>
      init.method === "POST" ? Response.json(f.subscription) : original(input, init));
    expect((await POST(completed())).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled();
  });
  it("a retry re-binds idempotently without changing the subscription", async () => {
    const f = fixture(); paidSession(f);
    expect((await POST(completed())).status).toBe(204);
    f.posts.length = 0;
    f.subscription.latest_invoice = "in_later"; // A retry still verifies the checkout’s own first invoice.
    expect((await POST(completed())).status).toBe(204);
    expect(f.posts).toHaveLength(0);
    expect(f.rpc.mock.calls[1][1]).toMatchObject({ access_starts: PAID_ISO, period_end: RENEWAL_ISO });
  });
  it("replays the original checkout after a paid Plus upgrade without moving the Plus term", async () => {
    const f = fixture(); paidSession(f);
    expect((await POST(completed())).status).toBe(204);
    const [originalBind] = f.rpc.mock.calls;
    Object.assign(f.row, { payment_id: f.payment.id });
    Object.assign(f.binding, { plan: "plus-year", family_invoice: f.invoice.id, upgrade_invoice: "in_plus", upgrade_price: "price_plus" });
    f.subscription.latest_invoice = "in_plus";
    f.subscription.items.data[0].price = recurringPrice("price_plus", 19900, "year");
    f.subscription.items.data[0].current_period_end += 120;
    const upgraded = structuredClone(f.subscription);

    expect((await POST(completed())).status).toBe(204);
    expect(f.rpc.mock.calls).toEqual([originalBind, originalBind]);
    expect(f.posts).toHaveLength(0);
    expect(f.subscription).toEqual(upgraded);

    f.binding.checkout_plan = "family-month";
    expect((await POST(completed())).status).toBe(503);
    f.binding.checkout_plan = "family-year";
    Object.assign(f.row, { payment_id: "pi_other" });
    expect((await POST(completed())).status).toBe(503);
    Object.assign(f.row, { payment_id: f.payment.id });
    f.invoice.amount_paid--;
    expect((await POST(completed())).status).toBe(503);
    expect(f.rpc).toHaveBeenCalledTimes(2);
    expect(f.posts).toHaveLength(0);
  });
  it.each([
    ["a first invoice for another amount", (f: ReturnType<typeof fixture>) => { f.invoice.amount_paid = 7900; }],
    ["a subscription with no valid order timestamp", (f: ReturnType<typeof fixture>) => { f.subscription.created = 0; }],
    ["a subscription on another price", (f: ReturnType<typeof fixture>) => { f.subscription.items.data[0].price.id = "price_other"; }],
    ["a trial without a matching first renewal", (f: ReturnType<typeof fixture>) => { f.subscription.status = "trialing"; }],
    ["a later billing cycle", (f: ReturnType<typeof fixture>) => {
      f.subscription.latest_invoice = "in_later";
      f.subscription.items.data[0].current_period_end += 365 * 86400;
    }],
    ["a subscription that is not active", (f: ReturnType<typeof fixture>) => { f.subscription.status = "incomplete"; }],
  ])("holds %s without binding or moving anything", async (_label, change) => {
    const f = fixture(); paidSession(f); change(f);
    expect((await POST(completed())).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled(); expect(f.posts).toHaveLength(0);
  });
  it("an expired subscription checkout records nothing", async () => {
    const f = fixture(); f.session.status = "expired";
    expect((await POST(completed("checkout.session.expired"))).status).toBe(204);
    expect(f.rpc).not.toHaveBeenCalled(); expect(f.posts).toHaveLength(0);
  });
});

it.each(["interval", "invoice", "period", "anchor", "start"])("holds a paid monthly checkout with mismatched %s before binding", async mismatch => {
  const f = planFixture("family-month", 1100, "month");
  paidSession(f);
  const item = f.subscription.items.data[0];
  if (mismatch === "interval") item.price.recurring.interval = "year";
  if (mismatch === "start") item.current_period_start += 86400;
  if (mismatch === "period") item.current_period_end += 86400;
  if (mismatch === "invoice") f.invoice.lines.data[0].pricing.price_details.price = "price_other";
  if (mismatch === "anchor") f.subscription.billing_cycle_anchor += 86400;
  expect((await POST(completed())).status).toBe(503);
  expect(f.rpc).not.toHaveBeenCalled();
  expect(f.posts).toHaveLength(0);
});
