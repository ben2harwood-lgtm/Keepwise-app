import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { POST } from "../app/api/billing/webhook/route";
vi.mock("../lib/db", () => ({ getDb: vi.fn() }));
import { getDb } from "../lib/db";
const now = Date.parse("2026-11-06T17:00:00.000Z");
const secret = "whsec_" + "f".repeat(40);
const intentId = "12345678-1234-4234-8234-123456789abc";
const seconds = now / 1000;
function fixture() {
  const price = { object: "price", id: "price_system", livemode: false, active: true, currency: "gbp", unit_amount: 7900,
    recurring: null, type: "one_time", billing_scheme: "per_unit", transform_quantity: null };
  const row = { id: intentId, user_id: "adult", auth_subject: "subject", tier: "system", amount_pence: 7900, currency: "GBP",
    price_id: price.id, session_id: "cs_test_fixture", payment_id: null as string | null, created_at: new Date(now - 86400000).toISOString() };
  const owner = { id: "adult", auth_subject: "subject" };
  const session = { object: "checkout.session", id: row.session_id, livemode: false, mode: "payment", subscription: null,
    payment_link: null, client_reference_id: row.id, metadata: {}, amount_total: 7900, amount_subtotal: 7900, currency: "gbp",
    automatic_tax: { enabled: false }, total_details: { amount_tax: 0, amount_discount: 0, amount_shipping: 0 },
    status: "complete", payment_status: "paid", payment_intent: "pi_fixture" as string | null };
  const item = { price, quantity: 1, currency: "gbp", amount_total: 7900, amount_subtotal: 7900, amount_tax: 0, amount_discount: 0 };
  const payment = { object: "payment_intent", id: "pi_fixture", livemode: false, amount: 7900, amount_received: 7900,
    currency: "gbp", capture_method: "automatic", status: "succeeded", latest_charge: "ch_fixture" };
  const charge = { object: "charge", id: "ch_fixture", livemode: false, payment_intent: "pi_fixture", amount: 7900,
    amount_captured: 7900, amount_refunded: 0, currency: "gbp", captured: true, paid: true, status: "succeeded", disputed: false,
    refunded: false, balance_transaction: { object: "balance_transaction", source: "ch_fixture", type: "charge", amount: 7900,
      currency: "gbp", created: seconds - 3600 } };
  const refund = { object: "refund", id: "re_fixture", charge: charge.id, payment_intent: payment.id,
    amount: 7900, status: "succeeded", currency: "gbp", created: seconds - 60 };
  const rpc = vi.fn(async (_name: string, _params: { e: import("../lib/billing/fulfilment").BillingEvent; digest: string }) => ({ error: null }));
  const from = vi.fn((table: string) => ({ select: vi.fn(() => ({ eq: vi.fn((_key: string, value: string) => ({
    single: vi.fn(async () => ({ error: null, data: table === "billing_intents" ? (value === row.session_id ? row : null) : owner })),
  })) })) }));
  const db = { from, rpc } as unknown as SupabaseClient;
  const fetcher = vi.fn(async (input: string | URL | Request) => {
    const path = new URL(String(input)).pathname;
    if (path.endsWith("/line_items")) return Response.json({ object: "list", has_more: false, data: [item] });
    if (path.startsWith("/v1/checkout/sessions/")) return Response.json(session);
    if (path === "/v1/checkout/sessions") return Response.json({ object: "list", has_more: false, data: [session] });
    if (path.startsWith("/v1/payment_intents/")) return Response.json(payment);
    if (path.startsWith("/v1/charges/")) return Response.json(charge);
    if (path === "/v1/refunds") return Response.json({ object: "list", has_more: false, data: [refund] });
    if (path.startsWith("/v1/refunds/")) return Response.json(refund);
    // One-off payments belong to no invoice, so the subscription refund adapter passes them on.
    if (path === "/v1/invoice_payments") return Response.json({ object: "list", has_more: false, data: [] });
    throw new Error("unexpected fixture request");
  });
  vi.mocked(getDb).mockReturnValue(db); vi.stubGlobal("fetch", fetcher);
  return { row, owner, price, session, item, payment, charge, refund, rpc, from, fetcher };
}
function notification(type = "checkout.session.completed", object: unknown = { object: "checkout.session", id: "cs_test_fixture", livemode: false }, id = "evt_fixture") {
  return { object: "event", livemode: false, id, created: seconds - 60, type, data: { object } };
}
function signed(event: unknown = notification(), signature?: string, bodyOverride?: string) {
  const body = bodyOverride ?? JSON.stringify(event); const t = seconds;
  return new Request("https://keepwise.test/api/billing/webhook", { method: "POST", body, headers: {
    "Stripe-Signature": signature ?? `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`,
  } });
}
beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(now); vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("BILLING_MODE", "test"); vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_system");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture"); vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });
describe("configured native Stripe route with mocked fetch/DB only", () => {
  it("unconfigured/mixed key/off return 503 without network or persistence", async () => {
    const f = fixture();
    for (const key of ["", "sk_live_fixture"]) {
      vi.stubEnv("STRIPE_SECRET_KEY", key); expect((await POST(signed())).status).toBe(503);
    }
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture"); vi.stubEnv("BILLING_MODE", "off");
    expect((await POST(signed())).status).toBe(503); expect(f.fetcher).not.toHaveBeenCalled(); expect(f.rpc).not.toHaveBeenCalled();
  });
  it("verifies actual provider state and projects minimal private records to transactional RPC", async () => {
    const f = fixture(); expect((await POST(signed())).status).toBe(204);
    expect(f.fetcher.mock.calls.some(([url]) => String(url).includes("/payment_intents/"))).toBe(true);
    expect(f.rpc).toHaveBeenCalledWith("kw005_apply_event", { e: {
      version: 1, id: "evt_fixture", intentId, sessionId: f.session.id, paymentId: f.payment.id, tier: "system",
      amountPence: 7900, currency: "GBP", kind: "paid", occurredAt: new Date(now - 3600000).toISOString(),
      capturedAt: new Date(now - 3600000).toISOString(),
    }, digest: expect.stringMatching(/^[a-f0-9]{64}$/) });
    expect(JSON.stringify(f.rpc.mock.calls)).not.toContain("customer_email");
  });
  it("rejects forgery, stale/future replay signatures, malformed/oversized body and custom header authority before I/O", async () => {
    const f = fixture();
    for (const request of [signed(undefined, `t=${seconds},v1=${"a".repeat(64)}`), signed(undefined, `t=${seconds-301},v1=${"a".repeat(64)}`),
      signed(undefined, undefined, "{"), signed(undefined, undefined, "x".repeat(65537)),
      new Request("https://keepwise.test/api/billing/webhook", { method: "POST", body: JSON.stringify(notification()), headers: { "x-keepwise-billing-signature": "ignored" } })]) {
      expect((await POST(request)).status).toBe(400);
    }
    expect(f.fetcher).not.toHaveBeenCalled(); expect(f.from).not.toHaveBeenCalled(); expect(f.rpc).not.toHaveBeenCalled();
  });
  it("accepts a valid rotated v1 alongside a nonmatching v1", async () => {
    fixture(); const event = notification(); const body = JSON.stringify(event);
    const good = createHmac("sha256", secret).update(`${seconds}.${body}`).digest("hex");
    expect((await POST(signed(event, `t=${seconds},v1=${"a".repeat(64)},v0=old,v1=${good}`))).status).toBe(204);
  });
  it("rejects altered raw bytes including a BOM prefix, even when decoded JSON would match", async () => {
    const f = fixture(); const body = JSON.stringify(notification());
    const good = createHmac("sha256", secret).update(`${seconds}.${body}`).digest("hex");
    expect((await POST(signed(undefined, `t=${seconds},v1=${good}`, "\ufeff" + body))).status).toBe(400);
    expect(f.fetcher).not.toHaveBeenCalled();
  });
  it("does not trust a live event, even with a valid test-endpoint signature", async () => {
    const f = fixture(); expect((await POST(signed({ ...notification(), livemode: true }))).status).toBe(400);
    expect(f.fetcher).not.toHaveBeenCalled();
  });
  it.each(["checkout.session.completed", "checkout.session.async_payment_succeeded"])("maps paid %s", async type => {
    const f = fixture(); expect((await POST(signed(notification(type)))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e.kind).toBe("paid");
  });
  it("binds a gift to the verified capture and its UK refund deadline, independently of the current price", async () => {
    const f = fixture();
    f.row.tier = "gift";
    expect((await POST(signed())).status).toBe(204);
    expect(f.rpc).toHaveBeenCalledWith("kw005_apply_event", expect.objectContaining({ e: expect.objectContaining({
      tier: "gift", kind: "paid", giftRefundUntil: "2026-11-21T00:00:00.000Z",
    }) }));
    f.session.mode = "subscription";
    expect((await POST(signed())).status).toBe(503);
    expect(f.rpc).toHaveBeenCalledTimes(1);
  });
  it("projects the renewal as updates only, without changing the selected package", async () => {
    const f = fixture(); f.row.tier = "stay-current"; f.row.amount_pence = 7900; f.row.price_id = "price_renewal";
    f.price.id = "price_renewal"; f.price.unit_amount = 7900;
    f.session.amount_total = f.session.amount_subtotal = 7900;
    f.item.amount_total = f.item.amount_subtotal = 7900;
    f.payment.amount = f.payment.amount_received = 7900;
    f.charge.amount = f.charge.amount_captured = f.charge.balance_transaction.amount = 7900;
    expect((await POST(signed())).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e).toMatchObject({ tier: "stay-current", amountPence: 7900, kind: "paid" });
  });
  it("completed unpaid delayed payment does not grant; later success grants", async () => {
    const f = fixture(); f.session.payment_status = "unpaid";
    expect((await POST(signed())).status).toBe(204); expect(f.rpc).not.toHaveBeenCalled();
    expect((await POST(signed(notification("checkout.session.async_payment_succeeded")))).status).toBe(503);
    f.session.payment_status = "paid";
    expect((await POST(signed(notification("checkout.session.async_payment_succeeded", undefined, "evt_later")))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e.kind).toBe("paid");
  });
  it.each(["checkout.session.async_payment_failed", "checkout.session.expired"])("maps %s without granting", async type => {
    const f = fixture(); f.session.payment_status = "unpaid";
    if (type.endsWith("expired")) { f.session.status = "expired"; f.session.payment_intent = null; }
    else { f.payment.status = "requires_payment_method"; f.payment.amount_received = 0; }
    expect((await POST(signed(notification(type)))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e.kind).toBe(type.endsWith("expired") ? "abandoned" : "failed");
    expect(f.rpc.mock.calls[0][1].e.capturedAt).toBeNull();
  });
  it("stale failure after verified capture resolves to paid, never a second checkout/charge", async () => {
    const f = fixture(); expect((await POST(signed(notification("checkout.session.async_payment_failed")))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e.kind).toBe("paid");
    expect(f.fetcher.mock.calls.every(([url]) => new URL(String(url)).pathname !== "/v1/checkout/sessions")).toBe(true);
  });
  it.each(["charge.refunded", "refund.created", "refund.updated"])("maps verified full %s before paid receipt", async type => {
    const f = fixture(); f.charge.amount_refunded = 7900; f.charge.refunded = true;
    const obj = type === "charge.refunded" ? f.charge : f.refund;
    expect((await POST(signed(notification(type, obj)))).status).toBe(204);
    expect(f.row.payment_id).toBeNull(); // refund can arrive before durable success
    expect(f.rpc.mock.calls[0][1].e).toMatchObject({ kind: "refunded", paymentId: "pi_fixture",
      capturedAt: new Date(now - 3600000).toISOString(), occurredAt: new Date(now - 60000).toISOString() });
  });
  it("late success after provider refund projects terminal refund, not paid", async () => {
    const f = fixture(); f.charge.amount_refunded = 7900; f.charge.refunded = true;
    expect((await POST(signed())).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e.kind).toBe("refunded");
  });
  it("concurrent/duplicate native deliveries use the same durable digest; re-retrieval after refund keeps it stable", async () => {
    const f = fixture(); const responses = await Promise.all([POST(signed()), POST(signed())]);
    expect(responses.map(r => r.status)).toEqual([204, 204]);
    expect(f.rpc.mock.calls[0][1].digest).toBe(f.rpc.mock.calls[1][1].digest);
    f.charge.amount_refunded = 7900; f.charge.refunded = true;
    expect((await POST(signed())).status).toBe(204);
    expect(f.rpc.mock.calls[2][1].digest).toBe(f.rpc.mock.calls[0][1].digest);
    expect(f.rpc.mock.calls[2][1].e.kind).toBe("refunded");
    // This is ingress/RPC evidence; no mock asserts PostgreSQL transaction semantics.
  });
  it("provider and DB errors remain retryable without disclosing private messages", async () => {
    const f = fixture(); f.rpc.mockResolvedValueOnce({ error: { message: "private details" } } as never);
    const failed = await POST(signed()); expect(failed.status).toBe(503); expect(await failed.text()).not.toContain("private");
    expect((await POST(signed())).status).toBe(204);
    f.fetcher.mockRejectedValueOnce(Error("secret response")); expect((await POST(signed())).status).toBe(503);
  });
  it.each(["owner", "session", "reference", "metadata", "price", "currency", "amount", "livemode", "payment", "capture", "partial", "recurring"])("rejects %s confusion before persistence", async mismatch => {
    const f = fixture();
    switch (mismatch) {
      case "owner": f.owner.auth_subject = "victim"; break;
      case "session": f.session.id = "cs_test_other"; break;
      case "reference": f.session.client_reference_id = "victim"; break;
      case "metadata": f.session.metadata = { user_id: "victim", intent_id: intentId }; break;
      case "price": f.price.id = "price_other"; break;
      case "currency": f.payment.currency = "usd"; break;
      case "amount": f.charge.amount_captured = 1; break;
      case "livemode": f.charge.livemode = true; break;
      case "payment": f.row.payment_id = "pi_other"; break;
      case "capture": f.charge.balance_transaction.source = "ch_other"; break;
      case "partial": f.charge.amount_refunded = 100; break;
      case "recurring": f.session.mode = "subscription"; break;
    }
    expect((await POST(signed())).status).toBe(503); expect(f.rpc).not.toHaveBeenCalled();
  });
  it("an unknown session cannot claim an adult via forged metadata or reference", async () => {
    const f = fixture();
    expect((await POST(signed(notification("checkout.session.completed", { id: "cs_test_victim", object: "checkout.session", livemode: false,
      client_reference_id: intentId, metadata: { auth_subject: "subject" } })))).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled();
  });
  it.each([["failed", 204], ["canceled", 204], ["pending", 503]])("a %s try beside a full one-off refund answers %i", async (status, answer) => {
    const f = fixture(); f.charge.amount_refunded = 7900; f.charge.refunded = true;
    const real = f.fetcher.getMockImplementation()!;
    f.fetcher.mockImplementation(async (input) => new URL(String(input)).pathname === "/v1/refunds"
      ? Response.json({ object: "list", has_more: false, data: [{ ...f.refund, id: "re_other", status, created: seconds - 5 }, f.refund] }) : real(input));
    expect((await POST(signed(notification("charge.refunded", f.charge)))).status).toBe(answer);
    if (answer === 204) expect(f.rpc.mock.calls[0][1].e).toMatchObject({ kind: "refunded", occurredAt: new Date(now - 60_000).toISOString() });
    else expect(f.rpc).not.toHaveBeenCalled();
  });
  it.each(["refund.failed", "payment_intent.succeeded", "customer.subscription.created", "invoice.created"])("holds unsupported %s without lifecycle/access mutation", async type => {
    const f = fixture(); expect((await POST(signed(notification(type, { object: "subscription", id: "sub_fixture" })))).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled(); expect(f.fetcher).not.toHaveBeenCalled();
  });
  it("switching to recurring prices still reconciles one-off purchases and their refunds", async () => {
    vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_newyear");
    const f = fixture(); expect((await POST(signed())).status).toBe(204);
    Object.assign(f.charge, { amount_refunded: 7900, refunded: true });
    expect((await POST(signed(notification("charge.refunded", { object: "charge", id: "ch_fixture", livemode: false }, "evt_refund")))).status).toBe(204);
    expect(f.rpc.mock.calls.map(([, p]) => p.e.kind)).toEqual(["paid", "refunded"]);
  });
  it("a delayed event uses provider financial time, not current delivery time", async () => {
    const f = fixture(); vi.setSystemTime(now + 30 * 86400000);
    const event = notification(); const body = JSON.stringify(event); const t = Date.now() / 1000;
    const signature = `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;
    expect((await POST(signed(event, signature))).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e.occurredAt).toBe(new Date(now - 3600000).toISOString());
  });
});

describe("KW-A8B mode and historical bound-price events", () => {
  function oldPrice(f: ReturnType<typeof fixture>) {
    f.row.amount_pence = f.price.unit_amount = f.session.amount_total = f.session.amount_subtotal =
      f.item.amount_total = f.item.amount_subtotal = f.payment.amount = f.payment.amount_received =
      f.charge.amount = f.charge.amount_captured = f.charge.balance_transaction.amount = f.refund.amount = 4900;
  }
  function refundFixture(mode: "test" | "live") {
    const f = fixture(); oldPrice(f);
    vi.stubEnv("BILLING_MODE", mode); vi.stubEnv("STRIPE_SECRET_KEY", `sk_${mode}_fixture`);
    for (const obj of [f.session, f.price, f.payment, f.charge]) obj.livemode = mode === "live";
    f.row.session_id = f.session.id = `cs_${mode}_fixture`;
    f.charge.amount_refunded = 4900; f.charge.refunded = true;
    return f;
  }
  it.each(["test", "live"] as const)("%s old-price refund accepts published objects without livemode at all three boundaries", async mode => {
    const f = refundFixture(mode);
    expect(f.refund).not.toHaveProperty("livemode");
    for (const type of ["refund.created", "refund.updated", "charge.refunded"]) {
      const body = type === "charge.refunded" ? f.charge : f.refund;
      const event = { ...notification(type, body, `evt_${type.replace(/\./g, "_")}`), livemode: mode === "live" };
      expect((await POST(signed(event))).status).toBe(204);
      expect(f.rpc.mock.calls.at(-1)![1].e).toMatchObject({ kind: "refunded", amountPence: 4900, intentId });
    }
    expect(f.fetcher.mock.calls.some(([input]) => String(input).endsWith("/v1/refunds/re_fixture"))).toBe(true);
    expect(f.fetcher.mock.calls.some(([input]) => String(input).includes("/v1/refunds?charge=ch_fixture"))).toBe(true);
    // A later success delivery must project the fresh full refund, not grant again.
    const late = { ...notification("checkout.session.async_payment_succeeded", f.session, "evt_latesuccess"), livemode: mode === "live" };
    expect((await POST(signed(late))).status).toBe(204);
    expect(f.rpc.mock.calls.at(-1)![1].e.kind).toBe("refunded");
  });
  it.each(["test", "live"] as const)("%s refuses opposite-mode signed refund events before lookup or write", async mode => {
    const f = refundFixture(mode);
    const event = { ...notification("refund.created", f.refund), livemode: mode !== "live" };
    expect((await POST(signed(event))).status).toBe(400);
    expect(f.fetcher).not.toHaveBeenCalled(); expect(f.from).not.toHaveBeenCalled(); expect(f.rpc).not.toHaveBeenCalled();
  });
  const refundBoundaries = ["notification", "fetched", "listed"] as const;
  it.each(["test", "live"].flatMap(mode => refundBoundaries.map(boundary => ({ mode: mode as "test" | "live", boundary }))))(
    "$mode rejects an explicit contradictory mode on the $boundary Refund", async ({ mode, boundary }) => {
      const f = refundFixture(mode);
      const opposite = { ...f.refund, livemode: mode !== "live" };
      const fetcher = f.fetcher.getMockImplementation()!;
      if (boundary !== "notification") f.fetcher.mockImplementation(async input => {
        const path = new URL(String(input)).pathname;
        if (boundary === "fetched" && path === "/v1/refunds/re_fixture") return Response.json(opposite);
        if (boundary === "listed" && path === "/v1/refunds") return Response.json({ object: "list", has_more: false, data: [opposite] });
        return fetcher(input);
      });
      const event = { ...notification("refund.created", boundary === "notification" ? opposite : f.refund), livemode: mode === "live" };
      expect((await POST(signed(event))).status).toBe(503);
      expect(f.rpc).not.toHaveBeenCalled();
    });
  it.each(["refund id", "refund charge", "listed charge", "listed payment", "charge payment", "refund amount", "refund currency", "refund status"])(
    "refuses unrelated or inconsistent %s while retaining financial bindings", async mismatch => {
      const f = refundFixture("test");
      const fetcher = f.fetcher.getMockImplementation()!;
      if (mismatch === "refund id" || mismatch === "refund charge") f.fetcher.mockImplementation(async input => {
        if (new URL(String(input)).pathname === "/v1/refunds/re_fixture") return Response.json({ ...f.refund,
          ...(mismatch === "refund id" ? { id: "re_unrelated" } : { charge: "ch_unrelated" }) });
        return fetcher(input);
      });
      else {
        if (mismatch === "listed charge") f.refund.charge = "ch_unrelated";
        if (mismatch === "listed payment") f.refund.payment_intent = "pi_unrelated";
        if (mismatch === "charge payment") f.charge.payment_intent = "pi_unrelated";
        if (mismatch === "refund amount") f.refund.amount = 100;
        if (mismatch === "refund currency") f.refund.currency = "usd";
        if (mismatch === "refund status") f.refund.status = "pending";
      }
      const event = notification(mismatch.startsWith("listed") ? "charge.refunded" : "refund.created",
        mismatch.startsWith("listed") ? f.charge : f.refund);
      expect((await POST(signed(event))).status).toBe(503); expect(f.rpc).not.toHaveBeenCalled();
    });
  it.each(["paid", "refunded"])("accepts historical-price %s against its own intent, independent of current price", async kind => {
    const f = fixture(); oldPrice(f);
    if (kind === "refunded") { f.charge.amount_refunded = 4900; f.charge.refunded = true; }
    expect((await POST(signed())).status).toBe(204);
    expect(f.rpc.mock.calls[0][1].e).toMatchObject({ kind, amountPence: 4900, intentId });
    f.row.amount_pence = 7900;
    expect((await POST(signed())).status).toBe(503); // provider amount must match this bound row
  });
  it.each(["test", "live"] as const)("accepts %s in production and rejects opposite-mode event, object and session id", async mode => {
    const f = fixture(); vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("BILLING_MODE", mode); vi.stubEnv("STRIPE_SECRET_KEY", `sk_${mode}_fixture`);
    for (const obj of [f.session, f.price, f.payment, f.charge]) obj.livemode = mode === "live";
    f.row.session_id = f.session.id = `cs_${mode}_fixture`;
    const event = { ...notification("checkout.session.completed", f.session), livemode: mode === "live" };
    expect((await POST(signed(event))).status).toBe(204);
    f.rpc.mockClear(); f.fetcher.mockClear();
    expect((await POST(signed({ ...event, livemode: mode !== "live" }))).status).toBe(400);
    expect(f.fetcher).not.toHaveBeenCalled(); expect(f.rpc).not.toHaveBeenCalled();
    f.charge.livemode = mode !== "live";
    expect((await POST(signed(event))).status).toBe(503); expect(f.rpc).not.toHaveBeenCalled();
    f.charge.livemode = mode === "live";
    const opposite = { ...f.session, id: mode === "live" ? "cs_test_fixture" : "cs_live_fixture" };
    expect((await POST(signed({ ...event, data: { object: opposite } }))).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled();
  });
});


describe("KW-ERASE retained intent notifications", () => {
  it.each(["checkout.session.completed", "refund.created"])("records %s after identity erasure without looking up a deleted owner", async type => {
    const f = fixture();
    Object.assign(f.row, { user_id: null, auth_subject: null, erased_at: new Date(now).toISOString() });
    if (type === "refund.created") { f.charge.refunded = true; f.charge.amount_refunded = 7900; }
    expect((await POST(signed(notification(type, type === "refund.created" ? f.refund : undefined)))).status).toBe(204);
    expect(f.rpc).toHaveBeenCalledTimes(1);
    expect(f.from.mock.calls.map(([table]) => table)).toEqual(["billing_intents"]);
  });
  it("an erased marker alone cannot bypass an owner binding", async () => {
    const f = fixture();
    Object.assign(f.row, { erased_at: new Date(now).toISOString() });
    f.owner.auth_subject = "wrong-subject";
    expect((await POST(signed())).status).toBe(503);
    expect(f.rpc).not.toHaveBeenCalled();
  });
});
