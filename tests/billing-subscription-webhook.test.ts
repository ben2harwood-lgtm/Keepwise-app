/** KW-S2: Stripe subscription events through the real webhook route, with mocked Stripe and database only. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { recurringPrice, subscriptionLine } from "./helpers/subscription-line";
import { createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { POST } from "../app/api/billing/webhook/route";
import { CHECKOUT_CALLS, recheckCheckout, recordPaidInvoice, stripeConfig } from "../lib/billing/fulfilment";
import { recoverCancellations } from "../lib/notices/cancellation-recovery";
import { RUN_REQUESTS } from "../lib/notices/request-budget";
import { completeSubscriptionCheckout, refundPaymentsAfterRefund, settleEndNow, settleOwedRefunds, subscriptionProjection } from "../lib/billing/subscription-events";
vi.mock("../lib/db", () => ({ getDb: vi.fn() }));
import { getDb } from "../lib/db";

const now = Date.parse("2026-12-10T12:00:00.000Z");
const seconds = now / 1000;
const secret = "whsec_" + "f".repeat(40);
const accessStarts = new Date(now - 120_000).toISOString();
const iso = (s: number) => new Date(s * 1000).toISOString();

function fixture(opts: { renewal?: boolean; plan?: string; amount?: number; bound?: boolean; paidAt?: string } = {}) {
  const renewal = opts.renewal ?? false;
  const amount = opts.amount ?? 9900;
  const lineEnd = seconds + (opts.plan === "family-month" ? 31 : 365) * 86400;
  const anchor = opts.paidAt ? Date.parse(opts.paidAt) / 1000 : renewal ? seconds - 30 * 86400 : seconds;
  const price = recurringPrice("price_fixture", amount, opts.plan === "family-month" ? "month" : "year");
  const invoice = { object: "invoice", id: "in_fixture", livemode: false, status: "paid", currency: "gbp",
    billing_reason: renewal ? "subscription_cycle" : "subscription_create",
    amount_due: amount, amount_paid: amount, amount_remaining: 0,
    parent: { type: "subscription_details", subscription_details: { subscription: "sub_fixture" } },
    payments: { object: "list", has_more: false, data: [{ object: "invoice_payment", id: "inpay_fixture", invoice: "in_fixture",
      get status_transitions() { return { paid_at: charge.balance_transaction.created, canceled_at: null }; },
      amount_paid: amount, currency: "gbp", status: "paid", payment: { type: "payment_intent", payment_intent: "pi_sub" } }] },
    lines: { object: "list", has_more: false, data: [subscriptionLine(price.id, amount, seconds, lineEnd)] } };
  const payment = { object: "payment_intent", id: "pi_sub", livemode: false, amount, amount_received: amount, currency: "gbp",
    status: "succeeded", latest_charge: "ch_sub" };
  const charge = { object: "charge", id: "ch_sub", livemode: false, payment_intent: "pi_sub", amount, amount_captured: amount,
    amount_refunded: 0, refunded: false, currency: "gbp", captured: true, paid: true, status: "succeeded", created: seconds - 120,
    balance_transaction: { object: "balance_transaction", source: "ch_sub", type: "charge", amount, currency: "gbp", created: seconds - 120 } };
  const refund = { object: "refund", id: "re_sub", charge: "ch_sub", payment_intent: "pi_sub", amount, status: "succeeded",
    currency: "gbp", created: seconds - 30 };
  const refundParts = [refund];
  const subscription = { object: "subscription", id: "sub_fixture", created: anchor, billing_cycle_anchor: anchor, livemode: false, status: "active", currency: "gbp",
    cancel_at_period_end: false, ended_at: null as number | null,
    items: { object: "list", has_more: false, data: [{ current_period_start: renewal ? seconds : anchor, current_period_end: lineEnd, price, quantity: 1 }] } };
  const invoicePayments = { object: "list", has_more: false, data: [{ object: "invoice_payment", invoice: "in_fixture",
    payment: { type: "payment_intent", payment_intent: "pi_sub" } }] };
  const rpc = vi.fn(async (_name: string, _params: { e: Record<string, unknown>; digest: string }) => ({ error: null }));
  const bound = opts.bound ?? true;
  const binding = { plan: opts.plan ?? "family-year", access_starts: opts.paidAt ?? (renewal ? iso(anchor) : accessStarts),
    contract_made: iso(anchor), billing_intents: { price_id: "price_fixture" },
    provider_subscription: "sub_fixture", upgrade_request_id: null as number | null };
  const family = { invoice_id: "in_family", paid_at: "2026-12-01T11:00:00Z", period_end: "2027-01-01T11:00:00Z",
    cancel_info_at: "2026-12-01T11:01:00Z" as string | null, refunded: false, renewal: false };
  const recorded = new Set<string>(); const closed = new Map<string, number>(); // Closed: support returned this much of that payment another way.
  const from = vi.fn((table: string) => ({ select: vi.fn(() => ({ eq: vi.fn((_k: string, value: string) => ({
    maybeSingle: vi.fn(async () => ({ error: null, data: table === "billing_payments" && recorded.has(value) ? { invoice_id: value } :
      table === "kws_refund_holds" && closed.has(value) ? { closed_at: iso(seconds), amount_pence: closed.get(value), refund_id: "re_closed" } : null })),
    single: vi.fn(async () => bound
      ? { error: null, data: table === "kwn_payment_dates" ? family : { ...binding, provider_subscription: value } }
      : { error: { message: "no rows" }, data: null }),
  })) })) }));
  const request = { id: 42, requested_at: iso(seconds - 150), wording: "2026-12-11.2" };
  const db = { from, rpc(name: string, params: Parameters<typeof rpc>[1] & { intent: string; attempt: string; created: string }) {
    if (name !== "kws_upgrade_request") return rpc(name, params);
    const found = params.intent === "intent_family" && params.attempt === String(request.id) && request.id === binding.upgrade_request_id &&
      Math.floor(Date.parse(request.requested_at) / 1000) <= Date.parse(params.created) / 1000;
    return { data: found ? [request] : [], error: null };
  } } as unknown as SupabaseClient;
  const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const path = new URL(String(input)).pathname;
    if (path === `/v1/invoices/${invoice.id}`) return Response.json(invoice);
    if (path === "/v1/subscriptions/sub_fixture" && init?.method === "DELETE") {
      subscription.status = "canceled"; return Response.json(subscription);
    }
    if (path === "/v1/subscriptions/sub_fixture") return Response.json(subscription);
    if (path === `/v1/payment_intents/${payment.id}`) return Response.json(payment);
    if (path === `/v1/charges/${charge.id}`) return Response.json(charge);
    if (path === "/v1/invoice_payments") return Response.json(invoicePayments);
    if (path === "/v1/invoices") {
      const status = new URL(String(input)).searchParams.get("status");
      return Response.json({ object: "list", has_more: false, data: status && invoice.status !== status ? [] : [invoice] });
    }
    if (path === "/v1/refunds" && init?.method === "POST") throw new Error("unexpected refund");
    if (path === "/v1/refunds") {
      const { searchParams } = new URL(String(input));
      const expanded = searchParams.get("expand[]") === "data.balance_transaction";
      const found = refundParts.filter((r) => [r.charge, r.payment_intent].includes(searchParams.get("charge") ?? searchParams.get("payment_intent") ?? ""));
      return Response.json({ object: "list", has_more: false, data: expanded ? found :
        found.map((r) => ({ ...r, balance_transaction: "txn_refund" })) });
    }
    if (path === "/v1/refunds/re_sub") return Response.json(refund);
    throw new Error("unexpected fixture request");
  });
  vi.mocked(getDb).mockReturnValue(db); vi.stubGlobal("fetch", fetcher);
  return { recorded, closed, invoice, payment, charge, refund, refundParts, subscription, invoicePayments, rpc, from, fetcher, db, binding, family, request };
}
function notification(type: string, object: unknown, id = "evt_sub") {
  return { object: "event", livemode: false, id, created: seconds - 10, type, data: { object } };
}
function signed(event: unknown) {
  const body = JSON.stringify(event);
  const t = Date.now() / 1000;
  return new Request("https://keepwise.test/api/billing/webhook", { method: "POST", body, headers: {
    "Stripe-Signature": `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}` } });
}
const paidEvent = () => notification("invoice.paid", { object: "invoice", id: "in_fixture", livemode: false });
beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(now); vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("BILLING_MODE", "test"); vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_system");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture"); vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe("KW-S2 subscription webhooks", () => {
  it("records a Family first payment of £99 with a first year that runs 365 days from capture", async () => {
    const f = fixture();
    expect((await POST(signed(paidEvent()))).status).toBe(204);
    expect(f.rpc).toHaveBeenCalledTimes(1);
    expect(f.rpc).toHaveBeenCalledWith("kws_apply_event", { e: {
      version: 1, id: "evt_sub", kind: "invoice_paid", occurredAt: iso(seconds - 10), subscription: "sub_fixture",
      invoice: "in_fixture", paymentId: "pi_sub", amountPence: 9900, currency: "GBP", renewal: false,
      paidAt: iso(seconds - 120), periodEnd: iso(seconds - 120 + 365 * 86400),
    }, digest: expect.stringMatching(/^[a-f0-9]{64}$/) });
  });
  it("records a £99 renewal with the paid period taken from the invoice line", async () => {
    const f = fixture({ renewal: true });
    expect((await POST(signed(paidEvent()))).status).toBe(204);
    const e = f.rpc.mock.calls[0][1].e;
    expect(e).toMatchObject({ kind: "invoice_paid", renewal: true, amountPence: 9900, periodEnd: iso(seconds + 365 * 86400) });
  });
  it.each([
    ["family-month", 1100, "2027-01-10T12:00:00.000Z"],
    ["plus-year", 19900, "2027-12-10T11:58:00.000Z"],
  ] as const)("starts %s at capture and rejects a Family annual charge", async (plan, amount, periodEnd) => {
    const f = fixture({ plan, amount });
    expect((await POST(signed(paidEvent()))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e).toMatchObject({ paidAt: accessStarts, periodEnd, amountPence: amount, renewal: false });
    const wrong = fixture({ plan, amount: 9900 });
    expect((await POST(signed(paidEvent()))).status).toBe(503);
    expect(wrong.rpc).not.toHaveBeenCalled();
  });
  it.each([
    ["2027-08-30T23:30:00.000Z", "2027-09-30T23:30:00.000Z"],
    ["2027-03-15T10:00:00.000Z", "2027-04-15T10:00:00.000Z"],
    ["2027-10-15T10:00:00.000Z", "2027-11-15T10:00:00.000Z"],
  ])("binds and records Stripe's monthly period for a capture at %s", async (paidAt, periodEnd) => {
    const start = Date.parse(paidAt) / 1000;
    const end = Date.parse(periodEnd) / 1000;
    vi.setSystemTime((start + 60) * 1000);
    const f = fixture({ plan: "family-month", amount: 1100, paidAt });
    f.charge.created = f.charge.balance_transaction.created = start;
    f.invoice.lines.data[0].period = { start, end };
    f.subscription.items.data[0].current_period_end = end;
    const event = { ...paidEvent(), created: start + 30 };
    const config = stripeConfig()!;
    // Activation arrives one second before checkout, while there is no binding yet.
    const activation = { ...notification("customer.subscription.updated", f.subscription, "evt_active"), created: event.created - 1 };
    f.rpc.mockRejectedValueOnce(new Error("unbound subscription"));
    expect((await POST(signed(activation))).status).toBe(503);
    await completeSubscriptionCheckout({ created: event.created }, { subscription: f.subscription.id, invoice: f.invoice.id },
      { id: "intent_fixture", tier: "system", plan: "family-month", amountPence: 1100, currency: "GBP",
        priceId: "price_fixture", sessionId: "cs_test_fixture", createdAt: iso(start - 60) }, config, f.db, f.fetcher);
    expect((await POST(signed(activation))).status).toBe(204);
    expect(f.rpc).toHaveBeenLastCalledWith("kws_apply_event", expect.objectContaining({
      e: expect.objectContaining({ id: "evt_active", status: "active", occurredAt: iso(activation.created) }),
    }));
    expect(f.rpc).toHaveBeenCalledWith("kws_bind_subscription", expect.objectContaining({
      running_status: "active", observed_at: iso(event.created),
    }));
    const payment = await subscriptionProjection(event, config, f.db, f.fetcher);
    expect.soft(f.rpc).toHaveBeenCalledWith("kws_bind_subscription", expect.objectContaining({ access_starts: paidAt, period_end: periodEnd }));
    expect(payment).toMatchObject({ kind: "invoice_paid", renewal: false, paidAt, periodEnd });
    expect(f.fetcher.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);
  });
  it("charges £199 for a Family Plus renewal", async () => {
    const f = fixture({ plan: "plus-year", amount: 19900, renewal: true });
    expect((await POST(signed(paidEvent()))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e).toMatchObject({ renewal: true, amountPence: 19900 });
  });
  it.each([
    ["no subscription line", (f: ReturnType<typeof fixture>) => { f.invoice.lines.data = []; }],
    ["two subscription lines", (f: ReturnType<typeof fixture>) => { f.invoice.lines.data.push(f.invoice.lines.data[0]); }],
    ["a period ending at capture", (f: ReturnType<typeof fixture>) => { f.invoice.lines.data[0].period.end = f.charge.balance_transaction.created; }],
  ] as const)("holds a first monthly invoice with %s", async (_label, change) => {
    const f = fixture({ plan: "family-month", amount: 1100 }); change(f);
    expect((await POST(signed(paidEvent()))).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled();
  });
  it("a Family monthly plan must charge £11", async () => {
    const f = fixture({ plan: "family-month", amount: 1100, renewal: true });
    expect((await POST(signed(paidEvent()))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e).toMatchObject({ amountPence: 1100, periodEnd: iso(seconds + 31 * 86400) });
  });
  it("acknowledges a £0 trial invoice without recording anything", async () => {
    const f = fixture(); Object.assign(f.invoice, { amount_due: 0, amount_paid: 0, billing_reason: "subscription_update" });
    expect((await POST(signed(paidEvent()))).status).toBe(204);
    expect(f.rpc).not.toHaveBeenCalled();
  });
  it.each([
    ["a discounted first invoice", (f: ReturnType<typeof fixture>) => Object.assign(f.invoice, { amount_due: 7900, amount_paid: 7900 })],
    ["an invoice that is not paid", (f: ReturnType<typeof fixture>) => { f.invoice.status = "open"; }],
    ["an invoice for a reason we do not sell", (f: ReturnType<typeof fixture>) => { f.invoice.billing_reason = "manual"; }],
    ["an invoice with no subscription parent", (f: ReturnType<typeof fixture>) => { (f.invoice as Record<string, unknown>).parent = { type: "quote_details" }; }],
    ["a payment that did not succeed", (f: ReturnType<typeof fixture>) => { f.payment.status = "processing"; }],
    ["a charge for another payment", (f: ReturnType<typeof fixture>) => { f.charge.payment_intent = "pi_other"; }],
    ["a payment in the wrong mode", (f: ReturnType<typeof fixture>) => { f.payment.livemode = true; }],
    ["two paid payments on one invoice", (f: ReturnType<typeof fixture>) => { f.invoice.payments.data.push({ ...f.invoice.payments.data[0], id: "inpay_two" }); }],
  ])("holds %s", async (_label, change) => {
    const f = fixture(); change(f);
    expect((await POST(signed(paidEvent()))).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled();
  });
  it("holds a payment for a subscription that is not bound to an account yet, so Stripe retries", async () => {
    const f = fixture({ bound: false });
    expect((await POST(signed(paidEvent()))).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled();
  });
  it("takes subscription state from Stripe, not from the notification", async () => {
    const f = fixture(); f.subscription.cancel_at_period_end = true;
    const event = notification("customer.subscription.updated", { object: "subscription", id: "sub_fixture", livemode: false, status: "canceled" });
    expect((await POST(signed(event))).status).toBe(204);
    expect(f.rpc).toHaveBeenCalledWith("kws_apply_event", { e: {
      version: 1, id: "evt_sub", kind: "subscription_state", occurredAt: iso(seconds - 10), subscription: "sub_fixture",
      status: "active", periodEnd: iso(seconds + 365 * 86400), cancelAtPeriodEnd: true, endedAt: null,
    }, digest: expect.stringMatching(/^[a-f0-9]{64}$/) });
  });
  it("records an ended subscription and a failed renewal as subscription state", async () => {
    const f = fixture(); Object.assign(f.subscription, { status: "canceled", ended_at: seconds - 60 });
    expect((await POST(signed(notification("customer.subscription.deleted", { object: "subscription", id: "sub_fixture", livemode: false })))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e).toMatchObject({ status: "canceled", endedAt: iso(seconds - 60) });
    f.subscription.status = "past_due"; f.subscription.ended_at = null;
    expect((await POST(signed(notification("invoice.payment_failed", { object: "invoice", id: "in_fixture", livemode: false }, "evt_failed")))).status).toBe(204);
    expect(f.rpc.mock.calls[1][1].e).toMatchObject({ id: "evt_failed", kind: "subscription_state", status: "past_due" });
  });
  const ended = () => notification("customer.subscription.deleted", { object: "subscription", id: "sub_fixture", livemode: false }, "evt_ended");
  const voids = (f: ReturnType<typeof fixture>) => f.fetcher.mock.calls.filter(([url]) => String(url).endsWith("/void")).map(([url]) => new URL(String(url)).pathname);
  function endedUnpaid() {
    const f = fixture(); Object.assign(f.subscription, { status: "canceled", ended_at: seconds - 60 }); f.invoice.status = "open";
    const real = f.fetcher.getMockImplementation()!;
    return { ...f, real };
  }
  it("clears the unpaid bill when a subscription ends, so Stripe's page can no longer take the money", async () => {
    const f = endedUnpaid();
    f.fetcher.mockImplementation(async (input, init) => {
      if (String(input).endsWith("/v1/invoices/in_fixture/void")) { f.invoice.status = "void"; return Response.json(f.invoice); }
      return f.real(input, init);
    });
    expect((await POST(signed(ended()))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e).toMatchObject({ status: "canceled" });
    expect(voids(f)).toEqual(["/v1/invoices/in_fixture/void"]);
    expect((await POST(signed(ended()))).status).toBe(204); // Delivered again: nothing left to clear.
    expect(voids(f)).toHaveLength(1);
  });
  it.each(["customer.subscription.deleted", "customer.subscription.updated", "invoice.payment_failed"])("clears the bill before %s records the ending, so nobody can buy again beside it", async type => {
    const f = endedUnpaid();
    const event = () => type.startsWith("invoice") ? notification(type, { object: "invoice", id: "in_fixture", livemode: false }, "evt_ended")
      : notification(type, { object: "subscription", id: "sub_fixture", livemode: false }, "evt_ended");
    f.fetcher.mockImplementation(async (input, init) => String(input).endsWith("/void") ? new Response("{}", { status: 500 }) : f.real(input, init));
    expect((await POST(signed(event()))).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled();
    f.fetcher.mockImplementation(async (input, init) => {
      if (String(input).endsWith("/void")) { f.invoice.status = "void"; return Response.json(f.invoice); }
      return f.real(input, init);
    });
    expect((await POST(signed(event()))).status).toBe(204);
    expect(f.invoice.status).toBe("void");
    expect(f.rpc.mock.calls[0][1].e).toMatchObject({ status: "canceled" });
  });
  it("clears a bill Stripe has marked uncollectible too, because it can still be paid", async () => {
    const f = endedUnpaid(); f.invoice.status = "uncollectible";
    f.fetcher.mockImplementation(async (input, init) => {
      if (String(input).endsWith("/void")) { f.invoice.status = "void"; return Response.json(f.invoice); }
      return f.real(input, init);
    });
    expect((await POST(signed(ended()))).status).toBe(204);
    expect(f.invoice.status).toBe("void");
  });
  it("accepts a bill that End now cleared a moment earlier", async () => {
    const f = endedUnpaid();
    f.fetcher.mockImplementation(async (input, init) => {
      if (String(input).endsWith("/void")) { f.invoice.status = "void"; return Response.json({ error: { code: "invoice_not_open" } }, { status: 400 }); }
      return f.real(input, init);
    });
    expect((await POST(signed(ended()))).status).toBe(204);
  });
  it("asks Stripe to send the notice again while the bill can't be cleared", async () => {
    const f = endedUnpaid();
    f.fetcher.mockImplementation(async (input, init) => String(input).endsWith("/void") ? new Response("{}", { status: 500 }) : f.real(input, init));
    expect((await POST(signed(ended()))).status).toBe(503);
  });
  it("leaves an unpaid bill open while the subscription is still running", async () => {
    const f = fixture(); f.subscription.status = "past_due"; f.invoice.status = "open";
    expect((await POST(signed(notification("customer.subscription.updated", { object: "subscription", id: "sub_fixture", livemode: false })))).status).toBe(204);
    expect(voids(f)).toEqual([]);
  });
  it("refuses a notification from the other mode without calling Stripe", async () => {
    const f = fixture();
    expect((await POST(signed(notification("invoice.paid", { object: "invoice", id: "in_fixture", livemode: true })))).status).toBe(503);
    expect(f.fetcher).not.toHaveBeenCalled(); expect(f.rpc).not.toHaveBeenCalled();
  });
  it("a retry after the payment was refunded keeps the same digest", async () => {
    const f = fixture();
    await POST(signed(paidEvent()));
    Object.assign(f.charge, { refunded: true, amount_refunded: 9900 });
    await POST(signed(paidEvent()));
    expect(f.rpc.mock.calls[0][1].digest).toBe(f.rpc.mock.calls[1][1].digest);
  });
  it("routes a full refund of a subscription payment to its invoice (invoice-bound refund adapter)", async () => {
    const f = fixture(); Object.assign(f.charge, { refunded: true, amount_refunded: 9900 });
    for (const [type, object] of [["charge.refunded", { object: "charge", id: "ch_sub", livemode: false }],
      ["refund.created", { object: "refund", id: "re_sub" }]] as const) {
      f.rpc.mockClear();
      expect((await POST(signed(notification(type, object)))).status).toBe(204);
      expect(f.rpc).toHaveBeenCalledWith("kws_apply_event", { e: {
        version: 1, id: "evt_sub", kind: "invoice_refunded", occurredAt: iso(seconds - 30), subscription: "sub_fixture",
        invoice: "in_fixture", paymentId: "pi_sub",
      }, digest: expect.stringMatching(/^[a-f0-9]{64}$/) });
    }
  });
  it("a refund made outside the account (Stripe dashboard, rehearsal) also ends the subscription, after it is recorded (Astra round 5)", async () => {
    const f = fixture(); Object.assign(f.charge, { refunded: true, amount_refunded: 9900 });
    expect((await POST(signed(notification("charge.refunded", { object: "charge", id: "ch_sub", livemode: false })))).status).toBe(204);
    const ends = f.fetcher.mock.calls.filter(([, init]) => init?.method === "DELETE");
    expect(ends).toHaveLength(1);
    expect(String(ends[0][0])).toContain("/v1/subscriptions/sub_fixture?cancellation_details%5Bcomment%5D=kws-refund%3Api_sub");
    expect(f.rpc.mock.invocationCallOrder[0]).toBeLessThan(f.fetcher.mock.invocationCallOrder[f.fetcher.mock.calls.indexOf(ends[0])]);
    // Repeated (Stripe retries, or the account already ended it): an ended subscription is left alone.
    expect((await POST(signed(notification("charge.refunded", { object: "charge", id: "ch_sub", livemode: false })))).status).toBe(204);
    expect(f.fetcher.mock.calls.filter(([, init]) => init?.method === "DELETE")).toHaveLength(1);
  });
  it("if ending the subscription fails, the webhook answers 503 so Stripe retries", async () => {
    const f = fixture(); Object.assign(f.charge, { refunded: true, amount_refunded: 9900 });
    const real = f.fetcher.getMockImplementation()!;
    f.fetcher.mockImplementation(async (input, init) => init?.method === "DELETE" ? new Response("{}", { status: 500 }) : real(input, init));
    expect((await POST(signed(notification("charge.refunded", { object: "charge", id: "ch_sub", livemode: false })))).status).toBe(503);
  });
  it("holds a partial or pending refund of a subscription payment", async () => {
    const f = fixture(); Object.assign(f.charge, { refunded: false, amount_refunded: 2000 });
    expect((await POST(signed(notification("charge.refunded", { object: "charge", id: "ch_sub", livemode: false })))).status).toBe(503);
    Object.assign(f.charge, { refunded: true, amount_refunded: 9900 }); f.refund.status = "pending";
    expect((await POST(signed(notification("refund.updated", { object: "refund", id: "re_sub" })))).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled();
  });
});

describe("a renewal collected across a refund made outside the account is refunded too, whichever webhook comes first (Astra, PR 78 round 6)", () => {
  /** The fixture's first payment (pi_sub, £99) plus a £99 renewal (pi_renew). */
  function withRenewal(opts: { firstRefunded: boolean; renewalRefunded?: number; renewalAt?: number }) {
    const f = fixture();
    if (opts.firstRefunded) Object.assign(f.charge, { refunded: true, amount_refunded: 9900 });
    const renewalInvoice = { ...f.invoice, id: "in_renew", billing_reason: "subscription_cycle", amount_due: 9900, amount_paid: 9900,
      payments: { object: "list", has_more: false, data: [{ object: "invoice_payment", id: "inpay_renew", invoice: "in_renew",
        get status_transitions() { return { paid_at: (renewalCharge.balance_transaction ?? renewalCharge).created, canceled_at: null }; },
        amount_paid: 9900, currency: "gbp", status: "paid", payment: { type: "payment_intent", payment_intent: "pi_renew" } }] } };
    const renewalPayment = { ...f.payment, id: "pi_renew", amount: 9900, amount_received: 9900, latest_charge: "ch_renew" };
    const created = opts.renewalAt ?? seconds + 60;
    const renewalCharge = { ...f.charge, id: "ch_renew", payment_intent: "pi_renew", amount: 9900, amount_captured: 9900,
      amount_refunded: opts.renewalRefunded ?? 0, refunded: false, created,
      balance_transaction: { ...f.charge.balance_transaction, source: "ch_renew", amount: 9900, created } };
    const refunds: URLSearchParams[] = []; const keys: string[] = [];
    const real = f.fetcher.getMockImplementation()!;
    f.fetcher.mockImplementation(async (input, init) => {
      const { pathname: path, searchParams } = new URL(String(input));
      if (path === "/v1/invoices") return Response.json({ object: "list", has_more: false, data: searchParams.get("status") === "paid" ? [f.invoice, renewalInvoice] : [] });
      if (path === "/v1/invoices/in_renew") return Response.json(renewalInvoice);
      if (path === "/v1/payment_intents/pi_renew") return Response.json(renewalPayment);
      if (path === "/v1/charges/ch_renew") return Response.json(searchParams.get("expand[]") === "balance_transaction"
        ? renewalCharge : { ...renewalCharge, balance_transaction: "txn_renew" });
      if (path === "/v1/refunds" && init?.method === "POST") {
        const body = new URLSearchParams(String(init.body)); refunds.push(body);
        keys.push(String((init.headers as Record<string, string>)["Idempotency-Key"]));
        return Response.json({ object: "refund", id: "re_renew", payment_intent: body.get("payment_intent"), amount: Number(body.get("amount")),
          currency: "gbp", status: "succeeded" });
      }
      return real(input, init);
    });
    return { ...f, renewal: renewalInvoice, renewalCharge, refunds, keys };
  }
  const refundEvent = () => notification("charge.refunded", { object: "charge", id: "ch_sub", livemode: false });
  const renewalPaid = () => notification("invoice.paid", { object: "invoice", id: "in_renew", livemode: false }, "evt_renew");

  it("refund webhook first: the subscription ends, then the renewal taken meanwhile is refunded in full with the account's own key", async () => {
    const f = withRenewal({ firstRefunded: true });
    expect((await POST(signed(refundEvent()))).status).toBe(204);
    expect(f.fetcher.mock.calls.filter(([, init]) => init?.method === "DELETE")).toHaveLength(1);
    expect(f.refunds.map((b) => [b.get("payment_intent"), b.get("amount"), b.get("reason")])).toEqual([["pi_renew", "9900", "requested_by_customer"]]);
    expect(f.keys).toEqual(["kws-refund-pi_renew"]);
  });
  it("renewal webhook after the refund's: recorded, then the subscription ends and the renewal is refunded", async () => {
    const f = withRenewal({ firstRefunded: true });
    expect((await POST(signed(renewalPaid()))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e).toMatchObject({ kind: "invoice_paid", invoice: "in_renew", paymentId: "pi_renew", renewal: true });
    expect(f.fetcher.mock.calls.filter(([, init]) => init?.method === "DELETE")).toHaveLength(1);
    expect(f.refunds.map((b) => b.get("payment_intent"))).toEqual(["pi_renew"]);
  });
  const webhookOrders = [
    ["refund", refundEvent, renewalPaid],
    ["renewal", renewalPaid, refundEvent],
  ] as const;
  it.each(webhookOrders)("%s webhook first: a renewal created before the refund but captured after it is refunded", async (_label, first, second) => {
    const f = withRenewal({ firstRefunded: true, renewalAt: seconds - 31 });
    f.renewalCharge.balance_transaction.created = f.refund.created + 1;
    expect((await POST(signed(first()))).status).toBe(204);
    expect(f.refunds.map((b) => [b.get("payment_intent"), b.get("amount")])).toEqual([["pi_renew", "9900"]]);
    expect((await POST(signed(second()))).status).toBe(204);
    expect(new Set(f.keys)).toEqual(new Set(["kws-refund-pi_renew"]));
  });
  it.each([{ status: "failed" }, { captured: false }, { balance_transaction: "txn_renew" }])(
    "holds a renewal without verified capture evidence (%j)", async (change) => {
      const f = withRenewal({ firstRefunded: true });
      Object.assign(f.renewalCharge, change);
      await expect(refundPaymentsAfterRefund("sub_fixture", stripeConfig()!, f.db as unknown as SupabaseClient, f.fetcher)).rejects.toThrow("stripe_capture_time");
      expect(f.refunds).toHaveLength(0);
    });
  it.each(webhookOrders)("%s webhook first: a renewal paid before the refund is left alone", async (_label, first, second) => {
    const f = withRenewal({ firstRefunded: true, renewalAt: seconds - 31 });
    expect((await POST(signed(first()))).status).toBe(204);
    expect((await POST(signed(second()))).status).toBe(204);
    expect(f.refunds).toHaveLength(0);
    expect(f.subscription.status).toBe("canceled");
  });
  it("refunds a renewal collected in the same second as the full refund", async () => {
    const f = withRenewal({ firstRefunded: true, renewalAt: seconds - 30 });
    expect((await POST(signed(renewalPaid()))).status).toBe(204);
    expect(f.keys).toEqual(["kws-refund-pi_renew"]);
  });
  it("leaves a renewal between the two parts of a full refund alone", async () => {
    const f = withRenewal({ firstRefunded: true, renewalAt: seconds - 45 });
    f.refund.amount = 6900;
    f.refundParts.push({ ...f.refund, id: "re_earlier", amount: 3000, created: seconds - 60 });
    expect((await POST(signed(refundEvent()))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e.occurredAt).toBe(iso(seconds - 30));
    expect(f.refunds).toHaveLength(0);
  });
  it("an ordinary renewal with nothing refunded is left alone", async () => {
    const f = withRenewal({ firstRefunded: false });
    expect((await POST(signed(renewalPaid()))).status).toBe(204);
    expect(f.refunds).toHaveLength(0);
    expect(f.fetcher.mock.calls.filter(([, init]) => init?.method === "DELETE")).toHaveLength(0);
  });
  it.each([["after", 61, ["kws-refund-pi_renew"]], ["in the same second as", 60, ["kws-refund-pi_renew"]], ["long after the bill's own period and", 400 * 86400, ["kws-refund-pi_renew"]], ["just before", 59, []]] as const)(
    "a renewal paid %s the membership's end: given back only if it bought nothing", async (_label, paid, keys) => {
      const f = withRenewal({ firstRefunded: false, renewalAt: seconds + paid });
      Object.assign(f.subscription, { status: "canceled", ended_at: seconds + 60 });
      vi.setSystemTime(Math.max(+now, (seconds + paid) * 1000));
      expect((await POST(signed(renewalPaid()))).status).toBe(204);
      expect(f.keys).toEqual(keys);
      // Never recorded as paid, so no "your membership renewed" email. What is owed is noted before Stripe is asked.
      expect(f.rpc.mock.calls.map(([name]) => name)).toEqual(keys.length ? ["kws_owe_refund", "kws_release_refund"] : ["kws_apply_event"]);
    });
  it("accepts Stripe's report that a late renewal was given back, and still records the refund of any payment we hold", async () => {
    const f = withRenewal({ firstRefunded: false, renewalAt: seconds + 60 });
    Object.assign(f.subscription, { status: "canceled", ended_at: seconds + 60 });
    Object.assign(f.renewalCharge, { refunded: true, amount_refunded: 9900 });
    Object.assign(f.refund, { charge: "ch_renew", payment_intent: "pi_renew", created: seconds + 90 });
    f.invoicePayments.data = [{ object: "invoice_payment", invoice: "in_renew", payment: { type: "payment_intent", payment_intent: "pi_renew" } }];
    const given = () => notification("charge.refunded", { object: "charge", id: "ch_renew", livemode: false }, "evt_given");
    expect((await POST(signed(given()))).status).toBe(204);
    expect(f.rpc.mock.calls).toEqual([["kws_release_refund", { payment: "pi_renew" }]]);
    f.recorded.add("in_renew");
    expect((await POST(signed(given()))).status).toBe(204);
    expect(f.rpc.mock.calls[1][1].e).toMatchObject({ kind: "invoice_refunded", invoice: "in_renew" });
  });
  it("a later payment already partly refunded is held (503) rather than guessed at", async () => {
    const f = withRenewal({ firstRefunded: true, renewalRefunded: 2000 });
    expect((await POST(signed(refundEvent()))).status).toBe(503);
    expect(f.refunds).toHaveLength(0);
  });
  it("holds a later charge marked refunded even if its refunded amount reads zero", async () => {
    const f = withRenewal({ firstRefunded: true });
    f.renewalCharge.refunded = true;
    expect((await POST(signed(refundEvent()))).status).toBe(503);
    expect(f.refunds).toHaveLength(0);
  });
  it("gives back a renewal taken after an accepted end-now, though its request stopped before asking for the refund", async () => {
    const f = withRenewal({ firstRefunded: false, renewalAt: seconds + 60 });
    Object.assign(f.subscription, { status: "canceled", ended_at: seconds + 120, cancellation_details: { comment: `kws-end-now:${seconds + 30}` } });
    f.recorded.add("in_renew"); vi.setSystemTime(now + 200_000);
    expect((await POST(signed(notification("customer.subscription.deleted", { object: "subscription", id: "sub_fixture", livemode: false }, "evt_gone")))).status).toBe(204);
    expect(f.keys).toEqual(["kws-refund-pi_renew"]);
    expect(f.rpc.mock.calls.map(([name]) => name)).toEqual(["kws_apply_event", "kws_owe_refund", "kws_release_refund"]);
  });
  it("an ordinary ending gives back nothing taken before it", async () => {
    const f = withRenewal({ firstRefunded: false, renewalAt: seconds + 60 });
    Object.assign(f.subscription, { status: "canceled", ended_at: seconds + 120, cancellation_details: { comment: null } });
    vi.setSystemTime(now + 200_000);
    expect((await POST(signed(notification("customer.subscription.deleted", { object: "subscription", id: "sub_fixture", livemode: false }, "evt_gone")))).status).toBe(204);
    expect(f.keys).toEqual([]);
  });
  it("dates a payment from the invoice's own record, not from Stripe's later balance entry", async () => {
    const f = withRenewal({ firstRefunded: false, renewalAt: seconds + 60 });
    Object.defineProperty(f.renewal.payments.data[0], "status_transitions", { value: { paid_at: seconds + 60 }, enumerable: true });
    f.renewalCharge.balance_transaction.created = seconds + 3600;
    Object.assign(f.subscription, { status: "canceled", ended_at: seconds + 90 });
    vi.setSystemTime(now + 7_200_000);
    expect((await POST(signed(renewalPaid()))).status).toBe(204);
    expect(f.keys).toEqual([]); // Paid before the end.
    expect(f.rpc.mock.calls[0][1].e).toMatchObject({ kind: "invoice_paid", paidAt: iso(seconds + 60) });
    Object.defineProperty(f.renewal.payments.data[0], "status_transitions", { value: { paid_at: null }, enumerable: true });
    expect((await POST(signed(renewalPaid()))).status).toBe(503);
  });
  it("one payment that needs a person doesn't keep back the refund of another", async () => {
    const f = withRenewal({ firstRefunded: false, renewalAt: seconds + 60 });
    f.charge.created = f.charge.balance_transaction.created = seconds + 50; f.charge.amount_refunded = 2000;
    Object.assign(f.subscription, { status: "canceled", ended_at: seconds + 40 }); vi.setSystemTime(now + 200_000);
    expect((await POST(signed(renewalPaid()))).status).toBe(503);
    expect(f.keys).toEqual(["kws-refund-pi_renew"]);
    expect(f.rpc).toHaveBeenCalledWith("kws_hold_refund", expect.objectContaining({ payment: "pi_sub", refund: null, gave_up: true }));
    expect(f.rpc).toHaveBeenCalledWith("kws_release_refund", { payment: "pi_renew" });
    expect(f.rpc).not.toHaveBeenCalledWith("kws_release_refund", { payment: "pi_sub" });
  });
  it("records a first payment Stripe already refunded together with its refund, then ends the subscription", async () => {
    const f = fixture(); Object.assign(f.charge, { refunded: true, amount_refunded: 9900 });
    expect((await POST(signed(paidEvent()))).status).toBe(204);
    expect(f.rpc.mock.calls[0]).toEqual(["kws_apply_refunded_payment", { digest: expect.any(String),
      paid: expect.objectContaining({ id: "evt_sub", kind: "invoice_paid", invoice: "in_fixture" }),
      refund: expect.objectContaining({ id: "evt_sub_refunded", kind: "invoice_refunded", invoice: "in_fixture", occurredAt: iso(seconds - 30) }) }]);
    expect(f.rpc).toHaveBeenCalledTimes(1);
    expect(f.subscription.status).toBe("canceled");
  });
  it("keeps a renewal paid after its own month for support, and records no paid period", async () => {
    const f = withRenewal({ firstRefunded: false, renewalAt: seconds + 400 * 86400 }); vi.setSystemTime((seconds + 400 * 86400 + 60) * 1000);
    expect((await POST(signed(renewalPaid()))).status).toBe(204);
    expect(f.rpc.mock.calls).toEqual([["kws_hold_refund", { payment: "pi_renew", refund: null, amount: 9900, gave_up: true, whole: 9900 }]]);
    expect(f.keys).toEqual([]);
    // Support returned it in Stripe.
    Object.assign(f.renewalCharge, { refunded: true, amount_refunded: 9900 });
    Object.assign(f.refund, { charge: "ch_renew", payment_intent: "pi_renew", created: seconds + 400 * 86400 + 30 });
    f.invoicePayments.data = [{ object: "invoice_payment", invoice: "in_renew", payment: { type: "payment_intent", payment_intent: "pi_renew" } }];
    expect((await POST(signed(notification("charge.refunded", { object: "charge", id: "ch_renew", livemode: false }, "evt_given")))).status).toBe(204);
    expect(f.rpc).toHaveBeenLastCalledWith("kws_release_refund", { payment: "pi_renew" });
  });
  it("a refunded bill that was paid after its own period doesn't end a membership that has carried on (Astra roll-80 Q02 J01-1)", async () => {
    const late = seconds + 400 * 86400;
    const f = withRenewal({ firstRefunded: false, renewalAt: late }); vi.setSystemTime((late + 2 * 86400) * 1000);
    Object.assign(f.renewalCharge, { refunded: true, amount_refunded: 9900 });
    Object.assign(f.refund, { charge: "ch_renew", payment_intent: "pi_renew", created: late + 30 });
    f.charge.balance_transaction.created = late + 86400; // A later payment, for a period still running.
    const check = () => refundPaymentsAfterRefund("sub_fixture", stripeConfig()!, f.db as unknown as SupabaseClient, f.fetcher);
    expect(await check()).toBeNull();
    expect(f.keys).toEqual([]);
    // The same bill paid inside its own period did open the library, so its refund still ends the membership.
    f.renewalCharge.created = f.renewalCharge.balance_transaction.created = seconds + 60;
    f.charge.balance_transaction.created = seconds - 120;
    expect(await check()).toBe("pi_renew");
  });
  it("reads every page of a long payment history", async () => {
    const f = withRenewal({ firstRefunded: true }); const real = f.fetcher.getMockImplementation()!; const pages: (string | null)[] = [];
    f.fetcher.mockImplementation(async (input, init) => {
      const { pathname, searchParams } = new URL(String(input));
      if (pathname !== "/v1/invoices" || searchParams.get("status") !== "paid") return real(input, init);
      const after = searchParams.get("starting_after"); pages.push(after);
      return Response.json({ object: "list", has_more: !after, data: [after ? f.renewal : f.invoice] });
    });
    expect((await POST(signed(refundEvent()))).status).toBe(204);
    expect(pages).toEqual([null, "in_fixture"]);
    expect(f.keys).toEqual(["kws-refund-pi_renew"]);
    f.fetcher.mockImplementation(async (input, init) => new URL(String(input)).pathname === "/v1/invoices"
      ? Response.json({ object: "list", has_more: true, data: [f.invoice] }) : real(input, init));
    expect((await POST(signed(refundEvent()))).status).toBe(503); // The same page twice.
  });
  it("finishes an owed refund without another message from Stripe, and says what needs a person", async () => {
    const f = withRenewal({ firstRefunded: false }); const config = stripeConfig()!; const at = new Date(now);
    const rows = [{ payment_id: "pi_renew", amount_pence: 9900, owed: true, held_at: iso(seconds - 60) }, { payment_id: "pi_other", amount_pence: 500, owed: false, held_at: iso(seconds - 60) }];
    const db = { rpc: f.db.rpc, from: (table: string) => table === "kws_refund_holds" ? { select: (what: string) => what.includes("owed") ? { is: async () => ({ data: rows, error: null }) }
      : (f.db.from(table) as unknown as { select: () => unknown }).select() } : f.db.from(table) } as unknown as SupabaseClient;
    expect(await settleOwedRefunds(db, config, at, f.fetcher, true)).toBe(1); expect(f.keys).toEqual([]);
    expect(await settleOwedRefunds(db, config, at, f.fetcher)).toBe(1);
    expect(f.keys).toEqual(["kws-refund-pi_renew"]);
    expect(f.rpc.mock.calls).toEqual([["kws_release_refund", { payment: "pi_renew" }]]);
    expect(await settleOwedRefunds(db, null, at, f.fetcher)).toBe(2);
  });
  it("owed refunds that stay pending don't keep a newer one from being asked for (Astra roll-80 Q02 J01-3)", async () => {
    const f = withRenewal({ firstRefunded: false }); const config = stripeConfig()!;
    const rows = ["pi_a", "pi_b", "pi_c"].map((payment_id, i) => ({ payment_id, amount_pence: 500, owed: true, held_at: iso(seconds + i) }));
    const db = { rpc: f.db.rpc, from: () => ({ select: () => ({ is: async () => ({ data: rows, error: null }),
      eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }) } as unknown as SupabaseClient;
    const first: string[] = [];
    for (const hour of [0, 1, 2]) {
      let left = 1; const asked: string[] = [];
      await settleOwedRefunds(db, config, new Date(+now + hour * 3_600_000), (async (input: string | URL | Request, init?: RequestInit) => {
        asked.push(...`${input} ${init?.body ?? ""}`.match(/pi_[abc]/g) ?? []); throw new Error("busy");
      }) as typeof fetch, false, () => left-- > 0);
      first.push(asked[0]);
    }
    expect(first.sort()).toEqual(["pi_a", "pi_b", "pi_c"]);
  });
  /** Stripe's refunds of the renewal, answered as Stripe does: one key, one refund. `next` is how each new one starts. */
  function refundsAtStripe(f: ReturnType<typeof withRenewal>, next: string) {
    const made = new Map<string, Record<string, unknown>>();
    const stripe = { made, next };
    const real = f.fetcher.getMockImplementation()!;
    f.invoicePayments.data = [{ object: "invoice_payment", invoice: "in_renew", payment: { type: "payment_intent", payment_intent: "pi_renew" } }];
    f.fetcher.mockImplementation(async (input, init) => {
      const { pathname: path, searchParams } = new URL(String(input));
      const ours = [searchParams.get("payment_intent"), searchParams.get("charge")].some((v) => v === "pi_renew" || v === "ch_renew");
      if (path === "/v1/refunds" && init?.method === "POST") {
        const key = (init.headers as Record<string, string>)["Idempotency-Key"]; f.keys.push(key);
        if (!made.has(key)) made.set(key, { ...f.refund, id: `re_r${made.size}`, charge: "ch_renew", payment_intent: "pi_renew", status: stripe.next, created: seconds + 70 });
        return Response.json(made.get(key));
      }
      if (path === "/v1/invoice_payments" && searchParams.get("payment[payment_intent]") === "pi_renew" && f.invoicePayments.data.length) return Response.json({ object: "list", has_more: false,
        data: [{ object: "invoice_payment", invoice: "in_renew", payment: { type: "payment_intent", payment_intent: "pi_renew" } }] });
      if (path === "/v1/refunds" && ours) return Response.json({ object: "list", has_more: false, data: [...made.values()] });
      const one = [...made.values()].find((r) => path === `/v1/refunds/${r.id}`);
      return one ? Response.json(one) : real(input, init);
    });
    const settle = (n: number, status: string) => {
      const refund = [...made.values()][n]; refund.status = status;
      const back = status === "succeeded";
      Object.assign(f.renewalCharge, { refunded: back, amount_refunded: back ? 9900 : 0 });
      return refund.id;
    };
    const tell = (type: string, id: unknown) => POST(signed(notification(type, { object: "refund", id }, `evt_${String(id)}_${type.slice(7)}`)));
    return { stripe, settle, tell };
  }
  const lateRenewal = () => {
    vi.setSystemTime(now + 90_000);
    const f = withRenewal({ firstRefunded: false, renewalAt: seconds + 61 });
    Object.assign(f.subscription, { status: "canceled", ended_at: seconds + 60 });
    return f;
  };
  it("holds a late renewal while its refund is on its way, and asks only once", async () => {
    const f = lateRenewal(); const { settle, tell } = refundsAtStripe(f, "pending");
    expect((await POST(signed(renewalPaid()))).status).toBe(503);
    expect((await POST(signed(renewalPaid()))).status).toBe(503);
    expect(f.keys).toEqual(["kws-refund-pi_renew"]);
    const id = settle(0, "succeeded");
    expect((await tell("refund.updated", id)).status).toBe(204);
    expect((await POST(signed(renewalPaid()))).status).toBe(204);
    expect(f.keys).toHaveLength(1);
    // Kept as owed through both waits, and closed only once Stripe says the money is back.
    expect(f.rpc.mock.calls.map(([name]) => name)).toEqual(["kws_owe_refund", "kws_owe_refund", "kws_release_refund"]);
  });
  it.each(["refund.failed", "refund.updated"])("asks again when Stripe reports the refund failed (%s), even after calling it succeeded", async (type) => {
    const f = lateRenewal(); const { stripe, settle, tell } = refundsAtStripe(f, "succeeded");
    expect((await POST(signed(renewalPaid()))).status).toBe(204);
    stripe.next = "pending";
    const id = settle(0, "failed");
    expect((await tell(type, id)).status).toBe(503);
    expect((await tell(type, id)).status).toBe(503);
    expect(f.keys).toEqual(["kws-refund-pi_renew", "kws-refund-pi_renew-1"]); // The first key would only repeat the first answer.
    settle(1, "succeeded");
    expect((await tell(type, id)).status).toBe(204);
    expect(f.keys).toHaveLength(2);
  });
  it("stops asking after three failures and keeps holding for a person", async () => {
    const f = lateRenewal(); const { settle, tell } = refundsAtStripe(f, "pending");
    expect((await POST(signed(renewalPaid()))).status).toBe(503);
    for (let n = 0; n < 3; n++) expect((await tell("refund.failed", settle(n, "failed"))).status).toBe(503);
    expect((await POST(signed(renewalPaid()))).status).toBe(503);
    expect(f.keys).toEqual(["kws-refund-pi_renew", "kws-refund-pi_renew-1", "kws-refund-pi_renew-2"]);
    expect(f.rpc).toHaveBeenLastCalledWith("kws_hold_refund", { payment: "pi_renew", refund: "re_r0", amount: 9900, gave_up: true, whole: 9900 });
    f.closed.set("pi_renew", 9900);
    expect((await tell("refund.failed", "re_r2")).status).toBe(204);
    expect((await POST(signed(renewalPaid()))).status).toBe(204);
    expect(f.keys).toHaveLength(3);
  });
  it("closing a small failed refund settles only that one, never the whole payment", async () => {
    const f = lateRenewal(); const { stripe, tell } = refundsAtStripe(f, "succeeded");
    f.closed.set("pi_renew", 1000);
    stripe.made.set("goodwill", { ...f.refund, id: "re_closed", charge: "ch_renew", payment_intent: "pi_renew", amount: 1000, status: "failed" });
    expect((await tell("refund.failed", "re_closed")).status).toBe(204);
    expect(f.keys).toEqual([]);
    expect((await POST(signed(renewalPaid()))).status).toBe(204);
    expect(f.keys).toEqual(["kws-refund-pi_renew-1"]); // The full refund still goes to Stripe.
  });
  it("keeps a refund Stripe refuses outright for support, but not one it could not be asked for", async () => {
    const f = lateRenewal(); refundsAtStripe(f, "pending"); const real = f.fetcher.getMockImplementation()!;
    for (const [status, held] of [[500, 0], [400, 1]]) {
      f.fetcher.mockImplementation(async (input, init) => init?.method === "POST" ? new Response("{}", { status }) : real(input, init));
      expect((await POST(signed(renewalPaid()))).status).toBe(503);
      expect(f.rpc.mock.calls.filter(([name]) => name === "kws_hold_refund")).toHaveLength(held);
    }
    expect(f.rpc).toHaveBeenCalledWith("kws_hold_refund", { payment: "pi_renew", refund: null, amount: 9900, gave_up: true, whole: 9900 });
  });
  it("keeps a gift refund that fails after it was recorded, before answering", async () => {
    const f = lateRenewal(); const { stripe, tell } = refundsAtStripe(f, "succeeded");
    f.invoicePayments.data = []; // No invoice: a gift or other one-off payment.
    stripe.made.set("gift", { ...f.refund, id: "re_gift", charge: "ch_renew", payment_intent: "pi_renew", status: "failed" });
    expect((await tell("refund.failed", "re_gift")).status).toBe(503);
    expect(f.rpc.mock.calls).toEqual([["kws_hold_refund", { payment: "pi_renew", refund: "re_gift", amount: 9900, gave_up: false, whole: 9900 }]]);
    f.closed.set("pi_renew", 9900);
    expect((await tell("refund.failed", "re_gift")).status).toBe(204);
  });
  it.each(["refund", "renewal"])("holds the %s message while a renewal taken across a refund is still being returned", async (first) => {
    vi.setSystemTime(now + 90_000);
    const f = withRenewal({ firstRefunded: true, renewalAt: seconds + 60 }); const paidFor = f.invoicePayments.data;
    const { settle } = refundsAtStripe(f, "pending"); f.invoicePayments.data = paidFor;
    const event = first === "refund" ? refundEvent : renewalPaid;
    expect((await POST(signed(event()))).status).toBe(503);
    settle(0, "succeeded");
    expect((await POST(signed(event()))).status).toBe(204);
    expect(f.keys).toEqual(["kws-refund-pi_renew"]);
  });
  it.each([["a running membership", { status: "active", ended_at: null }], ["a payment from before the end", { status: "canceled", ended_at: seconds + 80 }]])(
    "never refunds %s because someone else's refund failed", async (_, sub) => {
      const f = lateRenewal(); const { stripe, tell } = refundsAtStripe(f, "succeeded");
      Object.assign(f.subscription, sub);
      stripe.made.set("dashboard", { ...f.refund, id: "re_hand", charge: "ch_renew", payment_intent: "pi_renew", status: "failed" });
      expect((await tell("refund.failed", "re_hand")).status).toBe(503);
      expect(f.keys).toEqual([]);
      expect(f.rpc.mock.calls).toEqual([["kws_hold_refund", { payment: "pi_renew", refund: "re_hand", amount: 9900, gave_up: false, whole: 9900 }]]);
    });
  it("asks again for a payment the account's own refund ended the membership for", async () => {
    const f = lateRenewal(); const { stripe, tell } = refundsAtStripe(f, "succeeded");
    Object.assign(f.subscription, { ended_at: seconds + 80, cancellation_details: { comment: "kws-refund:pi_renew" } });
    stripe.made.set("kws-refund-pi_renew", { ...f.refund, id: "re_first", charge: "ch_renew", payment_intent: "pi_renew", status: "failed" });
    expect((await tell("refund.failed", "re_first")).status).toBe(204);
    expect(f.keys).toEqual(["kws-refund-pi_renew-1"]);
    expect(f.rpc.mock.calls.map(([name]) => name)).toEqual(["kws_hold_refund", "kws_owe_refund", "kws_release_refund"]);
  });
  it.each([["failed", 204], ["canceled", 204], ["pending", 503], ["requires_action", 503]])("a %s try beside a full refund answers %i", async (status, answer) => {
    const f = fixture(); Object.assign(f.charge, { refunded: true, amount_refunded: 9900 });
    f.refundParts.push({ ...f.refund, id: "re_other", status, created: seconds - 5 });
    expect((await POST(signed(refundEvent()))).status).toBe(answer);
    if (answer === 204) expect(f.rpc.mock.calls[0][1].e.occurredAt).toBe(iso(seconds - 30)); // The time of the one that worked.
    else expect(f.rpc).not.toHaveBeenCalled();
  });
  it("if the follow-on refund fails, the webhook answers 503 so Stripe retries", async () => {
    const f = withRenewal({ firstRefunded: true });
    const real = f.fetcher.getMockImplementation()!;
    f.fetcher.mockImplementation(async (input, init) => init?.method === "POST" && String(input).includes("/v1/refunds")
      ? new Response("{}", { status: 500 }) : real(input, init));
    expect((await POST(signed(refundEvent()))).status).toBe(503);
  });
});

describe("G7 billing intervals", () => {
  it.each([
    ["another price", (f: ReturnType<typeof fixture>) => { f.invoice.lines.data[0].pricing.price_details.price = "price_other"; }],
    ["a second, unrelated line", (f: ReturnType<typeof fixture>) => {
      f.invoice.lines.data.push({ ...f.invoice.lines.data[0], parent: { type: "invoice_item_details", subscription_item_details: { proration: false } } });
    }],
    ["a proration", (f: ReturnType<typeof fixture>) => { f.invoice.lines.data[0].parent.subscription_item_details.proration = true; }],
    ["two units", (f: ReturnType<typeof fixture>) => { f.invoice.lines.data[0].quantity = 2; }],
    ["a balancing adjustment", (f: ReturnType<typeof fixture>) => { f.invoice.lines.data[0].amount = 1099; }],
    ["an annual period", (f: ReturnType<typeof fixture>) => { f.invoice.lines.data[0].period.end = seconds + 365 * 86400; }],
    ["a shifted start", (f: ReturnType<typeof fixture>) => { f.invoice.lines.data[0].period.start += 86400; }],
  ] as const)("holds £11 with %s before writing", async (_, change) => {
    for (const renewal of [false, true]) {
      const f = fixture({ renewal, plan: "family-month", amount: 1100 });
      change(f);
      expect((await POST(signed(paidEvent()))).status).toBe(503);
      expect(f.rpc).not.toHaveBeenCalled();
    }
  });

  it.each([
    ["2027-01-31T10:00Z", "2027-02-28T10:00Z", "2027-03-31T10:00Z"],
    ["2028-01-31T23:30Z", "2028-02-29T23:30Z", "2028-03-31T23:30Z"],
    ["2027-08-30T23:30Z", "2027-09-30T23:30Z", "2027-10-30T23:30Z"],
  ])("keeps the original UTC anchor %s despite short months, clock changes and delayed collection", async (paidAt, start, end) => {
    const f = fixture({ renewal: true, plan: "family-month", amount: 1100, paidAt });
    const period = f.invoice.lines.data[0].period;
    period.start = Date.parse(start) / 1000;
    f.subscription.items.data[0].current_period_start = period.start;
    period.end = f.subscription.items.data[0].current_period_end = Date.parse(end) / 1000;
    f.charge.balance_transaction.created = period.start + 86400;
    vi.setSystemTime((period.start + 86500) * 1000);
    const event = { ...paidEvent(), created: period.start + 86460 };
    expect((await POST(signed(event))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e).toMatchObject({ amountPence: 1100, renewal: true, periodEnd: iso(period.end) });
    f.rpc.mockClear();
    period.end -= 86400;
    expect((await POST(signed(event))).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled();
  });

  it.each([["plus-year", 19900, "month"], ["family-month", 1100, "year"]] as const)(
    "rejects a provider switch from %s to %s pence per %s", async (plan, amount, interval) => {
      const f = fixture({ plan, amount, renewal: true });
      f.subscription.items.data[0].price.recurring.interval = interval;
      expect((await POST(signed(notification("customer.subscription.updated", f.subscription)))).status).toBe(503);
      expect((await POST(signed(paidEvent()))).status).toBe(503);
      expect(f.rpc).not.toHaveBeenCalled();
    });
});

it.each([false, true])("holds a £199 Plus invoice covering just one month (renewal %s)", async renewal => {
  const f = fixture({ plan: "plus-year", amount: 19900, renewal });
  f.invoice.lines.data[0].period.end = seconds + 31 * 86400;
  expect((await POST(signed(paidEvent()))).status).toBe(503);
  expect(f.rpc).not.toHaveBeenCalled();
});

it("holds an annual-length provider cycle even on a monthly price", async () => {
  const f = fixture({ plan: "family-month", amount: 1100 });
  f.subscription.items.data[0].current_period_end = seconds + 365 * 86400;
  expect((await POST(signed(notification("customer.subscription.updated", f.subscription)))).status).toBe(503);
  expect(f.rpc).not.toHaveBeenCalled();
});

it("never grants another month beyond the verified provider period", async () => {
  const f = fixture({ renewal: true, plan: "family-month", amount: 1100 });
  const item = f.subscription.items.data[0];
  item.current_period_start = f.subscription.billing_cycle_anchor;
  item.current_period_end = seconds;
  expect((await POST(signed(paidEvent()))).status).toBe(503);
  expect(f.rpc).not.toHaveBeenCalled();
});

describe("verified Plus invoices", () => {
  function upgrade(day = "2026-12-10") {
    const f = fixture({ plan: "family-month", amount: 19119 });
    Object.assign(f.binding, { intent_id: "intent_family", upgrade_request_id: f.request.id,
      family_invoice: "in_family", upgrade_price: "price_plus", upgrade_due: 19119, upgrade_day: day });
    const metadata = { kws_upgrade: `in_family.${day}.19119`, kws_upgrade_attempt: String(f.request.id) };
    Object.assign(f.invoice.parent.subscription_details, { metadata });
    const term = { amount: 19900, quantity: 1, currency: "gbp", pricing: { price_details: { price: "price_plus" } },
      parent: { type: "subscription_item_details" }, period: { start: seconds - 120, end: seconds - 120 + 365 * 86400 } };
    const credit = { amount: -781, currency: "gbp", parent: { type: "invoice_item_details" } };
    const invoice = Object.assign(f.invoice, { created: term.period.start, billing_reason: "subscription_update",
      lines: { object: "list", has_more: false, data: [credit, term] } });
    return { ...f, invoice, term, credit, metadata };
  }

  it.each([undefined, "43", "042", 42])("holds a matching quote and time with invalid attempt %s", async attempt => {
    const f = upgrade();
    Object.assign(f.metadata, { kws_upgrade_attempt: attempt });
    expect((await POST(signed(paidEvent()))).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled();
  });

  it("records an upgrade we were never told about while a membership is being ended, whenever it was paid (roll-158 Q02 J01-1)", async () => {
    for (const [cutoff, sent, back] of [[seconds, 0, false], [seconds - 200, 1, false], [seconds - 200, 0, true]] as const) {
      const f = upgrade(); Object.assign(f.subscription, { status: "canceled", ended_at: seconds }); const order: string[] = [];
      if (back) Object.assign(f.charge, { refunded: true, amount_refunded: 19119 });
      Object.assign(f.refund, { amount: 19119, balance_transaction: { object: "balance_transaction", type: "refund", source: f.refund.id, currency: "gbp", amount: -19119, created: f.refund.created } });
      const fetcher: typeof fetch = async (input, init) => { const url = new URL(String(input));
        if (url.pathname === "/v1/refunds" && init?.method === "POST") { order.push("refund"); return Response.json({ ...f.refund, balance_transaction: "txn" }); }
        if (url.pathname === "/v1/refunds" && !back) return Response.json({ object: "list", has_more: false, data: [] });
        return f.fetcher(input, init); };
      const config = stripeConfig()!; const db = vi.mocked(getDb)()!; f.rpc.mockImplementation(async (name) => { order.push(name); return { error: null }; });
      const end = (known: string[]) => settleEndNow("sub_fixture", new Date(cutoff * 1000), new Set(known), invoice => recordPaidInvoice(invoice, config, db, fetcher), config, db, fetcher);
      expect(await end([])).toBe(true);
      expect(order).toEqual([back ? "kws_apply_refunded_payment" : "kws_apply_event", ...(sent ? ["refund"] : [])]);
      if (!back) expect(f.rpc.mock.calls[0][1].e).toMatchObject({ kind: "invoice_paid", invoice: "in_fixture", familyInvoice: "in_family", upgradeAttempt: "42" });
      // One we already hold is never recorded again. One that can't be recorded holds the ending, never the money.
      order.length = 0; expect(await end(["pi_sub"])).toBe(true); expect(order).toEqual(sent ? ["refund"] : []);
      order.length = 0; f.metadata.kws_upgrade = "other"; await expect(end([])).rejects.toThrow("upgrade_binding"); expect(order).toEqual(sent ? ["refund"] : []);
    }
  });

  it("binds the paid event to the invoice attempt even on later delivery", async () => {
    const f = upgrade();
    f.request.requested_at = iso(f.invoice.created + 0.25);
    expect((await POST(signed(paidEvent()))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e).toMatchObject({ upgradeAttempt: "42", familyInvoice: "in_family" });
  });

  it.each([
    ["2026-12-09", "2026-12-09T23:59:30Z", "2026-12-10T00:00:20Z", "2027-12-10T00:00:20.000Z"],
    // The day the clocks go forward ends at 23:00 UTC.
    ["2026-03-29", "2026-03-29T22:59:30Z", "2026-03-29T23:00:20Z", "2027-03-29T23:00:20.000Z"],
  ])("records the invoiced credit and year across UK midnight after %s, even on late delivery", async (day, prepared, created, end) => {
    const f = upgrade(day);
    f.request.requested_at = prepared;
    f.invoice.created = f.term.period.start = Date.parse(created) / 1000;
    f.term.period.end = Date.parse(end) / 1000;
    f.charge.created = f.charge.balance_transaction.created = f.invoice.created + 5;
    expect((await POST(signed(paidEvent()))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e).toMatchObject({ familyInvoice: "in_family", amountPence: 19119,
      paidAt: iso(f.invoice.created + 5), periodEnd: end });
  });

  it.each([0, 0.25, 0.5])("accepts the saved request made %s seconds into the invoice creation second", async fraction => {
    const f = upgrade();
    f.request.requested_at = iso(f.invoice.created + fraction);
    expect((await POST(signed(paidEvent()))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e).toMatchObject({ familyInvoice: "in_family", invoice: "in_fixture" });
  });

  it.each([-0.5, 0, 30])("holds an unrelated request even %s seconds from invoice creation", async offset => {
    const f = upgrade();
    f.request.id++;
    f.request.requested_at = iso(f.invoice.created - offset);
    expect((await POST(signed(paidEvent()))).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled();
  });

  it.each([-1.25, -1, 3601, 3 * 3600])("holds an invoice created %s seconds from preparation on the same UK day", async offset => {
    const f = upgrade();
    f.request.requested_at = iso(f.invoice.created - offset);
    expect((await POST(signed(paidEvent()))).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled();
  });

  it("accepts exactly one hour after the upgrade request but cannot use the Family checkout tick", async () => {
    const f = upgrade();
    f.request.requested_at = iso(f.invoice.created - 3600);
    f.request.wording = "2026-12-13.2";
    expect((await POST(signed(paidEvent()))).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled();
    f.request.wording = "2026-12-11.2";
    expect((await POST(signed(paidEvent()))).status).toBe(204);
  });

  it("holds a next-day invoice created hours after preparation even when its period starts just after midnight", async () => {
    const f = upgrade("2026-12-09");
    f.request.requested_at = "2026-12-09T23:59:30Z";
    f.term.period.start = Date.parse("2026-12-10T00:00:20Z") / 1000;
    f.term.period.end = Date.parse("2027-12-10T00:00:20Z") / 1000;
    expect((await POST(signed(paidEvent()))).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled();
  });

  it("holds a period starting two UK dates later even with a timely invoice", async () => {
    const f = upgrade("2026-12-08");
    f.request.requested_at = "2026-12-08T23:59:30Z";
    f.invoice.created = Date.parse("2026-12-09T00:00:20Z") / 1000;
    expect((await POST(signed(paidEvent()))).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled();
  });

  it("verifies the Plus price and separate Family credit, preserving the net charge and a fresh year", async () => {
    const f = upgrade();
    expect((await POST(signed(paidEvent()))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e).toMatchObject({ familyInvoice: "in_family", invoice: "in_fixture", amountPence: 19119,
      paymentId: "pi_sub", renewal: true, paidAt: iso(f.term.period.start), periodEnd: iso(f.term.period.end) });
    Object.assign(f.binding, { plan: "plus-year", upgrade_invoice: "in_fixture" });
    expect((await POST(signed(paidEvent()))).status).toBe(204);
    expect(f.rpc.mock.calls[1]).toEqual(f.rpc.mock.calls[0]);
  });

  it.each([
    ["2023-03-01", "2024-03-01"],
    ["2024-02-29", "2025-02-28"],
  ])("checks a full calendar year from %s to %s", async (start, end) => {
    const f = upgrade(start);
    f.request.requested_at = new Date(start).toISOString();
    f.term.period.start = Date.parse(start) / 1000;
    f.invoice.created = f.term.period.start + 1;
    f.charge.created = f.charge.balance_transaction.created = f.invoice.created + 1;
    f.term.period.end = Date.parse(end) / 1000;
    expect((await POST(signed(paidEvent()))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e.periodEnd).toBe(new Date(end).toISOString());
  });

  it("replays the initial invoice and all three monthly renewals unchanged after upgrading", async () => {
    const f = fixture({ plan: "family-month", amount: 1100, paidAt: "2026-09-01T11:00:00Z" });
    Object.assign(f.subscription.items.data[0], { current_period_start: Date.UTC(2026, 11, 1, 11) / 1000,
      current_period_end: Date.UTC(2027, 0, 1, 11) / 1000 });
    const invoices = ["in_first", "in_oct", "in_nov", "in_family"];
    async function deliver(index: number) {
      const id = invoices[index];
      const start = Date.UTC(2026, 8 + index, 1, 11) / 1000;
      f.invoice.id = f.invoice.payments.data[0].invoice = id;
      f.invoice.billing_reason = index ? "subscription_cycle" : "subscription_create";
      f.invoice.lines.data[0].period = { start, end: Date.UTC(2026, 9 + index, 1, 11) / 1000 };
      f.payment.id = f.charge.payment_intent = f.invoice.payments.data[0].payment.payment_intent = `pi_${index}`;
      f.charge.id = f.charge.balance_transaction.source = f.payment.latest_charge = `ch_${index}`;
      f.charge.created = f.charge.balance_transaction.created = start;
      const event = notification("invoice.paid", { object: "invoice", id, livemode: false }, `evt_${index}`);
      event.created = start + 10;
      expect((await POST(signed(event))).status, id).toBe(204);
    }
    for (const i of invoices.keys()) await deliver(i);
    const plus = upgrade();
    expect((await POST(signed(paidEvent()))).status).toBe(204);
    expect(plus.rpc.mock.calls[0][1].e.familyInvoice).toBe("in_family");
    Object.assign(f.binding, { plan: "plus-year", checkout_plan: "family-month", family_invoice: "in_family",
      upgrade_day: "2026-12-10", upgrade_invoice: plus.invoice.id, upgrade_price: "price_plus" });
    f.subscription.items.data[0].price = recurringPrice("price_plus", 19900, "year");
    vi.mocked(getDb).mockReturnValue(f.db);
    vi.stubGlobal("fetch", f.fetcher);
    for (const i of invoices.keys()) {
      await deliver(i);
      expect(f.rpc.mock.calls[invoices.length + i]).toEqual(f.rpc.mock.calls[i]);
    }
  });

  it("accepts a replay of the credited monthly renewal after the switch, but charges full price on Plus renewal", async () => {
    const f = fixture({ plan: "family-month", amount: 1100, renewal: true });
    f.subscription.items.data[0].price = recurringPrice("price_plus", 19900, "year");
    Object.assign(f.binding, { plan: "plus-year", upgrade_price: "price_plus", checkout_plan: "family-month", family_invoice: "in_fixture", upgrade_invoice: "in_upgrade",
      upgrade_day: "2026-12-10" });
    expect((await POST(signed(paidEvent()))).status).toBe(204);
    Object.assign(f.binding, { family_invoice: "in_old" });
    expect((await POST(signed(paidEvent()))).status).toBe(503);
    expect(f.rpc).toHaveBeenCalledTimes(1);
  });

  it("holds mismatched credits, prices, periods and duplicate invoices", async () => {
    const f = upgrade();
    f.credit.amount++;
    expect((await POST(signed(paidEvent()))).status).toBe(503);
    f.credit.amount--; f.term.pricing.price_details.price = "price_unknown";
    expect((await POST(signed(paidEvent()))).status).toBe(503);
    f.term.pricing.price_details.price = "price_plus"; f.term.period.end++;
    expect((await POST(signed(paidEvent()))).status).toBe(503);
    f.term.period.end--; Object.assign(f.binding, { upgrade_invoice: "in_other" });
    expect((await POST(signed(paidEvent()))).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled();
  });

  function refundedUpgrade() {
    const f = upgrade();
    Object.assign(f.binding, { plan: "plus-year", upgrade_invoice: "in_fixture" });
    Object.assign(f.charge, { refunded: true, amount_refunded: 19119 });
    const balance = { object: "balance_transaction", type: "refund", source: f.refund.id,
      currency: "gbp", amount: -f.refund.amount, created: f.refund.created };
    Object.assign(f.refund, { balance_transaction: balance });
    return { ...f, balance };
  }

  const deadline = Date.parse("2026-12-16T00:00:00Z") / 1000; // Family paid and confirmed on 1 December.
  it.each([
    [deadline - 1, true], [deadline, false], [deadline + 1, false],
  ] as const)("decides restoration at Plus refund success %i, despite earlier creation and late delivery", async (success, restore) => {
    vi.setSystemTime((deadline + 3600) * 1000);
    const f = refundedUpgrade();
    f.refund.created = deadline - 60;
    f.balance.created = success;
    const event = notification("refund.updated", { object: "refund", id: f.refund.id });
    event.created = deadline + 10;
    expect((await POST(signed(event))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e).toMatchObject({ occurredAt: iso(success), family: { restore } });
  });

  it("uses the last successful part even when it was requested first", async () => {
    vi.setSystemTime((deadline + 3600) * 1000);
    const f = refundedUpgrade();
    f.refund.amount -= 1000;
    f.balance.amount = -f.refund.amount;
    f.refund.created = deadline - 60;
    f.balance.created = deadline - 10;
    f.refundParts.push(Object.assign({ ...f.refund, id: "re_first", amount: 1000, created: deadline - 120 },
      { balance_transaction: { ...f.balance, source: "re_first", amount: -1000, created: deadline + 1 } }));
    const event = notification("charge.refunded", { object: "charge", id: f.charge.id, livemode: false });
    event.created = deadline + 10;
    expect((await POST(signed(event))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e).toMatchObject({ occurredAt: iso(deadline + 1), family: { restore: false } });
  });

  it.each([null, { created: null }, { source: "re_other" }, { amount: -1 }, { currency: "usd" },
    { type: "charge" }, { created: seconds - 31 }])("holds a Plus refund without verified success evidence (%j)", async (patch) => {
    const f = refundedUpgrade();
    Object.assign(f.refund, { balance_transaction: patch && { ...f.balance, ...patch } });
    const event = notification("charge.refunded", { object: "charge", id: f.charge.id, livemode: false });
    expect((await POST(signed(event))).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled();
    expect(f.fetcher.mock.calls.some(([, init]) => init?.method === "DELETE")).toBe(false);
  });

  it.each([
    ["within Family's window", "2026-12-01", "2026-12-01", "2027-01-01", false, true],
    ["after Family's window", "2026-11-15", "2026-11-15", "2026-12-15", false, false],
    ["with late cancellation details", "2026-11-15", "2026-12-05", "2026-12-15", false, true],
    ["after the paid term", "2026-11-10", null, "2026-12-10", false, false],
    ["after a Family refund", "2026-12-01", null, "2027-01-01", true, false],
  ] as const)("a full Plus refund %s uses the credited invoice's own deadline", async (_case, paid, info, end, refunded, restore) => {
    const f = refundedUpgrade();
    Object.assign(f.family, { paid_at: paid, period_end: end, cancel_info_at: info, refunded });
    const event = notification("charge.refunded", { object: "charge", id: "ch_sub", livemode: false });
    expect((await POST(signed(event))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e).toMatchObject({ kind: "invoice_refunded", invoice: "in_fixture",
      family: { invoice: "in_family", restore, cancelInfoAt: info } });
    expect(f.subscription.status).toBe("canceled");
  });
});

describe("a payment a bank asks about (H03 J01-3)", () => {
  const dispute = () => notification("charge.dispute.created", { object: "dispute", id: "du_one", livemode: false }, "evt_dispute");
  function disputed(more: Record<string, unknown> = {}) {
    const f = fixture(); const posts: [string, string][] = []; const base = f.fetcher;
    const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const { pathname } = new URL(String(input));
      if (pathname === "/v1/disputes/du_one") return Response.json({ object: "dispute", id: "du_one", livemode: false, charge: "ch_sub", amount: 9900, currency: "gbp", ...more });
      if (init?.method === "POST") posts.push([pathname, String(init.body)]);
      if (init?.method === "POST" && pathname === "/v1/subscriptions/sub_fixture") f.subscription.cancel_at_period_end = true;
      if (init?.method === "POST" && pathname === "/v1/invoices/in_fixture") return Response.json({ ...f.invoice, auto_advance: false });
      return base(input, init);
    });
    vi.stubGlobal("fetch", fetcher); return { ...f, posts };
  }
  it("is put on record first, then nothing more is taken, and nothing is refunded", async () => {
    const f = disputed(); f.rpc.mockResolvedValueOnce({ error: { message: "down" } } as never);
    expect((await POST(signed(dispute()))).status).toBe(503); expect(f.posts).toEqual([]);
    expect((await POST(signed(dispute()))).status).toBe(204);
    expect(f.rpc).toHaveBeenLastCalledWith("kws_note_dispute", { dispute: "du_one", payment: "pi_sub", subscription: "sub_fixture", amount: 9900, ended: null });
    expect(f.posts).toEqual([["/v1/subscriptions/sub_fixture", "cancel_at_period_end=true"]]);
    // Told again: renewal is already off.
    expect((await POST(signed(dispute()))).status).toBe(204); expect(f.posts).toHaveLength(1);
  });
  it.each(["won", "warning_closed", "prevented"])("leaves renewal on when Stripe already says it closed without a loss (%s, roll-122 J01-4)", async (status) => {
    const f = disputed({ status }); f.invoice.status = "draft"; f.rpc.mockResolvedValue({ data: false, error: null } as never);
    expect((await POST(signed(dispute()))).status).toBe(204); expect(f.posts).toEqual([]);
    expect(f.rpc).toHaveBeenLastCalledWith("kws_note_dispute", expect.objectContaining({ dispute: "du_one", ended: status }));
  });
  it.each(["lost", "needs_response", "warning_needs_response"])("still switches renewal off while it is open or was lost (%s)", async (status) => {
    const f = disputed({ status }); expect((await POST(signed(dispute()))).status).toBe(204);
    expect(f.posts).toEqual([["/v1/subscriptions/sub_fixture", "cancel_at_period_end=true"]]);
    expect(f.rpc).toHaveBeenLastCalledWith("kws_note_dispute", expect.objectContaining({ ended: null }));
  });
  it("stops Stripe trying an unpaid bill, leaves an ended membership alone, and keeps a gift for support", async () => {
    const owing = disputed(); owing.invoice.status = "open"; owing.subscription.status = "past_due";
    expect((await POST(signed(dispute()))).status).toBe(204); expect(owing.posts).toContainEqual(["/v1/invoices/in_fixture", "auto_advance=false"]);
    const draft = disputed(); draft.invoice.status = "draft";
    expect((await POST(signed(dispute()))).status).toBe(204); expect(draft.posts).toContainEqual(["/v1/invoices/in_fixture", "auto_advance=false"]);
    const ended = disputed(); ended.subscription.status = "canceled";
    expect((await POST(signed(dispute()))).status).toBe(204); expect(ended.posts).toEqual([]); expect(ended.rpc).toHaveBeenCalledTimes(1);
    const gift = disputed(); gift.invoicePayments.data = [];
    expect((await POST(signed(dispute()))).status).toBe(204); expect(gift.posts).toEqual([]);
    expect(gift.rpc).toHaveBeenCalledWith("kws_note_dispute", expect.objectContaining({ payment: "pi_sub", subscription: null }));
    const wrong = disputed({ livemode: true });
    expect((await POST(signed(dispute()))).status).toBe(503); expect(wrong.rpc).not.toHaveBeenCalled();
  });
});

describe("a payment nobody told us about (H03 J01-1)", () => {
  const intent = "12345678-1234-4234-8234-123456789abc"; const row = { id: intent, session: "cs_test_lost", made: iso(seconds - 4 * 86400) };
  function lost(over: Record<string, unknown> = {}) {
    const f = fixture(); const base = f.fetcher;
    const session = { object: "checkout.session", id: "cs_test_lost", livemode: false, mode: "subscription", status: "complete", payment_status: "paid",
      client_reference_id: intent, payment_link: null, metadata: {}, currency: "gbp", amount_total: 9900, amount_subtotal: 9900, automatic_tax: { enabled: false },
      total_details: { amount_discount: 0, amount_tax: 0, amount_shipping: 0 }, payment_intent: null, invoice: "in_fixture", subscription: "sub_fixture", ...over };
    const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const { pathname } = new URL(String(input));
      if (pathname === "/v1/checkout/sessions/cs_test_lost") return Response.json(session);
      if (pathname === "/v1/checkout/sessions/cs_test_lost/line_items") return Response.json({ object: "list", has_more: false, data: [{ price: f.invoice && recurringPrice("price_fixture", 9900, "year"),
        quantity: 1, currency: "gbp", amount_subtotal: 9900, amount_total: 9900, amount_discount: 0, amount_tax: 0 }] });
      if (pathname === "/v1/subscriptions/sub_fixture" && init?.method === "POST") {
        const end = Number(new URLSearchParams(String(init.body)).get("trial_end")); f.subscription.status = "trialing";
        Object.assign(f.subscription, { trial_end: end }); f.subscription.items.data[0].current_period_end = end; return Response.json(f.subscription);
      }
      return base(input, init);
    });
    vi.stubGlobal("fetch", fetcher); Object.assign(f.subscription, { latest_invoice: "in_fixture" });
    const plain = f.db as unknown as { from: (t: string) => unknown }; const from = plain.from;
    plain.from = (table: string) => table === "billing_intents" ? { select: () => ({ eq: () => ({ single: async () => ({ error: null, data: { id: intent, session_id: "cs_test_lost", tier: "system", plan: "family-year",
      amount_pence: 9900, currency: "GBP", price_id: "price_fixture", user_id: "adult", auth_subject: "subject", created_at: iso(seconds - 4 * 86400), payment_id: null } }) }) }) }
      : table === "users" ? { select: () => ({ eq: () => ({ single: async () => ({ error: null, data: { id: "adult", auth_subject: "subject" } }) }) }) } : from(table);
    return { ...f, fetcher };
  }
  const names = (f: ReturnType<typeof lost>) => f.rpc.mock.calls.map(([name]) => name);
  it("binds the membership and records its first payment as the messages would have, the same way on every try", async () => {
    const f = lost(); const check = () => recheckCheckout(row, stripeConfig()!, f.db, new Date(now), f.fetcher);
    expect(await check()).toBe("settled"); expect(names(f)).toEqual(["kws_bind_subscription", "kws_apply_event"]);
    const [, first] = f.rpc.mock.calls[1];
    expect(first.e).toMatchObject({ kind: "invoice_paid", renewal: false, paymentId: "pi_sub", paidAt: accessStarts, occurredAt: accessStarts });
    expect(f.fetcher.mock.calls.length + f.rpc.mock.calls.length + 4).toBeLessThanOrEqual(CHECKOUT_CALLS);
    f.rpc.mockClear(); await check(); expect(f.rpc.mock.calls[1][1]).toEqual(first);
  });
  it("says when a person is needed, and never for a page nobody paid on", async () => {
    const check = (f: ReturnType<typeof lost>, made = row.made) => recheckCheckout({ ...row, made }, stripeConfig()!, f.db, new Date(now), f.fetcher);
    const refused = lost(); refused.rpc.mockResolvedValue({ error: { message: "down" } } as never); expect(await check(refused, iso(seconds - 7200))).toBe("stuck");
    expect(await check(lost({ status: "expired", payment_status: "unpaid", subscription: null, invoice: null }))).toBe("settled");
    expect(await check(lost({ status: "open", payment_status: "unpaid", subscription: null, invoice: null }))).toBe("waiting");
    const other = lost({ client_reference_id: "someone-else" }); expect(await check(other, iso(seconds - 7200))).toBe("waiting"); expect(await check(other)).toBe("stuck");
    expect(other.rpc).not.toHaveBeenCalled();
  });
  it("runs on the timer, inside its calls, and tells support about what is left", async () => {
    const f = lost(); const notes: unknown[] = []; let calls = 0; const sent: string[] = [];
    const work = [{ kind: "dispute", id: "du_one", session: null, made: row.made, stuck: true, due: false }, { kind: "checkout", ...row, stuck: false, due: true },
      { kind: "checkout", ...row, id: "stuck-one", stuck: true, due: false }];
    const db = { from: (t: string) => { calls++; return t === "kws_refund_holds" ? { select: () => ({ is: async () => ({ data: [], error: null }), eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) } : (f.db as unknown as { from: (t: string) => unknown }).from(t); },
      rpc: async (name: string, args: never) => { calls++; if (name === "kws_note_checkout") notes.push(args);
        return name === "kws_payment_work" ? { data: work, error: null } : name.startsWith("kws_bind") || name === "kws_apply_event" ? f.rpc(name, args) : { data: [], error: null }; } };
    const sender = { name: "outbox", identity: "one", send: async (m: { text: string }) => { sent.push(m.text); return { id: "em_1" }; } };
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await recoverCancellations(db as never, sender as never, "https://keepwise.test", new Date(now), false);
    expect(names(f)).toEqual(["kws_bind_subscription", "kws_apply_event"]); expect(notes).toEqual([{ intent, outcome: "settled" }]);
    expect(result.needsSupport).toBe(2); expect(sent[0]).toContain("dispute:du_one"); expect(sent[0]).toContain("checkout:stuck-one"); expect(sent[0]).not.toContain(intent);
    expect(calls + f.fetcher.mock.calls.length + 1).toBeLessThanOrEqual(RUN_REQUESTS);
  });
});
