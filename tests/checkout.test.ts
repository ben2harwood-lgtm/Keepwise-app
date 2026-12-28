import { claimSignedOff } from "../lib/trust/claims";
import { SUBSCRIPTION_BILLING_READY } from "../lib/account-release.mjs";
import { REMINDERS_APPROVED } from "./helpers/switch-state";
import { createHash } from "node:crypto";
import { stubSender } from "./helpers/sender-env";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buyerTag, checkoutConfig, prepareCheckout, databaseCheckoutIo, startNowWording, checkoutOpenNow, checkoutSessionExpiry, START_NOW_DECEMBER, START_NOW_JANUARY, START_NOW_VERSIONS, type CheckoutIo, type CheckoutIntent } from "../lib/checkout";
import type { SupabaseClient } from "@supabase/supabase-js";
import { offer, plans, pricing } from "../lib/pricing";
import { POST } from "../app/api/billing/checkout/route";
vi.mock("../lib/db", () => ({ getDb: vi.fn() }));
import { getDb } from "../lib/db";
import { nativeCheckoutSession, nativeTerminalUnpaid, unpaidCheckout, checkoutContext, stripeConfig, renewalSummary } from "../lib/billing/fulfilment";
vi.mock("../lib/auth/session", () => ({ getAdultSession: vi.fn(async () => ({ status: "authenticated", signedInAt: Math.floor(Date.now() / 1000), user: { id: "adult" } })) }));
import { getAdultSession } from "../lib/auth/session";
// Seller details are read once at import; these route tests open the sale gate unless a test closes it.
const sale = vi.hoisted(() => ({ open: true }));
vi.mock("../lib/legal", async importOriginal => ({ ...(await importOriginal<typeof import("../lib/legal")>()), canSell: () => sale.open }));
const adult = { id: "verified-adult", email: "ignored@example.test", hasPaidPurchase: false, isCurrent: false, isAdmin: false };
function io(): CheckoutIo {
  return { adult: vi.fn(async () => adult),
    createIntent: vi.fn(async (userId, tier) => ({ id: "server-intent", tier, plan: "family-year" as const, amountPence: checkoutConfig(tier).amountPence, currency: "GBP" as const, priceId: "price_system", sessionId: null, createdAt: new Date().toISOString() })),
    createSession: vi.fn(async (intent) => ({ id: "cs_fixture", url: "https://checkout.stripe.com/c/pay/fixture", intentId: intent.id, tier: intent.tier, amountPence: intent.amountPence, currency: intent.currency })),
    bindSession: vi.fn(async () => {}), noteStartNow: vi.fn(async () => {}),
  };
}
// KW-A9: a refusal a parent can reach is a 303 to the checkout page's plain-words view, not a bare 503 text page.
function expectRefused(response: Response) {
  expect(response.status).toBe(303); expect(response.headers.get("location")).toBe("/checkout/system?refused=1");
}
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); sale.open = true; });
describe("verified checkout handoff fixtures", () => {
  it("KW-STAGE-END: an unexpected fault lands on the checkout page's calm words, not a bare error page", async () => {
    vi.mocked(getAdultSession).mockRejectedValueOnce(Error("boom"));
    nativeEnv(); vi.stubGlobal("fetch", vi.fn());
    const response = await POST(nativePost());
    expectRefused(response); expect(await response.text()).toBe(""); expect(fetch).not.toHaveBeenCalled();
  });
  it("uses one fixed offer and refuses Payment Link/env price overrides", () => {
    vi.stubEnv("STRIPE_PAYMENT_LINK_SYSTEM", "https://evil.test");
    vi.stubEnv("NEXT_PUBLIC_PRICE_SYSTEM", "1");
    expect(checkoutConfig("system")).toMatchObject({ amountPence: 9900, available: false });
    expect(checkoutConfig("stay-current").amountPence).toBe(9900);
    expect(pricing.system).toBe(offer.systemPence / 100);
    expect(offer.cancellationTerms).toBe("pending-review");
  });
  it("uses verified adult ID and binds durable session before returning a URL", async () => {
    const store = io();
    expect(await prepareCheckout("system", store)).toContain("https://checkout.stripe.com/");
    expect(store.createIntent).toHaveBeenCalledWith(adult.id, "system", "family-year");
    expect(store.bindSession).toHaveBeenCalledWith("server-intent", "cs_fixture");
  });
  it("rejects unauthenticated, renewal without base and duplicate base before provider", async () => {
    for (const user of [null, adult, { ...adult, hasPaidPurchase: true }]) {
      const store = io(); store.adult = vi.fn(async () => user);
      await expect(prepareCheckout(user?.hasPaidPurchase ? "system" : "stay-current", store)).rejects.toThrow();
      expect(store.createSession).not.toHaveBeenCalled();
    }
  });
  it("rejects mismatched package/price/currency and unsafe session destinations", async () => {
    for (const patch of [{ tier: "stay-current" }, { amountPence: 1 }, { currency: "USD" }]) {
      const store = io(); store.createIntent = vi.fn(async () => ({ id: "i", tier: "system", plan: "family-year", amountPence: 9900, currency: "GBP", priceId: "price_system", sessionId: null, createdAt: new Date().toISOString(), ...patch })) as CheckoutIo["createIntent"];
      await expect(prepareCheckout("system", store)).rejects.toThrow();
      expect(store.createSession).not.toHaveBeenCalled();
    }
    const store = io(); store.createSession = vi.fn(async (intent) => ({ id: "cs_f", url: "https://checkout.stripe.com.evil.test/", intentId: intent.id, tier: intent.tier, amountPence: intent.amountPence, currency: intent.currency }));
    await expect(prepareCheckout("system", store)).rejects.toThrow();
    expect(store.bindSession).not.toHaveBeenCalled();
  });
  it("rejects a provider session for another intent or amount", async () => {
    for (const patch of [{ intentId: "victim" }, { amountPence: 1 }]) {
      const store = io();
      store.createSession = vi.fn(async intent => ({ id: "cs_fixture", url: "https://checkout.stripe.com/pay", intentId: intent.id, tier: intent.tier, amountPence: intent.amountPence, currency: intent.currency, ...patch }));
      await expect(prepareCheckout("system", store)).rejects.toThrow();
      expect(store.bindSession).not.toHaveBeenCalled();
    }
  });
  it("never releases an unbound session on DB failure", async () => {
    const store = io(); store.bindSession = vi.fn(async () => { throw Error("offline"); });
    await expect(prepareCheckout("system", store)).rejects.toThrow();
  });
  it("database boundary uses linked auth subject and refuses identity confusion", async () => {
    const single = vi.fn(async () => ({ data: { auth_subject: "verified-subject" }, error: null }));
    const eq = vi.fn(() => ({ single }));
    const rpc = vi.fn(async () => ({ data: { id: "intent", tier: "system", plan: "family-year", amount_pence: 9900, currency: "GBP", price_id: "price_system", user_id: adult.id, auth_subject: "verified-subject", session_id: null, created_at: new Date().toISOString(), refunded: false }, error: null }));
    const db = { from: vi.fn(() => ({ select: vi.fn(() => ({ eq })) })), rpc } as unknown as SupabaseClient;
    const store = databaseCheckoutIo(db, adult, io().createSession, "price_system");
    await expect(store.createIntent("victim", "system")).rejects.toThrow();
    expect(rpc).not.toHaveBeenCalled();
    await store.createIntent(adult.id, "system");
    expect(eq).toHaveBeenCalledWith("id", adult.id);
    expect(rpc).toHaveBeenCalledWith("kws_create_intent", { context_digest: null, subject: "verified-subject", selected_plan: "family-year", provider_price: "price_system", amount: 9900 });
    single.mockResolvedValueOnce({ data: null, error: null } as never);
    await expect(store.createIntent(adult.id, "system")).rejects.toThrow();
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("public route fails closed even for authenticated requests; rejects origin and unsigned identity", async () => {
    vi.stubEnv("APP_URL", "https://keepwise.test");
    const req = (body: string, origin = "https://keepwise.test") => new Request("https://keepwise.test/api/billing/checkout", {
      method: "POST", headers: { origin, "content-type": "application/x-www-form-urlencoded" }, body,
    });
    expectRefused(await POST(req("tier=system")));
    expect((await POST(req("tier=system", "https://evil.test"))).status).toBe(403);
    expect((await POST(req("tier=system&user_id=victim"))).status).toBe(400);
    vi.mocked(getAdultSession).mockResolvedValueOnce({ status: "absent", user: null });
    expect((await POST(req("tier=system"))).headers.get("location")).toBe("/sign-in?next=%2Fcheckout%2Fsystem");
  });
});

const INTENT_ID = "12345678-1234-4234-8234-123456789abc";
function nativeFixture() {
  const intent: CheckoutIntent = { id: INTENT_ID, tier: "system", plan: "family-year", amountPence: 9900, currency: "GBP",
    priceId: "price_system", sessionId: null, createdAt: new Date().toISOString(), providerContext: checkoutContext(stripeConfig()!, "https://keepwise.test") };
  const row = { id: intent.id, tier: intent.tier, plan: intent.plan, amount_pence: 9900, currency: "GBP", price_id: intent.priceId,
    session_id: null, created_at: intent.createdAt, provider_context: intent.providerContext, user_id: "adult", auth_subject: "subject", refunded: false };
  const price = { id: intent.priceId, object: "price", livemode: false, active: true, type: "recurring", recurring: { interval: "year", interval_count: 1, usage_type: "licensed" },
    unit_amount: 9900, currency: "gbp", billing_scheme: "per_unit", transform_quantity: null };
  const session = { id: "cs_test_fixture", object: "checkout.session", livemode: false, mode: "subscription", subscription: null,
    payment_link: null, metadata: {}, client_reference_id: INTENT_ID, amount_total: 9900, amount_subtotal: 9900, currency: "gbp",
    automatic_tax: { enabled: false }, total_details: { amount_tax: 0, amount_discount: 0, amount_shipping: 0 },
    status: "open", payment_status: "unpaid", payment_intent: null, url: "https://checkout.stripe.com/c/pay/cs_test_fixture#fixture" };
  const item = { quantity: 1, price, currency: "gbp", amount_subtotal: 9900, amount_total: 9900, amount_tax: 0, amount_discount: 0 };
  const actions: string[] = [];
  const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input); actions.push(init?.method === "POST" ? "create-provider-session" : "retrieve-provider");
    if (url.includes("/prices/")) return Response.json(price);
    if (url.includes("/line_items")) return Response.json({ object: "list", has_more: false, data: [item] });
    return Response.json(session);
  });
  const single = vi.fn(async () => ({ data: { auth_subject: "subject" }, error: null }));
  const rpc = vi.fn(async (name: string) => {
    actions.push(name);
    return { data: name === "kws_note_start_now" ? { noted: true } : row, error: null };
  });
  const db = { from: vi.fn(() => ({ select: vi.fn(() => ({ eq: vi.fn(() => ({ single })) })) })), rpc } as unknown as SupabaseClient;
  function legacy() {
    row.plan = intent.plan = null;
    Object.assign(price, { type: "one_time", recurring: null });
    session.mode = "payment";
  }
  return { intent, row, price, session, item, actions, fetcher, rpc, db, legacy };
}
function nativeEnv() {
  stubSender();
  vi.stubEnv("BILLING_MODE", "test");
  vi.stubEnv("APP_URL", "https://keepwise.test"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
  vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_system"); vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_" + "f".repeat(40)); vi.stubEnv("NODE_ENV", "test");
}
function nativePost(tier = "system", extra = `&start_now=${startNowWording().version}`, buyer: string | null = buyerTag(tier as "system" | "stay-current", { ...adult, id: "adult" })) {
  return new Request("https://keepwise.test/api/billing/checkout", { method: "POST", body: `tier=${tier}${extra}${buyer === null ? "" : `&buyer=${encodeURIComponent(buyer)}`}`, headers: {
    origin: "https://keepwise.test", "content-type": "application/x-www-form-urlencoded",
  } });
}
describe("store-reviewer accounts (Q06 J01-16)", () => {
  it("never reach Stripe, review sign-in on or off", async () => {
    nativeEnv(); vi.stubGlobal("fetch", vi.fn());
    vi.stubEnv("REVIEWER_ACTIVE_EMAIL", "review-active4821@keepwise.uk"); vi.stubEnv("REVIEWER_NONE_EMAIL", "review-none4821@keepwise.uk");
    for (const [email, signIn] of [["review-active4821@keepwise.uk", "1"], ["Review-None4821@KeepWise.uk", ""], ["review-none4821@keepwise.uk", "1"]]) {
      vi.stubEnv("REVIEWER_SIGN_IN", signIn);
      vi.mocked(getAdultSession).mockResolvedValueOnce({ status: "authenticated", signedInAt: Math.floor(Date.now() / 1000),
        user: { id: "adult", email } } as never);
      expectRefused(await POST(nativePost()));
    }
    expect(getDb).not.toHaveBeenCalled(); expect(fetch).not.toHaveBeenCalled();
  });
});
describe("native test-mode checkout route and REST adapter (no network)", () => {
  it.each([
    ["family-year", 9900, "year", "STRIPE_PRICE_SYSTEM"],
    ["family-month", 1100, "month", "STRIPE_PRICE_MONTH"],
    ["plus-year", 19900, "year", "STRIPE_PRICE_PLUS_YEAR"],
  ] as const)("takes %s from form to stored intent and provider", async (plan, amount, interval, setting) => {
    nativeEnv(); const f = nativeFixture();
    vi.stubEnv("PLUS_ON_SALE", "1");
    vi.stubEnv(setting, "price_selected");
    f.row.plan = plan;
    f.row.price_id = f.price.id = "price_selected";
    f.price.recurring.interval = interval;
    f.row.amount_pence = f.price.unit_amount = f.item.amount_total = f.item.amount_subtotal = amount;
    f.session.amount_subtotal = f.session.amount_total = amount;
    vi.mocked(getDb).mockReturnValue(f.db); vi.stubGlobal("fetch", f.fetcher);
    const wording = startNowWording(new Date(), plan).version;
    const req = () => nativePost("system", `&plan=${plan}&start_now=${wording}`);
    const other = startNowWording(new Date(), plan === "family-year" ? "family-month" : "family-year");
    expect((await POST(nativePost("system", `&plan=${plan}&start_now=${other.version}`))).headers.get("location")).toContain("refused=changed");
    expect(f.rpc).not.toHaveBeenCalled();
    expect(f.fetcher).not.toHaveBeenCalled();
    expect((await POST(req())).headers.get("location")).toBe(f.session.url);
    expect(f.rpc).toHaveBeenCalledWith("kws_note_start_now", { intent: INTENT_ID, wording });
    expect(f.rpc).toHaveBeenCalledWith("kws_create_intent", expect.objectContaining({ selected_plan: plan, amount, provider_price: "price_selected" }));
    f.fetcher.mockClear();
    f.row.plan = plan === "plus-year" ? "family-year" : "plus-year";
    expect((await POST(req())).headers.get("location")).toContain("refused=1");
    expect(f.fetcher).not.toHaveBeenCalled();
  });
  it.each([["0", "two-tier"], ["1", "family-only"]])("rejects hidden Plus before reading the account (%s, %s)", async (flag, variant) => {
    nativeEnv();
    vi.stubEnv("PLUS_ON_SALE", flag);
    vi.stubEnv("PRICING_VARIANT", variant);
    vi.stubEnv("STRIPE_PRICE_PLUS_YEAR", "price_plus");
    vi.mocked(getAdultSession).mockClear();
    const now = new Date();
    const version = startNowWording(now, "plus-year").version;
    const response = await POST(nativePost("system", `&plan=plus-year&start_now=${version}`));
    expect(response.status).toBe(400);
    expect(getAdultSession).not.toHaveBeenCalled();
    const adapter = io();
    await expect(prepareCheckout("system", adapter, version, now, "plus-year")).rejects.toThrow("checkout_denied");
    expect(adapter.adult).not.toHaveBeenCalled();
  });
  it.each(["plus-month", "founding", "constructor", "family-year&plan=plus-year"])("refuses invalid or ambiguous plan %s", async plan => {
    nativeEnv(); const f = nativeFixture(); vi.mocked(getDb).mockReturnValue(f.db);
    expect((await POST(nativePost("system", `&plan=${plan}&start_now=${startNowWording().version}`))).status).toBe(400);
    expect(f.rpc).not.toHaveBeenCalled();
  });
  it.each(["c", "g"])("configured route binds the session before returning Stripe's /%s/pay redirect", async prefix => {
    nativeEnv(); const f = nativeFixture();
    f.session.url = `https://checkout.stripe.com/${prefix}/pay/${f.session.id}#fixture`;
    vi.mocked(getDb).mockReturnValue(f.db); vi.stubGlobal("fetch", f.fetcher);
    const response = await POST(nativePost());
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(f.session.url);
    expect(f.actions[f.actions.length - 1]).toBe("kw005_bind_session");
    // The express request is on file before Stripe is reached.
    expect(f.actions.indexOf("kws_note_start_now")).toBeGreaterThan(-1);
    expect(f.actions.indexOf("kws_note_start_now")).toBeLessThan(f.actions.indexOf("create-provider-session"));
    expect(f.rpc).toHaveBeenCalledWith("kws_note_start_now", { intent: INTENT_ID, wording: startNowWording().version });
    expect(f.rpc).toHaveBeenCalledWith("kws_create_intent", { context_digest: f.intent.providerContext, subject: "subject", selected_plan: "family-year", provider_price: "price_system", amount: 9900 });
    const create = f.fetcher.mock.calls.find(([, init]) => init?.method === "POST")!;
    expect(new Headers(create[1]?.headers).get("Idempotency-Key")).toBe(INTENT_ID);
    const body = new URLSearchParams(String(create[1]?.body));
    expect(body.get("client_reference_id")).toBe(INTENT_ID);
    expect(body.get("line_items[0][price]")).toBe("price_system");
    expect(body.get("mode")).toBe("subscription");
    expect(body.get("success_url")).toBe("https://keepwise.test/library?checkout=returned");
    expect(body.has("customer_email")).toBe(false); expect(String(create[1]?.body)).not.toContain("subject");
  });
  it("keeps gift checkout separate and uses only one-off Stripe terms even with the founding coupon set", async () => {
    nativeEnv(); const f = nativeFixture();
    vi.stubEnv("STRIPE_COUPON_FOUNDING", "founding");
    expect((await POST(nativePost("gift"))).status).toBe(400);
    await expect(prepareCheckout("gift", io())).rejects.toThrow("checkout_denied");
    f.legacy();
    const gift = { ...f.intent, tier: "gift" as const, priceId: "price_gift", amountPence: checkoutConfig("gift").amountPence };
    expect(gift.amountPence).toBe(9900);
    f.price.id = gift.priceId;
    f.price.unit_amount = f.session.amount_total = f.session.amount_subtotal = f.item.amount_total = f.item.amount_subtotal = gift.amountPence;
    const create = nativeCheckoutSession(stripeConfig()!, "https://keepwise.test", f.fetcher);
    await create(gift);
    const body = new URLSearchParams(String(f.fetcher.mock.calls.find(([, init]) => init?.method === "POST")![1]?.body));
    expect(body.get("mode")).toBe("payment");
    expect(body.get("line_items[0][price]")).toBe(gift.priceId);
    expect(body.get("custom_text[submit][message]")).toContain("You can’t download or use the code until the 14-day refund window and any longer cancellation period have ended.");
    expect(body.get("custom_text[submit][message]")).toContain("The gift doesn’t renew. Any existing subscription continues separately.");
    expect(body.has("discounts[0][coupon]")).toBe(false);
    expect(body.get("success_url")).toBe("https://keepwise.test/gift?result=returned");
    f.session.mode = "subscription";
    await expect(create(gift)).rejects.toThrow("stripe_session");
  });

  it.each([
    ["the kws_start_requests table is missing", { data: null, error: { code: "42P01", message: 'relation "kws_start_requests" does not exist' } }],
    ["the start request is unconfirmed", { data: null, error: null }],
    ["the start request was not recorded", { data: { noted: false }, error: null }],
  ] as const)("refuses checkout before contacting Stripe when %s", async (_, result) => {
    nativeEnv(); const f = nativeFixture();
    const rpc = vi.fn(async (name: string) => name === "kws_note_start_now" ? result : f.rpc(name));
    vi.mocked(getDb).mockReturnValue({ ...f.db, rpc } as unknown as SupabaseClient);
    vi.stubGlobal("fetch", f.fetcher);

    expectRefused(await POST(nativePost()));
    expect(rpc).toHaveBeenCalledWith("kws_note_start_now", { intent: INTENT_ID, wording: startNowWording().version });
    expect(rpc.mock.calls.map(([name]) => name)).toEqual(["kws_create_intent", "kws_note_start_now"]);
    expect(f.fetcher).not.toHaveBeenCalled();
  });
  it("uses the payment-mode renewal package only for an adult with paid base", async () => {
    nativeEnv(); const f = nativeFixture();
    vi.stubEnv("STRIPE_PRICE_MEMBERSHIP", "price_renewal");
    f.legacy(); f.row.tier = "stay-current"; f.row.amount_pence = 9900; f.row.price_id = "price_renewal";
    f.price.id = "price_renewal"; f.price.unit_amount = 9900;
    f.session.amount_total = 9900; f.session.amount_subtotal = 9900;
    f.item.amount_total = 9900; f.item.amount_subtotal = 9900;
    vi.mocked(getAdultSession).mockResolvedValueOnce({ status: "authenticated", signedInAt: Math.floor(Date.now() / 1000), expiresAt: Date.now() / 1000 + 600,
      user: { ...adult, id: "adult", hasPaidPurchase: true } });
    vi.mocked(getDb).mockReturnValue(f.db); vi.stubGlobal("fetch", f.fetcher);
    expect((await POST(nativePost("stay-current"))).status).toBe(303);
    expect(f.rpc).toHaveBeenCalledWith("kwa8b_create_intent", { context_digest: f.intent.providerContext, subject: "subject", package: "stay-current", provider_price: "price_renewal", amount: 9900 });
    const body = new URLSearchParams(String(f.fetcher.mock.calls.find(([, init]) => init?.method === "POST")![1]?.body));
    expect(body.get("line_items[0][price]")).toBe("price_renewal"); expect(body.get("mode")).toBe("payment");
  });
  it.each([Math.floor(Date.now() / 1000) - 3601, undefined])("asks for a new code before paying when the last one was %s", async signedInAt => {
    nativeEnv(); const f = nativeFixture(); vi.mocked(getDb).mockReturnValue(f.db); vi.stubGlobal("fetch", f.fetcher);
    vi.mocked(getAdultSession).mockResolvedValueOnce({ status: "authenticated", signedInAt, expiresAt: Date.now() / 1000 + 600, user: { ...adult, id: "adult" } });
    expect((await POST(nativePost())).headers.get("location")).toBe("/sign-in?reason=pay&next=%2Fcheckout%2Fsystem");
    expect(f.rpc).not.toHaveBeenCalled(); expect(f.fetcher).not.toHaveBeenCalled();
  });
  it("retries create/bind failure with same provider idempotency key and never redirects before bind", async () => {
    nativeEnv(); const f = nativeFixture(); vi.mocked(getDb).mockReturnValue(f.db); vi.stubGlobal("fetch", f.fetcher);
    const original = f.rpc.getMockImplementation()!;
    f.rpc.mockImplementationOnce(original).mockImplementationOnce(original) // create intent, record the start-now request
      .mockImplementationOnce(async () => ({ data: f.row, error: { message: "bind failed" } } as never));
    expectRefused(await POST(nativePost()));
    expect((await POST(nativePost())).status).toBe(303);
    const creates = f.fetcher.mock.calls.filter(([, init]) => init?.method === "POST");
    expect(creates).toHaveLength(2);
    expect(creates.map(([, init]) => new Headers(init?.headers).get("Idempotency-Key"))).toEqual([INTENT_ID, INTENT_ID]);
    expect(creates[0][1]?.body).toBe(creates[1][1]?.body);
  });
  it("reuses a bound session via GET, and holds stale unbound intents past provider idempotency retention", async () => {
    nativeEnv(); const f = nativeFixture(); const config = stripeConfig()!;
    await nativeCheckoutSession(config, "https://keepwise.test", f.fetcher)({ ...f.intent, sessionId: f.session.id });
    expect(f.fetcher.mock.calls.every(([, init]) => init?.method === "GET")).toBe(true);
    f.fetcher.mockClear();
    await expect(nativeCheckoutSession(config, "https://keepwise.test", f.fetcher)({ ...f.intent,
      createdAt: new Date(Date.now() - 24 * 3600000).toISOString() })).rejects.toThrow();
    expect(f.fetcher).not.toHaveBeenCalled();
  });
  it("holds unbound intents from the previous Stripe request format and reads existing bound sessions", async () => {
    nativeEnv();
    const f = nativeFixture();
    const config = stripeConfig()!;
    const origin = "https://keepwise.test";
    const providerContext = createHash("sha256")
      .update(JSON.stringify(["kwa8b-return-marker-v1", config.mode, origin])).digest("hex");
    const createSession = nativeCheckoutSession(config, origin, f.fetcher);

    await expect(createSession({ ...f.intent, providerContext })).rejects.toThrow("stripe_recovery_required");
    expect(f.fetcher).not.toHaveBeenCalled();

    await expect(createSession({ ...f.intent, providerContext, sessionId: f.session.id })).resolves.toMatchObject({ id: f.session.id });
    expect(f.fetcher).toHaveBeenCalledTimes(2);
    expect(f.fetcher.mock.calls.every(([, init]) => init?.method === "GET")).toBe(true);
  });
  it.each([{ mode: "payment" }, { livemode: true }, { client_reference_id: "victim" }, { id: "cs_live_bad" },
    { currency: "usd" }, { amount_total: 1 }, { url: "https://evil.test/" },
    { url: "https://checkout.stripe.com/c/pay/cs_test_other" },
    { url: "https://checkout.stripe.com/g/pay/cs_test_other" },
    { url: "https://checkout.stripe.com/x/pay/cs_test_fixture" }])("rejects native session mismatch %j", async patch => {
    nativeEnv(); const f = nativeFixture(); Object.assign(f.session, patch);
    await expect(nativeCheckoutSession(stripeConfig()!, "https://keepwise.test", f.fetcher)(f.intent)).rejects.toThrow();
  });
  it("rejects incomplete recurring terms before checkout creation", async () => {
    nativeEnv(); const f = nativeFixture(); f.price.recurring = { interval: "year" } as never;
    await expect(nativeCheckoutSession(stripeConfig()!, "https://keepwise.test", f.fetcher)(f.intent)).rejects.toThrow();
    expect(f.fetcher.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);
  });
  it("refuses a mismatched key and permits explicit test mode in production", async () => {
    nativeEnv(); const f = nativeFixture(); vi.stubGlobal("fetch", f.fetcher);
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture"); expectRefused(await POST(nativePost()));
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture"); vi.stubEnv("NODE_ENV", "production");
    vi.mocked(getDb).mockReturnValue(f.db);
    expect((await POST(nativePost())).status).toBe(303);
  });
});

describe("live checkout waits for subscription billing", () => {
  it("a complete live configuration is refused before any intent or provider call", async () => {
    nativeEnv(); vi.stubEnv("NODE_ENV", "production"); vi.stubEnv("BILLING_MODE", "live"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture");
    // The fixture is made after the live settings, so its intent carries the live provider context (checkoutContext).
    const f = nativeFixture(); vi.stubGlobal("fetch", f.fetcher);
    vi.mocked(getDb).mockReturnValue(f.db);
    expect(stripeConfig()?.mode).toBe("live");
    if (SUBSCRIPTION_BILLING_READY) {
      // Live keys answer with live objects (the product refuses a mode mismatch, lib/billing/fulfilment.ts), on a live session id.
      Object.assign(f.price, { livemode: true });
      Object.assign(f.session, { livemode: true, id: "cs_live_fixture", url: "https://checkout.stripe.com/c/pay/cs_live_fixture#fixture" });
      // Ready: the same full outcome as a configured test-mode checkout. The start-now request is noted before Stripe is
      // reached, the session is bound last, and the buyer goes to Stripe's own page.
      const response = await POST(nativePost());
      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toBe(f.session.url);
      expect(f.actions[0]).toBe("kws_create_intent");
      expect(f.actions.indexOf("kws_note_start_now")).toBeGreaterThan(-1);
      expect(f.actions.indexOf("kws_note_start_now")).toBeLessThan(f.actions.indexOf("create-provider-session"));
      expect(f.actions[f.actions.length - 1]).toBe("kw005_bind_session");
      return;
    }
    expectRefused(await POST(nativePost()));
    expect(vi.mocked(f.db.rpc)).not.toHaveBeenCalled();
    expect(f.fetcher).not.toHaveBeenCalled();
  });
});

describe("KW-A8B mode and price-transition fixtures", () => {
  it.each(["", "off", "invalid"])("mode %s is off even with otherwise complete configuration", async mode => {
    nativeEnv(); vi.stubEnv("BILLING_MODE", mode); const f = nativeFixtureForOff();
    vi.stubGlobal("fetch", f);
    expect(stripeConfig()).toBeNull();
    expectRefused(await POST(nativePost()));
    expect(f).not.toHaveBeenCalled();
  });
  it.each(["test", "live"] as const)("validates %s configuration and works in production with fixture fetch", async mode => {
    nativeEnv(); const f = nativeFixture();
    vi.stubEnv("NODE_ENV", "production"); vi.stubEnv("BILLING_MODE", mode);
    vi.stubEnv("STRIPE_SECRET_KEY", `sk_${mode}_fixture`);
    f.intent.providerContext = checkoutContext(stripeConfig()!, "https://keepwise.test");
    f.session.id = `cs_${mode}_fixture`; f.session.url = `https://checkout.stripe.com/c/pay/${f.session.id}`;
    f.session.livemode = f.price.livemode = mode === "live";
    expect((await nativeCheckoutSession(stripeConfig()!, "https://keepwise.test", f.fetcher)(f.intent)).id).toBe(f.session.id);
    f.session.id = mode === "live" ? "cs_test_other" : "cs_live_other";
    await expect(nativeCheckoutSession(stripeConfig()!, "https://keepwise.test", f.fetcher)(f.intent)).rejects.toThrow();
    f.session.id = `cs_${mode}_fixture`; f.price.livemode = mode !== "live";
    await expect(nativeCheckoutSession(stripeConfig()!, "https://keepwise.test", f.fetcher)(f.intent)).rejects.toThrow("stripe_mode");
    f.price.livemode = mode === "live"; f.session.livemode = mode !== "live";
    await expect(nativeCheckoutSession(stripeConfig()!, "https://keepwise.test", f.fetcher)(f.intent)).rejects.toThrow("stripe_mode");
    vi.stubEnv("STRIPE_SECRET_KEY", mode === "live" ? "sk_test_fixture" : "sk_live_fixture");
    expect(stripeConfig()).toBeNull();
  });
  it("requires the webhook secret but no price; permits restricted live keys only in live mode", () => {
    nativeEnv(); vi.stubEnv("BILLING_MODE", "live"); vi.stubEnv("STRIPE_SECRET_KEY", "rk_live_fixture");
    expect(stripeConfig()?.mode).toBe("live");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", ""); expect(stripeConfig()).toBeNull();
    // Selling needs a price (lib/billing/available.ts). Cancelling, refunds and events for past payments do not.
    nativeEnv(); vi.stubEnv("STRIPE_PRICE_SYSTEM", ""); expect(stripeConfig()?.mode).toBe("test");
    nativeEnv(); vi.stubEnv("STRIPE_SECRET_KEY", "rk_test_fixture"); expect(stripeConfig()).toBeNull();
  });
  it("only terminal unpaid state can retire an old-price session; late-paid and still-open sessions hold", async () => {
    nativeEnv(); const f = nativeFixture();
    f.legacy();
    f.intent.amountPence = f.price.unit_amount = f.session.amount_total = f.session.amount_subtotal = f.item.amount_total = f.item.amount_subtotal = 4900;
    const terminal = nativeTerminalUnpaid(stripeConfig()!, "https://keepwise.test", f.fetcher);
    await expect(terminal({ ...f.intent, sessionId: f.session.id })).rejects.toThrow("intent_recovery_required");
    f.session.status = "complete"; f.session.payment_status = "paid";
    await expect(terminal({ ...f.intent, sessionId: f.session.id })).rejects.toThrow("intent_recovery_required");
    f.session.status = "expired"; f.session.payment_status = "unpaid";
    expect(await terminal({ ...f.intent, sessionId: f.session.id })).toBe(f.session.id);
    expect(f.fetcher.mock.calls.every(([, init]) => init?.method === "GET" && init.body === undefined)).toBe(true);
    f.session.payment_intent = "pi_fixture" as never;
    const payment = { object: "payment_intent", id: "pi_fixture", livemode: false, status: "requires_payment_method", amount_received: 0, amount: 4900, currency: "gbp" };
    const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => String(input).includes("/payment_intents/") ? Response.json(payment) : f.fetcher(input, init));
    const withPayment = nativeTerminalUnpaid(stripeConfig()!, "https://keepwise.test", fetcher);
    await expect(withPayment({ ...f.intent, sessionId: f.session.id })).rejects.toThrow("intent_recovery_required");
    payment.status = "canceled";
    expect(await withPayment({ ...f.intent, sessionId: f.session.id })).toBe(f.session.id);
    payment.amount_received = 4900;
    await expect(withPayment({ ...f.intent, sessionId: f.session.id })).rejects.toThrow();
    expect(fetcher.mock.calls.every(([, init]) => init?.method === "GET" && init.body === undefined)).toBe(true);
  });
  it("a subscription checkout ends only when its own first bill was voided with nothing paid", async () => {
    const at = (invoice: Record<string, unknown>) => unpaidCheckout({ status: "complete", payment_status: "unpaid", mode: "subscription",
      subscription: "sub_a", invoice: "in_a" }, 9900, stripeConfig()!, async () => Response.json({ object: "invoice", id: "in_a", livemode: false,
      billing_reason: "subscription_create", currency: "gbp", amount_due: 9900, amount_paid: 0, status: "void",
      parent: { type: "subscription_details", subscription_details: { subscription: "sub_a" } }, ...invoice }));
    nativeEnv();
    expect(await at({})).toBe("over"); expect(await at({ status: "paid" })).toBe("paid");
    for (const wrong of [{ amount_paid: 1 }, { amount_due: 1100 }, { currency: "eur" }, { billing_reason: "subscription_cycle" },
      { parent: { type: "subscription_details", subscription_details: { subscription: "sub_b" } } }]) expect(await at(wrong)).toBe("unclear");
  });
  it("refuses a form another adult left open, or one with no buyer, before anything is written", async () => {
    nativeEnv(); const f = nativeFixture(); vi.mocked(getDb).mockReturnValue(f.db); vi.stubGlobal("fetch", f.fetcher);
    try {
      for (const buyer of [null, "", buyerTag("system", { ...adult, id: "someone-else" }), buyerTag("stay-current", { ...adult, id: "adult" })]) {
        const response = await POST(nativePost("system", undefined, buyer));
        expect(response.headers.get("location")).toBe("/checkout/system?refused=1");
      }
      expect(f.rpc).not.toHaveBeenCalled(); expect(f.fetcher).not.toHaveBeenCalled();
    } finally { vi.unstubAllGlobals(); }
    // A renewal form also stops matching once the membership it would extend has changed.
    const ends = (accessEndsAt: string) => buyerTag("stay-current", { ...adult, accessEndsAt });
    expect(ends("2027-01-01T00:00:00Z")).not.toBe(ends("2028-01-01T00:00:00Z"));
  });
  it("bound old-price retirement uses GET only and preserves its binding before allocating today's price", async () => {
    nativeEnv(); const f = nativeFixture();
    const old = { ...f.row, amount_pence: 4900, price_id: "price_old", session_id: f.session.id };
    f.price.id = "price_old"; f.price.unit_amount = 4900;
    f.session.amount_total = f.session.amount_subtotal = f.item.amount_total = f.item.amount_subtotal = 4900;
    f.session.status = "expired";
    const rpc = vi.fn(async (name: string) => {
      f.actions.push(name);
      return { data: name === "kws_create_intent" && rpc.mock.calls.filter(([n]) => n === name).length === 1 ? old : f.row, error: null };
    });
    const db = { ...f.db, rpc } as unknown as SupabaseClient;
    const store = databaseCheckoutIo(db, { ...adult, id: "adult" }, io().createSession, "price_system",
      nativeTerminalUnpaid(stripeConfig()!, "https://keepwise.test", f.fetcher), f.intent.providerContext!);
    expect((await store.createIntent("adult", "system")).amountPence).toBe(9900);
    expect(rpc.mock.calls.map(([name]) => name)).toEqual(["kws_create_intent", "kwa8b_retire_intent", "kws_create_intent"]);
    expect(rpc).toHaveBeenCalledWith("kwa8b_retire_intent", { intent: INTENT_ID, provider_session: f.session.id });
    expect(f.fetcher.mock.calls).toHaveLength(2); // session and its line items
    expect(f.fetcher.mock.calls.every(([, init]) => init?.method === "GET" && init.body === undefined)).toBe(true);
  });
  it("current-context unbound old-price intents cannot request a provider session, bind, retire or allocate again", async () => {
    nativeEnv(); const f = nativeFixture();
    const old = { ...f.row, amount_pence: 4900, price_id: "price_old" };
    const terminal = vi.fn(nativeTerminalUnpaid(stripeConfig()!, "https://keepwise.test", f.fetcher));
    // This context would allow ordinary same-price idempotent creation retry.
    expect(f.intent.providerContext).toBe(checkoutContext(stripeConfig()!, "https://keepwise.test"));
    await expect(terminal({ ...f.intent, amountPence: 4900, priceId: "price_old" })).rejects.toThrow("intent_recovery_required");
    expect(f.fetcher).not.toHaveBeenCalled(); terminal.mockClear();
    f.rpc.mockResolvedValue({ data: old, error: null });
    const createSession = io().createSession;
    const store = databaseCheckoutIo(f.db, { ...adult, id: "adult" }, createSession, "price_system", terminal, f.intent.providerContext!);
    await expect(prepareCheckout("system", store)).rejects.toThrow("intent_recovery_required");
    expect(terminal).not.toHaveBeenCalled(); expect(f.fetcher).not.toHaveBeenCalled();
    expect(createSession).not.toHaveBeenCalled();
    expect(f.rpc.mock.calls.map(([name]) => name)).toEqual(["kws_create_intent"]); // reads original intent; no second allocation
  });
  it.each([["another price after 16 minutes", { amount_pence: 4900 }, 16 * 60_000, true], ["the same offer after 24 hours", {}, 24 * 3_600_000, true],
    ["the same offer after an hour", {}, 3_600_000, false]] as const)("starts afresh for a checkout that never reached Stripe: %s", async (_, over, age, fresh) => {
    nativeEnv(); const f = nativeFixture();
    const old = { ...f.row, ...over, id: "stuck", session_id: null, created_at: new Date(Date.now() - age).toISOString() };
    let retired = false;
    const rpc = vi.fn(async (name: string) => {
      if (name === "kws_retire_unstarted") retired = true;
      return { data: retired ? f.row : old, error: null };
    });
    const store = databaseCheckoutIo({ ...f.db, rpc } as unknown as SupabaseClient, { ...adult, id: "adult" }, io().createSession, "price_system",
      nativeTerminalUnpaid(stripeConfig()!, "https://keepwise.test", f.fetcher), f.intent.providerContext!);
    expect((await store.createIntent("adult", "system")).id).toBe(fresh ? f.row.id : "stuck");
    expect(retired).toBe(fresh); expect(f.fetcher).not.toHaveBeenCalled();
  });
  it("refuses a terminal result different from the existing binding without re-binding, retiring or allocating again", async () => {
    nativeEnv(); const f = nativeFixture();
    const old = { ...f.row, amount_pence: 4900, price_id: "price_old", session_id: f.session.id };
    const rpc = vi.fn(async (name: string) => ({ data: old, error: null }));
    const db = { ...f.db, rpc } as unknown as SupabaseClient;
    const terminal = vi.fn(async () => "cs_test_other");
    const store = databaseCheckoutIo(db, { ...adult, id: "adult" }, io().createSession, "price_system", terminal, f.intent.providerContext!);
    await expect(store.createIntent("adult", "system")).rejects.toThrow("intent_recovery_required");
    expect(f.fetcher).not.toHaveBeenCalled();
    expect(rpc.mock.calls.map(([name]) => name)).toEqual(["kws_create_intent"]);
  });
  it("never requests a provider for any unbound terminal check, and holds failed bound retrieval", async () => {
    nativeEnv(); const f = nativeFixture();
    const terminal = nativeTerminalUnpaid(stripeConfig()!, "https://keepwise.test", f.fetcher);
    for (const patch of [{}, { providerContext: null }, { providerContext: "f".repeat(64) },
      { createdAt: new Date(Date.now() - 24 * 3600000).toISOString() }]) {
      await expect(terminal({ ...f.intent, ...patch })).rejects.toThrow("intent_recovery_required");
    }
    await expect(nativeTerminalUnpaid(stripeConfig()!, "https://changed.test", f.fetcher)(f.intent)).rejects.toThrow("intent_recovery_required");
    vi.stubEnv("BILLING_MODE", "live"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture");
    await expect(nativeTerminalUnpaid(stripeConfig()!, "https://keepwise.test", f.fetcher)(f.intent)).rejects.toThrow("intent_recovery_required");
    expect(f.fetcher).not.toHaveBeenCalled();
    nativeEnv(); f.fetcher.mockRejectedValueOnce(Error("ambiguous network outcome"));
    await expect(terminal({ ...f.intent, sessionId: f.session.id })).rejects.toThrow("ambiguous network outcome");
    expect(f.fetcher.mock.calls).toHaveLength(1);
    expect(f.fetcher.mock.calls[0][1]?.method).toBe("GET");
  });
});
describe("changing plan during subscription checkout", () => {
  function switchPlan(onExpire?: (session: ReturnType<typeof nativeFixture>["session"]) => Response) {
    nativeEnv(); vi.stubEnv("PLUS_ON_SALE", "1"); vi.stubEnv("STRIPE_PRICE_PLUS_YEAR", "price_plus");
    const old = nativeFixture(), next = nativeFixture();
    const id = "87654321-4321-4321-8321-cba987654321";
    Object.assign(old.row, { session_id: old.session.id });
    Object.assign(next.row, { id, plan: "plus-year", price_id: "price_plus", amount_pence: 19900 });
    Object.assign(next.session, { id: "cs_test_plus", client_reference_id: id, amount_total: 19900, amount_subtotal: 19900,
      url: "https://checkout.stripe.com/c/pay/cs_test_plus" });
    Object.assign(next.price, { id: "price_plus", unit_amount: 19900 });
    next.item.amount_total = next.item.amount_subtotal = 19900;
    const actions: string[] = [];
    let retired = false;
    const rpc = vi.fn(async (name: string) => {
      actions.push(name);
      if (name === "kwa8b_retire_intent") retired = true;
      return (retired ? next : old).rpc(name);
    });
    vi.mocked(getDb).mockReturnValue({ ...old.db, rpc } as unknown as SupabaseClient);
    vi.stubGlobal("fetch", async (input: string, init: RequestInit) => {
      const path = new URL(input).pathname;
      actions.push(init.method + " " + path);
      if (path === "/v1/checkout/sessions/cs_test_fixture/expire" && init.method === "POST") {
        if (onExpire) return onExpire(old.session);
        old.session.status = "expired";
        return Response.json(old.session);
      }
      return (retired ? next : old).fetcher(input, init);
    });
    const submit = () => POST(nativePost("system", `&plan=plus-year&start_now=${startNowWording(new Date(), "plus-year").version}`));
    return { old, next, submit, rpc, actions };
  }
  it("requires the new interval before replacing an unpaid monthly session with Plus", async () => {
    const { old, next, submit, actions } = switchPlan();
    Object.assign(old.row, { plan: "family-month", amount_pence: 1100 });
    old.price.recurring.interval = "month";
    old.price.unit_amount = old.item.amount_total = old.item.amount_subtotal = 1100;
    old.session.amount_total = old.session.amount_subtotal = 1100;
    expect((await submit()).headers.get("location")).toContain("refused=1");
    expect(actions).toEqual(["kws_create_intent"]);
    const confirm = (interval: string) => POST(nativePost("system", `&plan=plus-year&interval=${interval}&start_now=${startNowWording(new Date(), "plus-year").version}`));
    expect((await confirm("month")).status).toBe(400);
    expect((await confirm("year&interval=month")).status).toBe(400);
    expect((await confirm("year")).headers.get("location")).toBe(next.session.url);
    expect(actions.indexOf("kwa8b_retire_intent")).toBeLessThan(actions.indexOf("kws_note_start_now"));
  });
  it("expires and verifies the open unpaid session before allocating the new plan", async () => {
    const { next, submit, rpc, actions } = switchPlan();
    expect((await submit()).headers.get("location")).toBe(next.session.url);
    expect(actions).toEqual(["kws_create_intent", "GET /v1/checkout/sessions/cs_test_fixture",
      "GET /v1/checkout/sessions/cs_test_fixture/line_items", "POST /v1/checkout/sessions/cs_test_fixture/expire",
      "GET /v1/checkout/sessions/cs_test_fixture", "GET /v1/checkout/sessions/cs_test_fixture/line_items",
      "kwa8b_retire_intent", "kws_create_intent", "kws_note_start_now", "GET /v1/prices/price_plus",
      "POST /v1/checkout/sessions", "GET /v1/checkout/sessions/cs_test_plus/line_items", "kw005_bind_session"]);
    expect(rpc).toHaveBeenCalledWith("kwa8b_retire_intent", { intent: INTENT_ID, provider_session: "cs_test_fixture" });
    expect(rpc).toHaveBeenCalledWith("kw005_bind_session", { intent: next.row.id, provider_session: next.session.id });
  });
  it.each([{ status: "complete", payment_status: "paid" }, { status: "complete", payment_status: "unpaid" },
    { payment_intent: "pi_processing" }, { subscription: "sub_pending" }, { invoice: "in_pending" },
    { status: "expired", invoice: "in_pending" }, { client_reference_id: "other" }])
  ("never expires or replaces a paid, in-flight or mismatched checkout %j", async patch => {
    const { old, submit, rpc, actions } = switchPlan();
    Object.assign(old.session, patch);
    expect((await submit()).headers.get("location")).toContain("refused=1");
    expect(actions.some(a => a.startsWith("POST"))).toBe(false);
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("holds a locally paid intent even if Stripe would report an open session", async () => {
    const { old, submit, actions } = switchPlan();
    Object.assign(old.row, { paid_at: new Date().toISOString() });
    expect((await submit()).headers.get("location")).toContain("refused=1");
    expect(actions).toEqual(["kws_create_intent"]);
  });
  it("refuses replacement when a fresh read contradicts the expiry response", async () => {
    const { submit, rpc } = switchPlan(session => {
      const expired = Response.json({ ...session, status: "expired" });
      Object.assign(session, { status: "complete", payment_status: "paid", subscription: "sub_paid" });
      return expired;
    });
    expect((await submit()).headers.get("location")).toContain("refused=1");
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it.each([{ status: "open" }, { status: "complete", payment_status: "paid" }, { status: "complete", subscription: "sub_pending" }])
  ("never replaces a checkout when expiry races with payment or fails %j", async patch => {
    const { submit, rpc, actions } = switchPlan(session => Response.json(Object.assign(session, patch)));
    expect((await submit()).headers.get("location")).toContain("refused=1");
    expect(actions).toContain("POST /v1/checkout/sessions/cs_test_fixture/expire");
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});
describe("KW-A8C abandoned checkout at today's price", () => {
  const FRESH_ID = "87654321-4321-4321-8321-cba987654321";
  function abandoned() {
    nativeEnv(); const f = nativeFixture();
    const bound = { ...f.row, session_id: f.session.id };
    const fresh = { ...f.row, id: FRESH_ID };
    f.session.status = "expired";
    const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      if (init?.method === "POST") {
        const body = new URLSearchParams(String(init.body));
        expect(body.get("client_reference_id")).toBe(FRESH_ID);
        Object.assign(f.session, { id: "cs_test_fresh", client_reference_id: FRESH_ID, status: "open",
          url: "https://checkout.stripe.com/c/pay/cs_test_fresh" });
      }
      return f.fetcher(input, init);
    });
    let retired = false;
    const rpc = vi.fn(async (name: string) => {
      if (name === "kws_note_start_now") return f.rpc(name);
      f.actions.push(name); if (name === "kwa8b_retire_intent") retired = true;
      return { data: retired ? fresh : bound, error: null };
    });
    vi.mocked(getDb).mockReturnValue({ ...f.db, rpc } as unknown as SupabaseClient); vi.stubGlobal("fetch", fetcher);
    return { f, fetcher, rpc, bound };
  }
  it("stamps the offer in the stored context even when only the plan description changes", () => {
    nativeEnv();
    const context = () => checkoutContext(stripeConfig()!, "https://keepwise.test");
    const before = context();
    const original = plans["family-year"];
    try {
      Object.assign(plans, { "family-year": { ...original, name: "Synthetic revision" } });
      expect(context()).not.toBe(before);
    } finally {
      Object.assign(plans, { "family-year": original });
    }
    expect(context()).toBe(before);
  });
  it("does not attach today's acceptance to a still-open session from a previous offer", async () => {
    const { f, rpc, bound } = abandoned();
    f.session.status = "open";
    bound.provider_context = "a".repeat(64);
    expectRefused(await POST(nativePost()));
    expect(rpc.mock.calls.map(([name]) => name)).toEqual(["kws_create_intent"]);
    expect(f.fetcher.mock.calls.every(([, init]) => init?.method === "GET")).toBe(true);
  });
  it("retires an expired unpaid same-price session after a GET-only check and starts a fresh purchase", async () => {
    const { f, fetcher, rpc } = abandoned();
    const response = await POST(nativePost());
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("https://checkout.stripe.com/c/pay/cs_test_fresh");
    expect(rpc.mock.calls.map(([name]) => name)).toEqual(["kws_create_intent", "kwa8b_retire_intent", "kws_create_intent", "kws_note_start_now", "kw005_bind_session"]);
    expect(rpc).toHaveBeenCalledWith("kwa8b_retire_intent", { intent: INTENT_ID, provider_session: "cs_test_fixture" });
    const retireAt = f.actions.indexOf("kwa8b_retire_intent");
    expect(fetcher.mock.calls.slice(0, 2).every(([, init]) => init?.method === "GET")).toBe(true);
    expect(retireAt).toBeGreaterThan(0);
    expect(f.actions.slice(0, retireAt).every(a => a !== "create-provider-session")).toBe(true);
  });
  it("never retires a same-price session that is still open or already paid", async () => {
    for (const state of [{ status: "open", payment_status: "unpaid" }, { status: "complete", payment_status: "paid" }]) {
      const { f, rpc } = abandoned(); Object.assign(f.session, state);
      const response = await POST(nativePost());
      expect(rpc.mock.calls.map(([name]) => name)).not.toContain("kwa8b_retire_intent");
      expect(f.fetcher.mock.calls.every(([, init]) => init?.method === "GET")).toBe(true);
      if (state.status === "open") expect(response.headers.get("location")).toBe(f.session.url);
      else expectRefused(response);
      vi.unstubAllGlobals();
    }
  });
});
function nativeFixtureForOff() { return vi.fn(async () => { throw Error("unexpected network"); }); }

describe("KW-A9 rehearsal repairs at the checkout route", () => {
  it("B1: with seller details missing the server refuses before any provider call or database write", async () => {
    nativeEnv(); const f = nativeFixture(); vi.mocked(getDb).mockReturnValue(f.db); vi.stubGlobal("fetch", f.fetcher);
    sale.open = false;
    const response = await POST(nativePost());
    expect(response.headers.get("location") ?? "").not.toContain("checkout.stripe.com");
    expect(f.fetcher).not.toHaveBeenCalled(); expect(f.rpc).not.toHaveBeenCalled();
    sale.open = true;
    expect((await POST(nativePost())).headers.get("location")).toBe(f.session.url);
  });
  it("B2: new checkout sessions take card payments only, so no delayed bank-style payment can start", async () => {
    nativeEnv(); const f = nativeFixture(); vi.mocked(getDb).mockReturnValue(f.db); vi.stubGlobal("fetch", f.fetcher);
    expect((await POST(nativePost())).status).toBe(303);
    const create = f.fetcher.mock.calls.find(([, init]) => init?.method === "POST")!;
    const body = new URLSearchParams(String(create[1]?.body));
    expect(body.getAll("allowed_payment_method_types[0]")).toEqual(["card"]);
    expect([...body.keys()].filter(key => /^(?:allowed_)?payment_method_types(?:\[|$)/.test(key))).toEqual(["allowed_payment_method_types[0]"]);
  });
  it("Astra round 3: the tick must carry the words shown now; older words or none go back to the page, before any write", async () => {
    nativeEnv(); const f = nativeFixture(); vi.mocked(getDb).mockReturnValue(f.db); vi.stubGlobal("fetch", f.fetcher);
    expect((await POST(nativePost("system", ""))).headers.get("location")).toBe("/checkout/system?refused=start");
    expect((await POST(nativePost("system", "&start_now=yes"))).headers.get("location")).toBe("/checkout/system?refused=start");
    const other = [START_NOW_DECEMBER.version, START_NOW_JANUARY.version].find(v => v !== startNowWording().version)!;
    expect((await POST(nativePost("system", `&start_now=${other}`))).headers.get("location")).toBe("/checkout/system?refused=changed");
    expect(f.rpc).not.toHaveBeenCalled(); expect(f.fetcher).not.toHaveBeenCalled();
    await expect(prepareCheckout("system", f.db as never, other)).rejects.toThrow("checkout_wording");
  });
  it("Astra round 3: 31 December checkouts close at UK midnight, and the last 45 minutes refuse", () => {
    // The ticks in force: those of 28 December once CLM-400-218 is approved, the earlier pair until then.
    const [december, january] = claimSignedOff("CLM-400-218") ? ["2026-12-28.1", "2027-01-01.9"] : [START_NOW_DECEMBER.version, START_NOW_JANUARY.version];
    expect(START_NOW_VERSIONS[december]).toBeTruthy(); expect(START_NOW_VERSIONS[january]).toBeTruthy();
    expect(startNowWording(new Date("2026-12-31T23:59:59Z")).version).toBe(december);
    expect(startNowWording(new Date("2027-01-01T00:00:00Z")).version).toBe(january);
    expect(checkoutOpenNow(new Date("2026-12-31T23:14:00Z"))).toBe(true);
    expect(checkoutOpenNow(new Date("2026-12-31T23:16:00Z"))).toBe(false);
    expect(checkoutOpenNow(new Date("2027-01-01T00:00:00Z"))).toBe(true);
    expect(checkoutSessionExpiry(new Date("2026-12-31T12:00:00Z"))).toBe(Date.parse("2027-01-01T00:00:00Z") / 1000);
    expect(checkoutSessionExpiry(new Date("2026-12-30T23:00:00Z"))).toBe(null); // Stripe's 24 hours end before midnight
    expect(checkoutSessionExpiry(new Date("2027-01-01T00:00:00Z"))).toBe(null);
  });
  it("Astra round 3: a checkout made on 31 December asks Stripe to close it at UK midnight", async () => {
    nativeEnv(); const f = nativeFixture();
    f.intent.createdAt = f.row.created_at = new Date("2026-12-31T12:00:00Z").toISOString();
    vi.useFakeTimers({ now: new Date("2026-12-31T12:00:05Z"), toFake: ["Date"] });
    try {
      vi.mocked(getDb).mockReturnValue(f.db); vi.stubGlobal("fetch", f.fetcher);
      expect((await POST(nativePost())).status).toBe(303);
      const create = f.fetcher.mock.calls.find(([, init]) => init?.method === "POST")!;
      expect(new URLSearchParams(String(create[1]?.body)).get("expires_at")).toBe(String(Date.parse("2027-01-01T00:00:00Z") / 1000));
    } finally { vi.useRealTimers(); }
  });
  it("Astra round 4: a checkout made on 30 December and retried on 31 December still closes at UK midnight", async () => {
    nativeEnv(); const f = nativeFixture();
    f.intent.createdAt = f.row.created_at = new Date("2026-12-30T18:00:00Z").toISOString();
    vi.useFakeTimers({ now: new Date("2026-12-31T09:00:00Z"), toFake: ["Date"] });
    try {
      vi.mocked(getDb).mockReturnValue(f.db); vi.stubGlobal("fetch", f.fetcher);
      expect((await POST(nativePost())).status).toBe(303);
      const create = f.fetcher.mock.calls.find(([, init]) => init?.method === "POST")!;
      expect(new URLSearchParams(String(create[1]?.body)).get("expires_at")).toBe(String(Date.parse("2027-01-01T00:00:00Z") / 1000));
    } finally { vi.useRealTimers(); }
  });
  it("Astra round 4: Stripe's page states the renewal rule, never a date that can go stale after midnight", () => {
    // The reminder window as approved (CLM-400-215 and 216): "between 7 and 3 days" once signed, "in the 7 days" before.
    expect(renewalSummary()).toBe(`Your membership starts on the day you pay. It opens when your confirmation email arrives, or as soon as you save the copy on screen. It renews automatically at £99 a year, 365 days after the day you pay (UK time), unless you cancel. We email you between 30 and 8 days before each renewal, and again ${REMINDERS_APPROVED ? "between 7 and 3 days" : "in the 7 days"} before it. Cancel any time from your account page; cancel within 14 days of paying for a full refund.`);
  });
  function delayed(paymentStatus: string, extra: Record<string, unknown> = {}) {
    nativeEnv(); const f = nativeFixture();
    f.legacy();
    Object.assign(f.session, { status: "complete", payment_status: "unpaid", payment_intent: "pi_fixture" });
    const payment = { object: "payment_intent", id: "pi_fixture", livemode: false, status: paymentStatus, amount_received: 0,
      amount: 9900, currency: "gbp", last_payment_error: paymentStatus === "requires_payment_method" ? { code: "payment_failed" } : null, ...extra };
    const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      if (init?.method && init.method !== "GET") throw new Error("unsupported_provider_mutation");
      return String(input).includes("/payment_intents/") ? Response.json(payment) : f.fetcher(input, init);
    });
    return { f, payment, fetcher, terminal: nativeTerminalUnpaid(stripeConfig()!, "https://keepwise.test", fetcher) };
  }
  // Stripe refuses to cancel a PaymentIntent that a Checkout Session created, so the old "cancel, then retire" path
  // failed against real Stripe and the parent could never start again. A failed payment is now held for recovery;
  // only an already-cancelled payment is proof the checkout ended (same as the full-platform branch, f67eba8).
  it("B2: a complete unpaid checkout with an already-canceled payment has read-only terminal proof", async () => {
    const { f, fetcher, terminal } = delayed("canceled");
    for (let retry = 0; retry < 2; retry++) {
      expect(await terminal({ ...f.intent, sessionId: f.session.id })).toBe(f.session.id);
    }
    expect(fetcher.mock.calls.every(([, init]) => init?.method === "GET")).toBe(true);
  });
  it("B2: a failed nonterminal Checkout payment stays held without unsupported cancellation or expiration", async () => {
    const { f, fetcher, terminal } = delayed("requires_payment_method");
    await expect(terminal({ ...f.intent, sessionId: f.session.id })).rejects.toThrow("intent_recovery_required");
    expect(fetcher.mock.calls.every(([, init]) => init?.method === "GET")).toBe(true);
  });
  it.each([
    ["still processing", "processing", {}],
    ["succeeded", "succeeded", {}],
    ["money received", "requires_payment_method", { amount_received: 9900 }],
    ["never attempted (no failure recorded)", "requires_payment_method", { last_payment_error: null }],
    ["another amount", "requires_payment_method", { amount: 100 }],
    ["mixed mode", "requires_payment_method", { livemode: true }],
    ["canceled but money received", "canceled", { amount_received: 9900 }],
    ["canceled but wrong payment", "canceled", { id: "pi_other" }],
    ["canceled but wrong amount", "canceled", { amount: 100 }],
    ["canceled but wrong currency", "canceled", { currency: "usd" }],
    ["canceled but mixed mode", "canceled", { livemode: true }],
  ])("B2: never retires a complete checkout whose payment is %s", async (_label, status, extra) => {
    const { f, fetcher, terminal } = delayed(status, extra);
    await expect(terminal({ ...f.intent, sessionId: f.session.id })).rejects.toThrow();
    expect(fetcher.mock.calls.every(([, init]) => init?.method === "GET")).toBe(true); // nothing is cancelled
  });
  it("B2: never retires a complete paid checkout, nor a complete unpaid one with no payment", async () => {
    let { f, terminal } = delayed("requires_payment_method");
    f.session.payment_status = "paid";
    await expect(terminal({ ...f.intent, sessionId: f.session.id })).rejects.toThrow("intent_recovery_required");
    ({ f, terminal } = delayed("requires_payment_method"));
    f.session.payment_intent = null;
    await expect(terminal({ ...f.intent, sessionId: f.session.id })).rejects.toThrow("intent_recovery_required");
  });
  it.each(["requires_payment_method", "canceled", "succeeded"])("B2: complete unpaid payment %s only allocates again with proven cancellation", async status => {
    nativeEnv(); const f = nativeFixture(); const FRESH = "87654321-4321-4321-8321-cba987654321";
    f.legacy();
    Object.assign(f.session, { status: "complete", payment_status: "unpaid", payment_intent: "pi_fixture" });
    const payment = { object: "payment_intent", id: "pi_fixture", livemode: false, status,
      amount_received: status === "succeeded" ? 9900 : 0, amount: 9900, currency: "gbp", last_payment_error: { code: "payment_failed" } };
    const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      if (String(input).endsWith("/cancel") || String(input).endsWith("/expire")) throw new Error("unsupported_provider_mutation");
      if (String(input).includes("/payment_intents/")) return Response.json(payment);
      if (init?.method === "POST") Object.assign(f.session, { id: "cs_test_fresh", client_reference_id: FRESH, status: "open", mode: "subscription",
        payment_status: "unpaid", payment_intent: null, url: "https://checkout.stripe.com/c/pay/cs_test_fresh" });
      return f.fetcher(input, init);
    });
    let retired = false;
    const rpc = vi.fn(async (name: string) => {
      if (name === "kws_note_start_now") return f.rpc(name);
      if (name === "kwa8b_retire_intent") retired = true;
      if (retired) Object.assign(f.price, { type: "recurring", recurring: { interval: "year", interval_count: 1, usage_type: "licensed" } });
      return { data: retired ? { ...f.row, id: FRESH, plan: "family-year" } : { ...f.row, session_id: "cs_test_fixture" }, error: null };
    });
    vi.mocked(getDb).mockReturnValue({ ...f.db, rpc } as unknown as SupabaseClient); vi.stubGlobal("fetch", fetcher);
    const response = await POST(nativePost());
    if (status === "canceled") {
      expect(response.headers.get("location")).toBe("https://checkout.stripe.com/c/pay/cs_test_fresh");
      expect(rpc).toHaveBeenCalledWith("kwa8b_retire_intent", { intent: INTENT_ID, provider_session: "cs_test_fixture" });
    } else {
      expect(response.headers.get("location")).toBe("/checkout/system?refused=1");
      expect(retired).toBe(false);
      expect(rpc.mock.calls.map(([name]) => name)).toEqual(["kws_create_intent"]);
      expect(fetcher.mock.calls.every(([, init]) => init?.method === "GET")).toBe(true);
    }
  });
});
