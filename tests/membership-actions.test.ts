/** KW-S2 step 4: one-step cancel, undo and refund-and-end through the real route (mocked Stripe, session and database). */
import { stubSender } from "./helpers/sender-env";
import * as legalChecks from "../lib/legal";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { CANCELLATION_CALLS } from "../lib/notices/cancellation-recovery";
import { RequestBudget } from "../lib/notices/request-budget";
import { senderFromEnv } from "../lib/notices/provider";
import { recurringPrice, subscriptionLine } from "./helpers/subscription-line";
import { coolingOffNotice } from "../lib/notices/templates";
const requestHeaders = vi.hoisted(() => new Headers());
vi.mock("next/headers", () => ({ headers: async () => requestHeaders }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("../lib/notices/provider", async (original) => ({
  ...await original<typeof import("../lib/notices/provider")>(), senderFromEnv: vi.fn(),
}));
vi.mock("../lib/auth/session", () => ({ getAdultSession: vi.fn() }));
vi.mock("../lib/db", () => ({ getDb: vi.fn() }));
vi.mock("../lib/billing/account", () => ({ accountPurchases: async () => [] }));
import { getAdultSession } from "../lib/auth/session";
import { getDb } from "../lib/db";
import { POST } from "../app/api/account/membership/route";
import { POST as runJob } from "../app/api/ops/notices/route";
import AccountPage from "../app/account/page";
import { upgradeQuote } from "../lib/billing/upgrade";
import { deletionRefunds, memberSubscription, paymentRefund, type MemberSubscription } from "../lib/billing/membership-account";
import { processCancellation } from "../lib/notices/acknowledgement";
import { syncDisclosed } from "../lib/sync/switch";

const now = Date.parse("2027-02-01T12:00:00.000Z");
const APP = "https://keepwise.test";
const STORE_UA = "Mozilla/5.0 (Android) KeepWiseApp/1 (android)";

type RenewalCapture = { at: number | null; refunded?: number; outstanding?: boolean };
function fixture(opts: { paidAt?: string; renewal?: boolean; otherAdult?: boolean; refundFailsOnce?: boolean; capture?: RenewalCapture } = {}) {
  const subRow = { id: "row1", user_id: opts.otherAdult ? "someone-else" : "adult", intent_id: "intent", provider_subscription: "sub_mine",
    plan: "family-year", status: "active", cancel_at_period_end: false, access_starts: "2027-01-18T00:00:00Z",
    current_period_end: "2028-01-18T00:00:00Z", ended_at: null as string | null, created_at: "2026-12-20T10:00:00Z" };
  const extraPay: Array<Record<string, unknown>> = [];
  const payRow = { subscription_id: "row1", invoice_id: "in_first", payment_id: "pi_first", amount_pence: 9900,
    renewal: opts.renewal ?? false, paid_at: opts.paidAt ?? "2027-01-25T12:00:00Z", period_end: "2028-01-18T00:00:00Z", refunded: false, cancel_info_at: opts.paidAt ?? "2027-01-25T12:00:00Z" };
  const provider = { object: "subscription", id: "sub_mine", livemode: false, status: "active", ended_at: null as number | null,
    cancel_at_period_end: false, cancel_at: null as number | null, canceled_at: null as number | null,
    cancellation_details: { comment: null as string | null } };
  let refundFails = opts.refundFailsOnce ?? false;
  const { capture } = opts;
  const invoices = ["in_renewal", "in_older"].map((id) => {
    const start = now / 1000 + (id === "in_older" || capture?.outstanding ? -3600 : 1);
    return {
      object: "invoice", id, livemode: false, status: "open", billing_reason: "subscription_cycle", created: start,
      lines: { object: "list", has_more: false, data: [{ parent: { type: "subscription_item_details" }, period: { start, end: start + 365 * 86400 } }] },
      parent: { type: "subscription_details", subscription_details: { subscription: "sub_mine" } },
    };
  });
  if (capture && capture.at !== null && capture.at < now / 1000) invoices[0].status = "paid";
  const failures = new Set<string>();
  let renewalRefunded = false;
  const calls: { method: string; path: string; body: URLSearchParams; key: string | null }[] = [];
  const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const path = new URL(String(input)).pathname; const method = init?.method ?? "GET";
    const body = new URLSearchParams(String(init?.body ?? ""));
    // Looking at past refunds is not a refund: keep the two apart, so the lists below hold only what was asked for.
    calls.push({ method, path: path === "/v1/refunds" && method === "GET" ? "/v1/refunds (read)" : path, body, key: new Headers(init?.headers).get("Idempotency-Key") });
    if (failures.has(`${method} ${path}`)) return new Response("timeout", { status: 500 });
    if (path === "/v1/subscriptions/sub_mine") {
      if (capture && method === "GET") vi.setSystemTime(now + 2000);
      if (method === "DELETE") {
        if (capture) invoices[0].status = "paid";
        provider.status = "canceled"; provider.ended_at = Date.now() / 1000;
        provider.cancellation_details.comment = new URL(String(input)).searchParams.get("cancellation_details[comment]");
      }
      if (method === "POST" && !body.has("cancel_at_period_end")) {
        Object.assign(provider, { payment_settings: { save_default_payment_method: body.get("payment_settings[save_default_payment_method]") } });
      } else if (method === "POST") {
        provider.cancel_at_period_end = body.get("cancel_at_period_end") === "true";
        provider.canceled_at = provider.cancel_at_period_end ? Date.now() / 1000 : null;
      }
      return Response.json(provider);
    }
    if (path === "/v1/invoices" && method === "GET") {
      const query = new URL(String(input)).searchParams;
      if (query.get("subscription") !== provider.id) throw new Error("wrong invoice scope");
      if (query.get("status") === "paid" && query.get("expand[]") === "data.payments") {
        return Response.json({ object: "list", has_more: false, data: invoices.filter((i) => i.status === "paid").map((i) => ({
          ...i, amount_paid: 9900, payments: { object: "list", has_more: false, data: [
            { status: "paid", status_transitions: { paid_at: capture?.at }, payment: { type: "payment_intent", payment_intent: i.id === "in_older" ? "pi_older" : "pi_renew" } },
          ] },
        })) });
      }
      if (!["open", "uncollectible"].includes(query.get("status")!)) throw new Error("wrong invoice scope");
      return Response.json({ object: "list", has_more: false, data: invoices.filter((invoice) => invoice.status === query.get("status")) });
    }
    const suffix = path.endsWith("_older") ? "older" : "renew";
    if (capture && path === `/v1/payment_intents/pi_${suffix}`) return Response.json({
      object: "payment_intent", id: `pi_${suffix}`, livemode: false, latest_charge: `ch_${suffix}`,
    });
    if (capture && path === `/v1/charges/ch_${suffix}`) return Response.json({
      object: "charge", id: `ch_${suffix}`, livemode: false, payment_intent: `pi_${suffix}`, created: now / 1000 - 60,
      status: "succeeded", paid: true, captured: true, amount: 9900, amount_captured: 9900, currency: "gbp",
      refunded: renewalRefunded, amount_refunded: renewalRefunded ? 9900 : capture.refunded ?? 0,
      balance_transaction: new URL(String(input)).searchParams.get("expand[]") === "balance_transaction" ? {
        object: "balance_transaction", source: `ch_${suffix}`, type: "charge", amount: 9900, currency: "gbp", created: capture.at,
      } : "txn_renew",
    });
    const read = invoices.find((i) => path === `/v1/invoices/${i.id}`);
    if (read && method === "GET") return Response.json(read);
    const invoice = invoices.find((i) => path === `/v1/invoices/${i.id}/void`);
    if (invoice && method === "POST") {
      if (!failures.has("still-open")) invoice.status = "void";
      return Response.json({ ...invoice, status: "void" });
    }
    if (path === "/v1/refunds" && method === "POST" && refundFails) { refundFails = false; return new Response("timeout", { status: 500 }); }
    if (path === "/v1/refunds" && method === "GET") return Response.json({ object: "list", has_more: false,
      data: renewalRefunded && !["pi_first", "pi_older"].includes(new URL(String(input)).searchParams.get("payment_intent")!) ? [
      { object: "refund", id: "re_1", livemode: false, charge: "ch_renew", payment_intent: "pi_renew", status: "succeeded", created: Math.floor(Date.now() / 1000), currency: "gbp", amount: 9900 },
    ] : [] });
    if (path === "/v1/refunds" && method === "POST" && body.get("payment_intent") === "pi_renew") renewalRefunded = true;
    if (path === "/v1/refunds" && method === "POST") return Response.json({ object: "refund", id: "re_1", payment_intent: body.get("payment_intent"),
      amount: Number(body.get("amount")), currency: "gbp", status: failures.has("pending") ? "pending" : "succeeded" });
    throw new Error(`unexpected ${method} ${path}`);
  });
  const binding = { provider_subscription: "sub_mine", plan: "family-year", checkout_plan: "family-year", access_starts: subRow.access_starts,
    contract_made: "2026-02-01T12:00:00Z", billing_intents: { price_id: "price_year" } };
  const holds: { payment_id: string; closed_at: string | null; amount_pence?: number }[] = []; // Failed refunds support must return by hand.
  const from = vi.fn((table: string) => ({ select: vi.fn(() => ({
    is: async () => ({ error: null, data: holds.filter((h) => !h.closed_at) }), eq: vi.fn((_k: string, v: string) => Object.assign(
    Promise.resolve({ error: null, data: table === "billing_subscriptions" ? [subRow] : [payRow, ...extraPay] }),
    { single: async () => ({ error: null, data: binding }),
      maybeSingle: async () => ({ error: null, data: holds.find((h) => h.payment_id === v) ?? null }) })) })) }));
  let original: string | undefined;
  const rpc = vi.fn().mockImplementation(async (name, args) => {
    if (name === "kws_prepare_upgrade") return { data: { attempt: "42", retry: false } };
    if (name === "kwn_request_cancellation") {
      if (!original && !args.allow_new) return { data: [] };
      original ??= args.sent_at;
      return { data: [{ key: "ack1", notified_at: original }] };
    }
    return { data: true };
  });
  vi.mocked(getDb).mockReturnValue({ from, rpc } as unknown as SupabaseClient);
  vi.stubGlobal("fetch", fetcher);
  vi.mocked(getAdultSession).mockResolvedValue({ status: "authenticated", signedInAt: Math.floor(Date.now() / 1000), expiresAt: now / 1000 + 600,
    user: { id: "adult", email: "a@example.test", hasPaidPurchase: true, isCurrent: true, isAdmin: false } });
  return { binding, holds, provider, calls, fetcher, subRow, payRow, extraPay, invoices, failures, rpc };
}
function pastDue(capture?: RenewalCapture) {
  const f = fixture({ capture });
  f.subRow.status = f.provider.status = "past_due";
  return f;
}
/** The account page puts the membership on screen in these forms, so a posted body carries it too. */
const onScreen = (body: string) => /^action=(cancel|resume|end-now|pay)\b/.test(body) && !body.includes("membership=") ? `${body}&membership=row1` : body;
const post = (body: string, origin = APP) => POST(new Request(`${APP}/api/account/membership`, { method: "POST", body: onScreen(body),
  headers: { origin, "content-type": "application/x-www-form-urlencoded", "user-agent": requestHeaders.get("user-agent")! } }));
async function follow(response: Response) {
  const asked = Object.fromEntries(new URL(response.headers.get("location")!, APP).searchParams);
  return renderToStaticMarkup(await AccountPage({ searchParams: Promise.resolve(asked) }));
}

async function renewalInstructions(paidAt: Date | null) {
  const notice = coolingOffNotice({ origin: APP, plan: "family-year", contractMade: new Date("2026-02-01T12:00:00Z"),
    renewedAt: new Date(now), deliveredAt: new Date(now), periodEnd: new Date("2028-02-01T12:00:00Z"), paidAt, pence: 9900 });
  const html = renderToStaticMarkup(await AccountPage({}));
  const forms = html.split('action="/api/account/membership"').slice(1).map((part) => part.split("</form>")[0]);
  function checkButton(action: string, label: string) {
    const form = forms.find((part) => part.includes(`name="action" value="${action}"`));
    expect(form).toContain(`>${label}</button>`);
    expect(notice.text).toContain(`"${label}"`);
    return form;
  }
  if (paidAt) {
    expect(checkButton("refund", "Refund this payment")).toContain('name="invoice" value="in_first"');
    expect(notice.text).not.toMatch(/End now|Cancel renewal/);
  } else {
    checkButton("end-now", "End now");
    checkButton("cancel", "Cancel renewal");
  }
  return notice.text;
}

beforeEach(() => {
  requestHeaders.set("user-agent", "Mozilla/5.0 Safari/604.1");
  vi.useFakeTimers(); vi.setSystemTime(now); vi.stubEnv("NODE_ENV", "test"); vi.stubEnv("APP_URL", APP);
  vi.stubEnv("BILLING_MODE", "test"); vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_year");
  stubSender(); vi.spyOn(legalChecks, "canSell").mockReturnValue(true);
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture"); vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_" + "f".repeat(40));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe("KW-S2 account membership actions", () => {
  it("omits the resume form and undo prompt in the store app after cancellation", async () => {
    const f = fixture();
    f.subRow.cancel_at_period_end = f.provider.cancel_at_period_end = true;
    const render = async () => renderToStaticMarkup(await AccountPage({ searchParams: Promise.resolve({ result: "cancelled" }) }));
    expect(await render()).toContain("Keep my membership");
    requestHeaders.set("user-agent", STORE_UA);
    const html = await render();
    expect(html).not.toMatch(/Keep my membership|value="resume"|you can undo this/);
    expect(html).toContain("Your membership will not renew");
    expect(html).toContain('value="refund"');
  });

  it("leaves past payment amounts out of the store app, and keeps the renewal price, dates and receipt", async () => {
    fixture();
    expect(renderToStaticMarkup(await AccountPage({}))).toContain("£99 on 25 January 2027, first year.");
    requestHeaders.set("user-agent", STORE_UA);
    const html = renderToStaticMarkup(await AccountPage({}));
    expect(html).toContain("Paid on 25 January 2027, first year.");
    expect(html).toContain("/account/receipt?purchase=intent");
    const commitment = html.match(/<p data-kw-commitment[^>]*>.*?<\/p>/)![0];
    expect(commitment).toContain("£99 a year");
    expect(html.replace(commitment, "")).not.toContain("£");
  });

  it("refuses a direct store app resume before any renewal claim or provider call", async () => {
    const f = fixture();
    f.subRow.cancel_at_period_end = f.provider.cancel_at_period_end = true;
    requestHeaders.set("user-agent", STORE_UA);
    const response = await post("action=resume");
    expect(response.status).toBe(403);
    expect(await response.text()).toContain("KeepWise website");
    expect(f.rpc).not.toHaveBeenCalled();
    expect(f.fetcher).not.toHaveBeenCalled();
  });

  it.each([
    ["cancel", "", "cancelled"],
    ["end-now", "", "ended"],
    ["refund", "&invoice=in_first", "refunded"],
  ])("keeps %s available in the store app", async (action, fields, result) => {
    const f = action === "end-now" ? pastDue() : fixture();
    if (action === "end-now") f.subRow.cancel_at_period_end = f.provider.cancel_at_period_end = true;
    requestHeaders.set("user-agent", STORE_UA);
    const html = renderToStaticMarkup(await AccountPage({}));
    expect(html).toContain(`name="action" value="${action}"`);
    expect(html).not.toContain('value="resume"');
    const response = await post(`action=${action}${fields}`);
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(`/account?result=${result}${fields}`);
  });

  it("does not act on ambiguous acknowledgement records", async () => {
    const f = fixture();
    f.rpc.mockResolvedValueOnce({ data: ["first", "second"].map(key => ({ key, notified_at: new Date(now).toISOString() })) });
    expect((await post("action=cancel")).headers.get("location")).toBe("/account?result=held");
    expect(f.calls).toHaveLength(0);
    expect(after).not.toHaveBeenCalled();
  });
  it("holds a pending refund without dropping the acknowledgement or claiming success", async () => {
    const f = fixture();
    f.failures.add("pending");
    const response = await post("action=refund&invoice=in_first");
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/account?result=held");
    expect(f.rpc.mock.calls.map(([name]) => name)).toEqual(["kwn_request_cancellation"]);
    expect(await follow(response)).toContain("data-unconfirmed");
  });
  it("does not confirm a cancellation superseded before the renewal claim", async () => {
    const f = fixture();
    f.rpc.mockResolvedValueOnce({ data: [{ key: "ack1", notified_at: new Date(now).toISOString() }] })
      .mockResolvedValueOnce({ data: false });
    const response = await post("action=cancel");
    expect(response.headers.get("location")).toBe("/account?result=cancelled");
    expect(f.calls).toHaveLength(0);
    // The page asks Stripe, which still has renewal on.
    const html = await follow(response);
    expect(html).toContain("data-unconfirmed");
    expect(html).not.toContain("Done. Your");
  });
  it("tells an adult who pressed cancel twice that it worked", async () => {
    const f = fixture();
    f.rpc.mockResolvedValueOnce({ data: [{ key: "ack1", notified_at: new Date(now).toISOString() }] })
      .mockResolvedValueOnce({ data: null });
    f.provider.cancel_at_period_end = true; // the first press got there
    const html = await follow(await post("action=cancel"));
    expect(html).toContain("Done. Your membership will not renew.");
    expect(html).toContain("Keep my membership");
  });
  it.each(["cancelled", "resumed", "refunded"])("confirms %s only when the adult's membership agrees", async result => {
    const f = fixture();
    f.subRow.cancel_at_period_end = f.provider.cancel_at_period_end = result === "resumed";
    const render = async () => renderToStaticMarkup(await AccountPage({ searchParams: Promise.resolve({ result, ...(result === "refunded" ? { invoice: "in_first" } : {}) }) }));
    const stale = await render();
    expect(stale).not.toContain("Done. Your");
    expect(stale).toContain("data-unconfirmed");
    f.subRow.cancel_at_period_end = f.provider.cancel_at_period_end = result === "cancelled";
    f.payRow.refunded = result === "refunded";
    const confirmed = await render();
    expect(confirmed).toContain("Done. Your");
    expect(confirmed).not.toContain("data-unconfirmed");
    // Another payment's refund says nothing about the one asked for.
    if (result === "refunded") for (const invoice of [undefined, "in_other"]) {
      expect(renderToStaticMarkup(await AccountPage({ searchParams: Promise.resolve({ result, invoice }) }))).toContain("data-unconfirmed");
    }
  });
  it("believes Stripe over our own record when a cancel and an undo cross, and confirms nothing while Stripe is down", async () => {
    const f = fixture();
    const render = async () => renderToStaticMarkup(await AccountPage({ searchParams: Promise.resolve({ result: "cancelled" }) }));
    // Our record still says cancelled. Another tab's undo has already turned renewal back on at Stripe.
    f.subRow.cancel_at_period_end = true;
    f.provider.cancel_at_period_end = false;
    const crossed = await render();
    expect(crossed).not.toContain("Done. Your");
    expect(crossed).toContain("data-unconfirmed");
    expect(crossed).toContain("Cancel renewal");
    f.fetcher.mockRejectedValue(new Error("down"));
    const down = await render();
    expect(down).not.toContain("Done. Your");
    expect(down).toContain("data-unconfirmed");
  });
  it("offers no way to undo a cancellation while buying is closed (r0m)", async () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0m");
    const f = fixture();
    f.subRow.cancel_at_period_end = f.provider.cancel_at_period_end = true;
    const html = renderToStaticMarkup(await AccountPage({ searchParams: Promise.resolve({ result: "cancelled" }) }));
    expect(html).toContain("Your membership will not renew");
    expect(html).not.toMatch(/Keep my membership|value="resume"|you can undo this/);
    const asked = f.calls.length;
    expect((await post("action=resume")).status).toBe(404);
    expect(f.calls).toHaveLength(asked);
  });
  it("offers no way to restart a charge during the quiet opening, and still lets people leave", async () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1"); vi.stubEnv("KEEPWISE_HOLDING", "1");
    const f = fixture();
    f.subRow.cancel_at_period_end = f.provider.cancel_at_period_end = true;
    const html = renderToStaticMarkup(await AccountPage({ searchParams: Promise.resolve({ result: "cancelled" }) }));
    expect(html).toContain("Your membership will not renew");
    expect(html).not.toMatch(/Keep my membership|value="resume"|value="upgrade"|you can undo this/);
    const asked = f.calls.length;
    for (const body of ["action=resume", "action=upgrade"]) expect((await post(body)).status).toBe(404);
    expect(f.calls).toHaveLength(asked);
    f.subRow.cancel_at_period_end = f.provider.cancel_at_period_end = false;
    expect((await post("action=cancel")).headers.get("location")).toBe("/account?result=cancelled");
  });
  it("refuses to restart a charge on keepwise.uk when the holding setting is missing", async () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1"); vi.stubEnv("KEEPWISE_HOLDING", "");
    const f = fixture();
    const response = await POST(new Request(`${APP}/api/account/membership`, { method: "POST", body: "action=resume",
      headers: { origin: APP, host: "keepwise.uk", "content-type": "application/x-www-form-urlencoded" } }));
    expect(response.status).toBe(404);
    expect(f.calls).toHaveLength(0);
  });
  it("confirms a refund from Stripe's own record before the webhook arrives, and never from a partial one", async () => {
    const f = fixture();
    const response = await post("action=refund&invoice=in_first");
    expect(response.headers.get("location")).toBe("/account?result=refunded&invoice=in_first");
    const refund = { object: "refund", id: "re_1", payment_intent: "pi_first", amount: 4900, currency: "gbp", status: "succeeded" };
    const answer = f.fetcher.getMockImplementation()!;
    f.fetcher.mockImplementation(async (input, init) => String(input).includes("/v1/refunds?payment_intent=pi_first")
      ? Response.json({ object: "list", has_more: false, data: [refund] }) : answer(input, init));
    const partial = await follow(response);
    expect(partial).toContain("data-unconfirmed");
    expect(partial).not.toContain("Done. Your refund");
    refund.amount = 9900;
    const html = await follow(response);
    expect(html).toContain("Done. Your refund is on its way");
    expect(html).toContain('data-membership-state="refunded"');
    expect(html).not.toMatch(/We could not confirm this yet|It renews on|Refund this payment|Cancel renewal/);
    // The link alone proves nothing for an adult who never asked.
    f.provider.cancellation_details.comment = null;
    expect(await follow(response)).toContain("data-unconfirmed");
  });
  describe.each(["past_due", "waiting", "expired"])("renewal while access is %s", kind => {
    it.each(["cancel", "resume"])("confirms %s from Stripe before the webhook arrives, and from our record after it", async action => {
      const f = kind === "past_due" ? pastDue() : fixture();
      if (kind === "waiting") f.subRow.access_starts = "2027-03-01T00:00:00Z";
      if (kind === "expired") f.subRow.current_period_end = f.payRow.period_end = "2027-01-31T00:00:00Z";
      f.subRow.cancel_at_period_end = f.provider.cancel_at_period_end = action === "resume";

      const response = await post(`action=${action}`);
      for (const recorded of [false, true]) {
        if (recorded) f.subRow.cancel_at_period_end = f.provider.cancel_at_period_end;
        const html = await follow(response);
        expect(html).toContain(`data-membership-state="${kind}"`);
        expect(html).not.toContain("data-unconfirmed");
        expect(html).toContain(action === "cancel" ? "Done. Your automatic renewal is off." : "Done. Your automatic renewal is on.");
        expect(html).not.toMatch(/It stays open|will renew as before/);
        if (kind === "past_due") expect(html).toContain("We may still take the payment already due.");
      }
      // A failed read claims nothing.
      f.subRow.cancel_at_period_end = action === "resume";
      f.failures.add("GET /v1/subscriptions/sub_mine");
      expect(await follow(response)).toContain("data-unconfirmed");
    });
  });
  it.each(["ended", "refunded", "incomplete", "another adult"])("rejects renewal redirects for %s", async reason => {
    const f = fixture({ otherAdult: reason === "another adult" });
    if (reason === "ended") f.subRow.ended_at = "2027-01-31T00:00:00Z";
    if (reason === "refunded") f.payRow.refunded = true;
    if (reason === "incomplete") f.subRow.status = "incomplete";
    for (const result of ["cancelled", "resumed"]) {
      f.subRow.cancel_at_period_end = result === "cancelled";
      const html = renderToStaticMarkup(await AccountPage({ searchParams: Promise.resolve({ result }) }));
      expect(html).toContain("data-unconfirmed");
      expect(html).not.toContain("Done. Your");
    }
  });
  it("queues before Stripe, confirms the live end date and payment position, and never acknowledges resume", async () => {
    const f = fixture();
    f.provider.status = "past_due";
    f.provider.cancel_at = Date.parse("2028-02-01T00:00:00Z") / 1000;
    await post("action=cancel");
    expect(f.rpc.mock.invocationCallOrder[0]).toBeLessThan(f.fetcher.mock.invocationCallOrder[0]);
    expect(f.rpc.mock.calls[0]).toEqual(["kwn_request_cancellation", {
      adult: "adult", sub: "row1", kind: "cancel", channel: "account", sent_at: new Date(now).toISOString(),
      invoice: null, evidence: null, allow_new: true,
    }]);
    vi.setSystemTime(now + 60_000);
    await post("action=cancel");
    await post("action=resume");
    expect(f.rpc.mock.calls.filter(([name]) => name === "kwn_request_cancellation")).toHaveLength(2);
    const updates = f.rpc.mock.calls.filter(([name]) => name === "kwn_complete_cancellation");
    expect(updates).toHaveLength(2);
    expect(updates[0][1]).toMatchObject({ request_key: "ack1", live_end: "2028-02-01T00:00:00.000Z", unpaid: true });
    expect(updates[1]).toEqual(updates[0]);
    expect(f.rpc).toHaveBeenCalledWith("kwn_resume", { adult: "adult", sub: "row1", claim_id: expect.any(String) });
  });
  it("retains the original notification when refund or void fails after cancellation", async () => {
    const f = fixture({ refundFailsOnce: true });
    await post("action=refund&invoice=in_other");
    expect(f.rpc).not.toHaveBeenCalled();
    const send = vi.fn().mockResolvedValue({ id: "ack" });
    vi.mocked(senderFromEnv).mockReturnValueOnce({ name: "outbox", send });
    await post("action=refund&invoice=in_first");
    expect(f.rpc.mock.invocationCallOrder[0]).toBeLessThan(f.fetcher.mock.invocationCallOrder[0]);
    expect(f.rpc).toHaveBeenCalledTimes(1);
    expect(f.rpc).toHaveBeenCalledWith("kwn_request_cancellation", expect.objectContaining({
      kind: "refund", invoice: "in_first", sent_at: new Date(now).toISOString(),
    }));
    expect(after).toHaveBeenCalledOnce();
    f.rpc.mockResolvedValueOnce({ data: [{ key: "ack1", user_id: "adult", email: "adult@example.test",
      action: "refund", ends_at: new Date(now).toISOString(), ended_on: new Date(now).toISOString(), amount_pence: 7900, past_due: false }] }).mockResolvedValueOnce({ data: [] })
      .mockResolvedValueOnce({ data: [{ id: "claim", basis_at: new Date(now).toISOString() }] });
    const callback = vi.mocked(after).mock.calls[0][0] as () => Promise<void>;
    await callback();
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0][0].text).toContain("On 1 February 2027 you asked us to cancel with a full refund");
    expect(send.mock.calls[0][0].text).not.toMatch(/we have requested/i);
    vi.setSystemTime(now + 86_400_000);
    await post("action=refund&invoice=in_first");
    expect(f.rpc).toHaveBeenCalledWith("kwn_complete_cancellation", expect.objectContaining({ request_key: "ack1" }));
    const overdue = pastDue();
    overdue.failures.add("still-open");
    await post("action=end-now");
    expect(overdue.rpc).toHaveBeenCalledTimes(1);
    expect(overdue.rpc).toHaveBeenCalledWith("kwn_request_cancellation", expect.objectContaining({
      kind: "end-now", invoice: null, sent_at: new Date(now + 86_400_000).toISOString(),
    }));
    overdue.failures.clear();
    await post("action=end-now");
    expect(overdue.rpc).toHaveBeenCalledWith("kwn_complete_cancellation", expect.objectContaining({ request_key: "ack1" }));
  });
  it("fails closed on a missing or failed durable write and never accepts a browser timestamp", async () => {
    const f = fixture();
    f.rpc.mockRejectedValueOnce(new Error("database unavailable")).mockResolvedValueOnce({ data: [] });
    expect((await post("action=cancel")).headers.get("location")).toBe("/account?result=held");
    expect((await post("action=refund&invoice=in_first")).headers.get("location")).toBe("/account?result=held");
    expect((await post("action=cancel&sent_at=2026-01-01")).status).toBe(400);
    expect(f.calls).toHaveLength(0);
    expect(after).not.toHaveBeenCalled();
  });
  it("keeps the notice queued if Stripe or the completion write fails and retries at the original time", async () => {
    const f = fixture({ paidAt: "2027-01-18T12:30:00Z" });
    f.failures.add("DELETE /v1/subscriptions/sub_mine");
    await post("action=refund&invoice=in_first");
    expect(f.rpc).toHaveBeenCalledTimes(1);
    f.failures.clear();
    vi.setSystemTime(now + 2 * 86_400_000);
    f.rpc.mockResolvedValueOnce({ data: [{ key: "ack1", notified_at: new Date(now).toISOString() }] })
      .mockResolvedValueOnce({ error: { message: "offline" } });
    await post("action=refund&invoice=in_first");
    expect(f.provider.status).toBe("canceled");
    expect(f.calls.filter(c => c.path === "/v1/refunds")).toHaveLength(1);
    expect(f.rpc.mock.calls.at(-1)?.[0]).toBe("kwn_complete_cancellation");
    expect((await post("action=refund&invoice=in_first")).headers.get("location")).toBe("/account?result=refunded&invoice=in_first");
    expect(f.calls.filter(c => c.path === "/v1/refunds").map(c => c.key)).toEqual(Array(2).fill("kws-refund-pi_first"));
  });
  it("leaves the cancellation in place once a reminder the next payment needs was missed (H03 J01-2)", async () => {
    const f = fixture(); f.provider.cancel_at_period_end = true;
    f.rpc.mockResolvedValueOnce({ data: null, error: { message: "reminder_missed" } } as never);
    expect((await post("action=resume")).headers.get("location")).toBe("/account?result=too-late");
    expect(f.provider.cancel_at_period_end).toBe(true); expect(f.calls).toHaveLength(0);
  });
  it("does not let a failed resume record leave an old cancellation able to run after undo", async () => {
    const f = fixture();
    f.provider.cancel_at_period_end = true;
    f.rpc.mockResolvedValueOnce({ error: { message: "offline" } });
    expect((await post("action=resume")).headers.get("location")).toBe("/account?result=held");
    expect(f.provider.cancel_at_period_end).toBe(true);
    expect(f.calls).toHaveLength(0);
  });
  it("records the request even when billing is unavailable", async () => {
    const f = fixture();
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    expect((await post("action=cancel")).headers.get("location")).toBe("/account?result=held");
    expect(f.rpc).toHaveBeenCalledOnce();
    expect(f.rpc.mock.calls[0][0]).toBe("kwn_request_cancellation");
    expect(f.calls).toHaveLength(0);
  });
  it("keeps the success redirect when the post-response sender fails", async () => {
    const f = fixture();
    const send = vi.fn().mockRejectedValue(new Error("provider offline"));
    vi.mocked(senderFromEnv).mockReturnValueOnce({ name: "outbox", send });
    const response = await post("action=cancel");
    expect(response.headers.get("location")).toBe("/account?result=cancelled");
    expect(send).not.toHaveBeenCalled();
    expect(after).toHaveBeenCalledOnce();
    f.rpc.mockResolvedValueOnce({ data: [{ key: "ack1", user_id: "adult", email: "adult@example.test",
      action: "cancel", ends_at: f.subRow.current_period_end, past_due: false }], error: null }).mockResolvedValueOnce({ data: [], error: null })
      .mockResolvedValueOnce({ data: [{ id: "claim", basis_at: new Date(now).toISOString() }], error: null });
    const callback = vi.mocked(after).mock.calls[0][0] as () => Promise<void>;
    await callback();
    expect(f.rpc).toHaveBeenCalledWith("kwn_due_acks", expect.objectContaining({ only_key: "ack1" }));
    expect(send).toHaveBeenCalledOnce();
    expect(f.rpc).toHaveBeenCalledWith("kwn_finish", expect.objectContaining({ outcome: "unknown" }));
  });
  it("cancels renewal in one step, then undoes it", async () => {
    const f = fixture();
    const cancelled = await post("action=cancel");
    expect(cancelled.status).toBe(303); expect(cancelled.headers.get("location")).toBe("/account?result=cancelled");
    expect(f.provider.cancel_at_period_end).toBe(true);
    const resumed = await post("action=resume");
    expect(resumed.headers.get("location")).toBe("/account?result=resumed");
    expect(f.provider.cancel_at_period_end).toBe(false);
    expect(f.calls.some((c) => c.method === "DELETE" || c.path === "/v1/refunds")).toBe(false);
  });
  it("refunds only the new renewal when its webhook lands between notification and the first billing read", async () => {
    const f = fixture({ capture: { at: now / 1000 + 1 } });
    f.subRow.current_period_end = new Date(now + 1000).toISOString();
    const cancellation = post("action=cancel");

    // The route has captured notifiedAt and is awaiting the form. Both invoices are collected.
    vi.setSystemTime(now + 2000);
    f.invoices[0].status = f.invoices[1].status = "paid";
    f.subRow.current_period_end = "2028-02-01T12:00:01.000Z";
    f.provider.cancel_at = Date.parse(f.subRow.current_period_end) / 1000;

    await cancellation;
    expect(f.rpc).toHaveBeenCalledWith("kwn_request_cancellation", expect.objectContaining({ sent_at: new Date(now).toISOString() }));
    expect(f.calls.filter(c => c.path === "/v1/refunds").map(c => c.key)).toEqual(["kws-refund-pi_renew"]);
    expect(f.rpc).toHaveBeenCalledWith("kwn_complete_cancellation", { request_key: "ack1", live_end: f.subRow.current_period_end, unpaid: false });
  });
  it("cancelling twice sends one change", async () => {
    const f = fixture();
    await post("action=cancel"); await post("action=cancel");
    expect(f.calls.filter((c) => c.method === "POST")).toHaveLength(1);
  });
  it("refunds a payment within 14 days in full and ends the membership first", async () => {
    const f = fixture();
    expect((await post("action=refund&invoice=in_first")).headers.get("location")).toBe("/account?result=refunded&invoice=in_first");
    const order = f.calls.filter((c) => c.method !== "GET").map((c) => `${c.method} ${c.path}`);
    expect(order).toEqual(["DELETE /v1/subscriptions/sub_mine", "POST /v1/refunds"]);
    const refund = f.calls.find((c) => c.path === "/v1/refunds")!;
    expect(Object.fromEntries(refund.body)).toEqual({ payment_intent: "pi_first", amount: "9900", reason: "requested_by_customer" });
    expect(refund.key).toBe("kws-refund-pi_first");
    // A retry does not end anything twice and reuses the same refund key.
    await post("action=refund&invoice=in_first");
    expect(f.calls.filter((c) => c.method === "DELETE")).toHaveLength(1);
    expect(f.calls.filter((c) => c.path === "/v1/refunds").map((c) => c.key)).toEqual(["kws-refund-pi_first", "kws-refund-pi_first"]);
  });
  it("records the accepted request on the ending, so a retry after the window still completes the refund", async () => {
    const f = fixture({ paidAt: "2027-01-18T12:30:00Z", refundFailsOnce: true });
    expect((await post("action=refund&invoice=in_first")).headers.get("location")).toBe("/account?result=held");
    expect(f.provider.cancellation_details.comment).toBe("kws-refund:pi_first");
    vi.setSystemTime(Date.parse("2027-02-03T12:00:00Z")); // the 14 days have passed
    expect((await post("action=refund&invoice=in_first")).headers.get("location")).toBe("/account?result=refunded&invoice=in_first");
    expect(f.calls.filter((c) => c.method === "DELETE")).toHaveLength(1);
  });
  it("a subscription ended for another reason does not reopen a closed refund window", async () => {
    const f = fixture({ paidAt: "2027-01-10T12:00:00Z" });
    Object.assign(f.provider, { status: "canceled", ended_at: now / 1000 - 60 });
    expect((await post("action=refund&invoice=in_first")).headers.get("location")).toBe("/account?result=held");
    expect(f.calls.filter((c) => c.method !== "GET")).toHaveLength(0);
  });
  describe("paying a failed renewal with another card", () => {
    const HOSTED = "https://invoice.stripe.com/i/acct_1/test_x";
    function failed(over: Record<string, unknown> = {}) {
      const f = pastDue(); Object.assign(f.provider, { latest_invoice: "in_renewal" }); f.invoices[1].status = "void";
      const start = now / 1000 - 3600; const end = start + 365 * 86400;
      Object.assign(f.provider, { currency: "gbp", items: { object: "list", has_more: false,
        data: [{ current_period_start: start, current_period_end: end, price: recurringPrice("price_year", 9900, "year"), quantity: 1 }] } });
      Object.assign(f.invoices[0], { currency: "gbp", hosted_invoice_url: HOSTED, amount_due: 9900, amount_paid: 0, amount_remaining: 9900,
        lines: { object: "list", has_more: false, data: [subscriptionLine("price_year", 9900, start, end)] }, ...over });
      f.rpc.mockImplementation(async () => ({ data: { due: null, pending: false }, error: null }));
      return f;
    }
    it("sends the adult to Stripe's page for that one invoice, and keeps the new card for later renewals", async () => {
      const f = failed();
      expect((await post("action=pay")).headers.get("location")).toBe(HOSTED);
      const writes = f.calls.filter(c => c.method !== "GET");
      expect(writes.map(c => [c.path, c.body.toString()])).toEqual([["/v1/subscriptions/sub_mine", "payment_settings%5Bsave_default_payment_method%5D=on_subscription"]]);
      expect(f.provider.cancel_at_period_end).toBe(false);
    });
    it.each([["another site's address", { hosted_invoice_url: "https://invoice.stripe.com.evil.test/i/x" }], ["an upgrade's invoice", { billing_reason: "subscription_update" }],
      ["a second unpaid bill", { older: "open" }], ["an invoice already paid", { status: "paid" }]])("refuses %s and changes nothing", async (_, over) => {
      const f = failed(over); if ("older" in over) f.invoices[1].status = "open";
      expect((await post("action=pay")).headers.get("location")).toBe("/account?result=pay-held");
      expect(f.calls.every(c => c.method === "GET")).toBe(true);
    });
    const line = (price: string, amount: number, from: number, to: number) =>
      ({ lines: { object: "list", has_more: false, data: [subscriptionLine(price, amount, now / 1000 + from, now / 1000 + to)] } });
    it.each([["another currency", { currency: "usd" }], ["another amount", { amount_due: 8900, amount_remaining: 8900 }],
      ["a part-paid bill", { amount_paid: 900, amount_remaining: 9000 }],
      ["another price", line("price_other", 9900, -3600, 365 * 86400)], ["another line amount", line("price_year", 8900, -3600, 365 * 86400)],
      ["a period already over", line("price_year", 9900, -366 * 86400, -86400)],
      ["an added line", { lines: { object: "list", has_more: false, data: Array(2).fill(line("price_year", 9900, -3600, 365 * 86400).lines.data[0]) } }],
    ])("never sends anyone to pay a bill with %s, which the payment record would refuse", async (_, over) => {
      const f = failed(over);
      expect((await post("action=pay")).headers.get("location")).toBe("/account?result=pay-held");
      expect(f.calls.every(c => c.method === "GET")).toBe(true);
    });
    it("lets a renewal be paid while the only thing unfinished is a gift refund", async () => {
      const f = failed();
      f.rpc.mockImplementation(async () => ({ data: { due: null, pending: true, gift_only: true }, error: null }));
      expect((await post("action=pay")).headers.get("location")).toBe(HOSTED);
    });
    it("refuses a membership Stripe says is not overdue, one being ended, and an account waiting for deletion", async () => {
      const f = failed(); f.provider.status = "active";
      expect((await post("action=pay")).headers.get("location")).toBe("/account?result=pay-held");
      f.provider.status = "past_due";
      for (const data of [{ due: null, pending: true }, { due: "2027-03-01T00:00:00Z", pending: false }]) {
        f.rpc.mockImplementation(async () => ({ data, error: null }));
        expect((await post("action=pay")).headers.get("location")).toBe("/account?result=pay-held");
      }
      expect(f.calls.every(c => c.method === "GET")).toBe(true);
    });
  });
  it("can cancel and resume while Stripe retries a failed renewal (past_due)", async () => {
    const f = pastDue();
    expect(await renewalInstructions(null)).toContain('"Cancel renewal" only stops future renewals');
    expect((await post("action=cancel")).headers.get("location")).toBe("/account?result=cancelled");
    expect(f.provider.cancel_at_period_end).toBe(true);
    expect(f.invoices.map((i) => i.status)).toEqual(["open", "open"]);
    expect((await post("action=resume")).headers.get("location")).toBe("/account?result=resumed");
  });
  it("directs an already-paid renewal to its account refund button, which ends and refunds in full", async () => {
    const f = fixture({ renewal: true, paidAt: new Date(now).toISOString() });
    expect(await renewalInstructions(new Date(f.payRow.paid_at))).toContain('choose "Refund this payment" next to this renewal');
    expect((await post("action=refund&invoice=in_first")).headers.get("location")).toBe("/account?result=refunded&invoice=in_first");
    expect(f.provider.status).toBe("canceled");
    const refund = f.calls.find((c) => c.path === "/v1/refunds")!;
    expect(Object.fromEntries(refund.body)).toMatchObject({ payment_intent: f.payRow.payment_id, amount: "9900" });
  });
  it("refuses end-now for an active membership or a renewal that recovered at Stripe", async () => {
    const f = fixture();
    expect((await post("action=end-now")).headers.get("location")).toBe("/account?result=held");
    expect(f.calls).toHaveLength(0);
    f.subRow.status = "past_due";
    expect((await post("action=end-now")).headers.get("location")).toBe("/account?result=held");
    expect(f.calls.map((c) => c.method)).toEqual(["GET"]);
  });
  it.each(["cancel", "resume", "end-now", "pay"])("refuses %s from a page showing an earlier membership, and changes nothing", async action => {
    const f = action === "end-now" || action === "pay" ? pastDue() : fixture();
    const held = `/account?result=${action === "pay" ? "pay-held" : "held"}`;
    expect((await post(`action=${action}&membership=row0`)).headers.get("location")).toBe(held);
    expect(f.calls.filter(c => c.method !== "GET")).toHaveLength(0);
    expect(f.rpc.mock.calls.some(([name]) => name === "kwn_request_cancellation" || name === "kwn_resume")).toBe(false);
  });
  it.each([
    ["still being taken", "active", null, ["void", "void"], []],
    ["taken a moment before we were told", "active", -30, ["paid", "void"], ["kws-refund-pi_renew"]],
    ["failed while the page was open", "past_due", null, ["void", "void"], []],
  ] as const)("ends a renewal whose payment is %s, and gives back anything taken for it", async (_name, provider, taken, invoices, refunds) => {
    const f = fixture(taken === null ? {} : { capture: { at: now / 1000 + taken } });
    f.provider.status = provider;
    f.payRow.period_end = new Date(now - 3600_000).toISOString();
    const response = await post("action=end-now");
    expect(response.headers.get("location")).toBe("/account?result=ended");
    expect(f.rpc).toHaveBeenCalledWith("kwn_request_cancellation", expect.objectContaining({ kind: "end-now", sent_at: new Date(now).toISOString() }));
    expect(f.provider.status).toBe("canceled");
    expect(f.invoices.map(i => i.status)).toEqual(invoices);
    expect(f.calls.filter(c => c.path === "/v1/refunds").map(c => c.key)).toEqual(refunds);
    expect(await follow(response)).toContain("Nothing more will be taken for this membership.");
  });
  it("cancelling the contract inside its legal period refunds every payment made under it", async () => {
    const f = fixture();
    f.extraPay.push({ ...f.payRow, invoice_id: "in_up", payment_id: "pi_up", amount_pence: 13607, renewal: true, paid_at: "2027-01-27T12:00:00Z" });
    Object.assign(f.subRow, { plan: "plus-year", checkout_plan: "family-year", upgrade_invoice: "in_up" });
    expect((await post("action=refund&invoice=in_first")).headers.get("location")).toBe("/account?result=refunded&invoice=in_first");
    // The payment asked for goes last: once it is recorded as refunded, a retry has nothing left to look at.
    expect(f.calls.filter(c => c.path === "/v1/refunds").map(c => [c.body.get("payment_intent"), c.body.get("amount")])).toEqual([["pi_up", "13607"], ["pi_first", "9900"]]);
  });
  it("refunding the Plus upgrade alone, or a Family payment past its legal period, touches no other payment", async () => {
    for (const [invoice, contract] of [["in_up", "2027-01-25T12:00:00Z"], ["in_first", "2026-02-01T12:00:00Z"]]) {
      const f = fixture({ renewal: invoice === "in_first" });
      Object.assign(f.payRow, { contract_made: contract, dispatched_at: f.payRow.paid_at });
      f.extraPay.push({ ...f.payRow, invoice_id: "in_up", payment_id: "pi_up", amount_pence: 13607, renewal: true, paid_at: "2027-01-27T12:00:00Z" });
      Object.assign(f.subRow, { plan: "plus-year", checkout_plan: "family-year", upgrade_invoice: "in_up" });
      await post(`action=refund&invoice=${invoice}`);
      expect(f.calls.filter(c => c.path === "/v1/refunds").map(c => c.body.get("payment_intent"))).toEqual([invoice === "in_up" ? "pi_up" : "pi_first"]);
    }
  });
  it("a second refund the card refuses goes to support and doesn't hold up the one asked for", async () => {
    const f = fixture();
    f.extraPay.push({ ...f.payRow, invoice_id: "in_later", payment_id: "pi_later", renewal: true, paid_at: "2027-01-27T12:00:00Z" });
    const real = f.fetcher.getMockImplementation()!;
    f.fetcher.mockImplementation(async (input, init) => String(init?.body ?? "").includes("payment_intent=pi_later") ? new Response("{}", { status: 400 }) : real(input, init));
    expect((await post("action=refund&invoice=in_first")).headers.get("location")).toBe("/account?result=held");
    expect(f.rpc).toHaveBeenCalledWith("kws_hold_refund", expect.objectContaining({ payment: "pi_later", gave_up: true }));
    expect(f.calls.filter(c => c.path === "/v1/refunds").map(c => c.body.get("payment_intent"))).toEqual(["pi_first"]);
  });
  it("a later payment already refunded in part goes to support and doesn't hold up the one asked for", async () => {
    const f = fixture();
    f.extraPay.push({ ...f.payRow, invoice_id: "in_later", payment_id: "pi_later", renewal: true, paid_at: "2027-01-27T12:00:00Z" });
    const real = f.fetcher.getMockImplementation()!;
    f.fetcher.mockImplementation(async (input, init) => init?.method !== "POST" && String(input).includes("/v1/refunds?payment_intent=pi_later")
      ? Response.json({ object: "list", has_more: false, data: [{ id: "re_part", object: "refund", payment_intent: "pi_later", currency: "gbp", amount: 1000, status: "succeeded" }] }) : real(input, init));
    expect((await post("action=refund&invoice=in_first")).headers.get("location")).toBe("/account?result=held");
    // The whole payment is owed, so the hold is for all of it. Support takes off what has gone back already.
    expect(f.rpc).toHaveBeenCalledWith("kws_hold_refund", { payment: "pi_later", refund: null, amount: 9900, gave_up: true, whole: 9900 });
    expect(f.calls.filter(c => c.path === "/v1/refunds").map(c => c.body.get("payment_intent"))).toEqual(["pi_first"]);
  });
  it.each(["unpaid", "paused", "incomplete"])("ends %s with the same cutoff and invoice reconciliation", async status => {
    const f = fixture();
    f.provider.status = f.subRow.status = status;
    const result = await post("action=end-now");
    expect(result.headers.get("location")).toBe("/account?result=ended");
    expect(f.provider.cancellation_details.comment).toBe("kws-end-now:" + now / 1000);
    expect(f.invoices.map(i => i.status)).toEqual(["void", "void"]);
    expect(f.calls.some(c => c.path === "/v1/refunds")).toBe(false);
    expect(f.subRow.ended_at).toBeNull();
    // Our own record still says paused or unpaid until Stripe's message arrives (Astra roll-80 Q03 J01-2).
    expect(await follow(result)).toContain("Nothing more will be taken for this membership.");
  });
  it("ends immediately even with cancellation scheduled, voids every open invoice and leaves local changes to webhooks", async () => {
    const f = pastDue();
    f.subRow.cancel_at_period_end = f.provider.cancel_at_period_end = true;
    const response = await post("action=end-now");
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/account?result=ended");
    expect(f.calls.filter((c) => c.method !== "GET").map((c) => `${c.method} ${c.path}`)).toEqual([
      "DELETE /v1/subscriptions/sub_mine", "POST /v1/invoices/in_renewal/void", "POST /v1/invoices/in_older/void",
    ]);
    expect(f.provider.cancellation_details.comment).toMatch(/^kws-end-now:\d+$/);
    expect(f.invoices.map((i) => i.status)).toEqual(["void", "void"]);
    expect(f.subRow).toMatchObject({ status: "past_due", ended_at: null });
    expect(f.payRow.refunded).toBe(false);
    const html = await follow(response);
    expect(html).toContain("Your membership has ended.");
    expect(html).toContain("Nothing more will be taken for this membership.");
    expect(html).not.toContain(">End now</button>");
    expect(html).not.toContain(">Cancel renewal</button>");
  });
  it.each([0, 1])("refunds a renewal captured %i seconds after end-now starts, even if the charge was created earlier", async (delay) => {
    vi.setSystemTime(now + 500); // Stripe reports whole seconds, including the second the request began.
    const f = pastDue({ at: now / 1000 + delay });
    expect(await renewalInstructions(null)).toContain("automatically refund the full £99");
    const response = await post("action=end-now");
    expect(response.headers.get("location")).toBe("/account?result=ended");
    expect(f.provider.status).toBe("canceled");
    expect(f.invoices.map((i) => i.status)).toEqual(["paid", "void"]);
    const posts = f.calls.filter((c) => c.method === "POST");
    expect(posts.map((c) => c.path)).toEqual(["/v1/invoices/in_older/void", "/v1/refunds"]);
    expect(Object.fromEntries(posts[1].body)).toEqual({ payment_intent: "pi_renew", amount: "9900", reason: "requested_by_customer" });
    expect(posts[1].key).toBe("kws-refund-pi_renew");
    expect(await follow(response)).toContain("Nothing more will be taken for this membership.");
  });
  it("keeps the first cutoff when a failed refund is retried", async () => {
    const f = pastDue({ at: now / 1000 });
    f.failures.add("POST /v1/refunds");
    expect((await post("action=end-now")).headers.get("location")).not.toBe("/account?result=ended");
    expect(f.provider.cancellation_details.comment).toMatch(/^kws-end-now:\d+$/);
    f.failures.delete("POST /v1/refunds");
    vi.setSystemTime(now + 60_000); // the retry starts long after the payment was captured
    const response = await post("action=end-now");
    expect(response.headers.get("location")).toBe("/account?result=ended");
    expect(f.calls.filter((c) => c.method === "POST" && c.path === "/v1/refunds" && c.body.get("payment_intent") === "pi_renew").length).toBeGreaterThan(0);
    expect(await follow(response)).toContain("Nothing more will be taken for this membership.");
  });
  it("never finishes around a renewal taken before end-now that we hold no record of, and leaves one we do hold to its own refund", async () => {
    const f = pastDue({ at: now / 1000 - 1 });
    expect((await post("action=end-now")).headers.get("location")).toBe("/account?result=held");
    expect(f.rpc.mock.calls.some(([name]) => name === "kwn_complete_cancellation")).toBe(false);
    f.extraPay.push({ ...f.payRow, invoice_id: "in_renewal", payment_id: "pi_renew", renewal: true, paid_at: new Date(now - 1000).toISOString() });
    expect((await post("action=end-now")).headers.get("location")).toBe("/account?result=ended");
    expect(f.calls.some((c) => c.path === "/v1/charges/ch_renew")).toBe(true);
    expect(f.rpc).toHaveBeenCalledWith("kwe_end_refunds", { request_key: "ack1", refunds: ["in_first", "in_renewal"] });
    expect(f.calls.some((c) => c.path === "/v1/refunds")).toBe(false);
  });
  it.each([{ at: now / 1000, refunded: 1000 }, { at: null }])("holds a partial refund or unverifiable capture during end-now (%j)", async (capture) => {
    const f = pastDue(capture);
    // To the account page, which says it is unfinished and how to reach us (Astra roll-96 Q15 J01-4).
    expect((await post("action=end-now")).headers.get("location")).toBe("/account?result=held");
    expect(f.calls.some((c) => c.path === "/v1/refunds")).toBe(false);
  });
  it("holds a failed Stripe cancellation without voiding or updating local records", async () => {
    const f = pastDue();
    f.failures.add("DELETE /v1/subscriptions/sub_mine");
    const response = await post("action=end-now");
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/account?result=held");
    expect(f.calls.map((c) => c.method)).toEqual(["GET", "DELETE"]);
    expect(f.subRow).toMatchObject({ status: "past_due", ended_at: null });
    expect(f.payRow.refunded).toBe(false);
    const html = await follow(response);
    expect(html).toContain("data-unconfirmed");
    expect(html).not.toContain("Nothing more will be taken");
  });
  it("holds a failed void and retries just the outstanding invoice after the cancellation webhook", async () => {
    const f = pastDue();
    f.failures.add("POST /v1/invoices/in_older/void");
    const failed = await post("action=end-now");
    expect(failed.headers.get("location")).toBe("/account?result=held");
    expect(f.subRow).toMatchObject({ status: "past_due", ended_at: null });
    expect(f.invoices.map((i) => i.status)).toEqual(["void", "open"]);
    f.subRow.status = "canceled"; f.subRow.ended_at = new Date(now).toISOString();
    const html = await follow(failed);
    expect(html).toContain(">Finish cancelling payment</button>");
    expect(html).not.toContain("Nothing more will be taken");
    f.failures.clear();
    expect((await post("action=end-now")).headers.get("location")).toBe("/account?result=ended");
    expect(f.calls.filter((c) => c.method === "DELETE")).toHaveLength(1);
    expect(f.calls.filter((c) => c.method === "POST").map((c) => [c.path, c.key])).toEqual([
      ["/v1/invoices/in_renewal/void", null], ["/v1/invoices/in_older/void", null], ["/v1/invoices/in_older/void", null],
    ]);
    expect(f.invoices.every((i) => i.status === "void")).toBe(true);
  });
  it("does not report success if Stripe acknowledges a void but still lists an open invoice", async () => {
    const f = pastDue();
    f.failures.add("still-open");
    const response = await post("action=end-now");
    expect(response.headers.get("location")).toBe("/account?result=held");
    const html = await follow(response);
    expect(html).toContain("Your renewal payment is still due.");
    expect(html).not.toContain("Nothing more will be taken");
  });
  it("never voids another membership's invoice or finishes a different kind of cancellation", async () => {
    const f = pastDue();
    f.invoices[0].parent.subscription_details.subscription = "sub_elsewhere";
    expect((await post("action=end-now")).headers.get("location")).toBe("/account?result=held");
    expect(f.calls.some((c) => c.method === "POST")).toBe(false);
    f.provider.cancellation_details.comment = "kws-refund:pi_first";
    f.calls.length = 0;
    expect((await post("action=end-now")).headers.get("location")).toBe("/account?result=held");
    expect(f.calls.map((c) => c.method)).toEqual(["GET"]);
  });
  it("refuses a refund after the window, without touching Stripe", async () => {
    const f = fixture({ paidAt: "2027-01-10T12:00:00Z" });
    expect((await post("action=refund&invoice=in_first")).headers.get("location")).toBe("/account?result=held");
    expect(f.calls.filter((c) => c.method !== "GET")).toHaveLength(0);
  });
  it("maps delayed collection and earlier notice evidence from the ledger to the account and refund action", async () => {
    const f = fixture({ renewal: true, paidAt: "2028-01-25T12:00:00Z" });
    Object.assign(f.payRow, { contract_made: "2027-01-05T12:00:00Z", renewed_at: "2028-01-05T12:00:00Z",
      dispatched_at: "2028-01-05T12:01:00Z", cancel_info_at: "2028-01-06T12:01:00Z", period_end: "2029-01-05T12:00:00Z" });
    vi.setSystemTime(new Date("2028-02-08T23:59:59Z"));
    const html = renderToStaticMarkup(await AccountPage({}));
    expect(html).toContain("the end of 19 January 2028 (UK time)");
    expect(html).toContain("the end of 8 February 2028 (UK time)");
    expect(html).toContain(">Refund this payment</button>");
    vi.setSystemTime(new Date("2028-02-09T00:00:00Z"));
    expect((await post("action=refund&invoice=in_first")).headers.get("location")).toBe("/account?result=held");
    expect(f.calls.filter(c => c.method !== "GET")).toHaveLength(0);
  });
  it("a renewal can be refunded to the end of the 14th UK day after it, even after 14 x 24 hours", () => {
    const payment = { invoice: "in_r", paymentId: "pi_r", amountPence: 9900, renewal: true, paidAt: "2028-01-18T22:30:00Z",
      periodEnd: "2029-01-18T00:00:00Z", refunded: false, cancelInfoAt: "2028-01-18T22:31:00Z" };
    expect(paymentRefund(payment, new Date("2028-02-01T23:00:00Z")).right).toBe("commercial");
    expect(paymentRefund(payment, new Date("2028-02-01T23:00:00Z")).until?.toISOString()).toBe("2028-02-02T00:00:00.000Z");
    expect(paymentRefund(payment, new Date("2028-02-02T00:00:01Z")).right).toBeNull();
  });
  it("acts only on the signed-in adult's own membership; a form naming another invoice is held", async () => {
    let f = fixture({ otherAdult: true });
    expect((await post("action=cancel")).headers.get("location")).toBe("/account?result=held");
    expect(f.calls).toHaveLength(0);
    f = fixture();
    expect((await post("action=refund&invoice=in_someone_else")).headers.get("location")).toBe("/account?result=held");
    expect(f.calls).toHaveLength(0);
  });
  it("refuses cross-site posts, odd forms and signed-out adults", async () => {
    const f = fixture();
    expect((await post("action=cancel", "https://evil.test")).status).toBe(403);
    expect((await post("action=cancel&user=x")).status).toBe(400);
    expect((await post("action=end-now&invoice=in_renewal")).status).toBe(400);
    expect((await post("action=refund")).status).toBe(400);
    expect((await post("action=delete")).status).toBe(400);
    vi.mocked(getAdultSession).mockResolvedValueOnce({ status: "absent", user: null });
    expect((await post("action=cancel")).headers.get("location")).toBe("/sign-in?next=%2Faccount");
    expect(f.calls).toHaveLength(0);
  });
});

const secret = "x".repeat(40);
function scheduled(mode = "send", token = secret) {
  vi.stubEnv("NOTICES_JOB_SECRET", secret);
  return runJob(new Request(APP + "/api/ops/notices", {
    method: "POST", headers: { authorization: "Bearer " + token }, body: JSON.stringify({ mode, only: "cancellations" }),
  }));
}
const work = { key: "case1", user_id: "adult", subscription_id: "row1", action: "refund", invoice_id: "in_first",
  channel: "email", notified_at: "2027-01-18T12:00:00Z", billing_pending: true, ack_state: "unknown" };
describe("scheduled cancellation recovery", () => {
  it("leaves Stripe alone when the member resumes after the work list was read", async () => {
    const f = fixture();
    const send = vi.fn();
    vi.mocked(senderFromEnv).mockReturnValue({ name: "outbox", send });
    let resumed = false;
    f.rpc.mockImplementation(async (name, args) => {
      if (["kwn_due_acks", "kws_gift_refund_work", "kws_payment_work"].includes(name)) return { data: [] };
      if (name === "kwn_cancellation_work") {
        const snapshot = { ...work, action: "cancel", invoice_id: null, ack_state: "delivered" };
        // The initial cancellation finishes and the member undoes it before recovery gets the snapshot.
        f.provider.cancel_at_period_end = true;
        const response = await post("action=resume");
        resumed = response.headers.get("location") === "/account?result=resumed";
        return { data: [snapshot] };
      }
      if (name === "kwn_claim_renewal" && args.request_key === work.key) return { data: !resumed };
      if (name === "kwn_complete_cancellation") return { data: !resumed };
      return { data: true };
    });
    const result = await (await scheduled()).json();
    expect(resumed).toBe(true);
    expect(f.provider.cancel_at_period_end).toBe(false);
    expect(f.calls.map(c => c.method)).toEqual(["GET", "POST"]);
    const undo = f.rpc.mock.calls.findIndex(([name]) => name === "kwn_resume");
    const release = f.rpc.mock.calls.findIndex(([name]) => name === "kwn_release_renewal");
    expect(f.rpc.mock.invocationCallOrder[undo]).toBeLessThan(f.fetcher.mock.invocationCallOrder[0]);
    expect(f.rpc.mock.invocationCallOrder[release]).toBeGreaterThan(f.fetcher.mock.invocationCallOrder[1]);
    expect(f.rpc.mock.calls[release][1]).toEqual({ sub: "row1", claim_id: f.rpc.mock.calls[undo][1].claim_id });
    expect(f.rpc).toHaveBeenCalledWith("kwn_claim_renewal", { sub: "row1", request_key: work.key, claim_id: expect.any(String) });
    expect(f.rpc.mock.calls.some(([name]) => name === "kwn_complete_cancellation")).toBe(false);
    expect(result).toMatchObject({ recovered: 0, needsSupport: 0 });
    expect(send).not.toHaveBeenCalled();
  });
  async function queuedDuringOutage(action: "cancel" | "end-now" | "refund", capture: RenewalCapture, mailDown = false) {
    const f = action === "end-now" || capture.outstanding ? pastDue(capture) : fixture({ capture });
    const invoice = action === "refund" ? "in_first" : null;
    if (mailDown) vi.mocked(senderFromEnv).mockReturnValue(null);
    if (action === "cancel" && !capture.outstanding) f.subRow.current_period_end = new Date(now + 1000).toISOString();
    f.failures.add("GET /v1/subscriptions/sub_mine");
    const notifiedAt = new Date().toISOString();
    const response = await post(invoice ? "action=refund&invoice=in_first" : `action=${action}`);
    expect(response.headers.get("location")).toBe("/account?result=held");
    expect(f.rpc.mock.calls.map(([name]) => name)).toEqual(action === "cancel"
      ? ["kwn_request_cancellation", "kwn_claim_renewal", "kwn_release_renewal"] : ["kwn_request_cancellation"]);
    expect(f.rpc).toHaveBeenCalledWith("kwn_request_cancellation", expect.objectContaining({ kind: action, invoice }));
    if (action === "cancel") {
      expect(f.rpc.mock.invocationCallOrder[1]).toBeLessThan(f.fetcher.mock.invocationCallOrder[0]);
      expect(f.rpc.mock.invocationCallOrder[2]).toBeGreaterThan(f.fetcher.mock.invocationCallOrder[0]);
      expect(f.rpc.mock.calls[2][1]).toEqual({ sub: "row1", claim_id: f.rpc.mock.calls[1][1].claim_id });
    }
    f.failures.clear();
    f.invoices[0].status = "paid";
    f.provider.status = f.subRow.status = "active";
    if (action === "cancel") {
      if (!capture.outstanding) f.subRow.current_period_end = "2028-02-01T12:00:01.000Z";
      f.provider.cancel_at = Date.parse(f.subRow.current_period_end) / 1000;
    }
    vi.setSystemTime(now + 2000);
    const send = vi.fn().mockResolvedValue({ id: "alert" });
    if (!mailDown) vi.mocked(senderFromEnv).mockReturnValue({ name: "outbox", send });
    const row = { ...work, key: "ack1", channel: "account", action, invoice_id: invoice,
      notified_at: notifiedAt, ack_state: mailDown ? "queued" : "delivered" };
    f.rpc.mockImplementation(async name => ({ data: name === "kwn_cancellation_work" ? [row] : ["kwn_due_acks", "kws_gift_refund_work", "kws_payment_work"].includes(name) ? [] : true }));
    return { ...f, send };
  }
  it("reconciles charges and completes a queued renewal stop after Stripe has ended the subscription", async () => {
    const f = await queuedDuringOutage("cancel", { at: now / 1000 + 1 });
    f.provider.status = "canceled";
    f.provider.ended_at = now / 1000 + 2;
    expect(await (await scheduled()).json()).toMatchObject({ recovered: 1, needsSupport: 0 });
    expect(f.calls.filter(c => c.method !== "GET").map(c => c.key)).toEqual(["kws-refund-pi_renew"]);
    expect(f.rpc).toHaveBeenCalledWith("kwn_complete_cancellation", { request_key: "ack1", live_end: null, unpaid: false });
    const refund = f.calls.findIndex(c => c.key === "kws-refund-pi_renew");
    const completion = f.rpc.mock.calls.findIndex(([name]) => name === "kwn_complete_cancellation");
    expect(f.rpc.mock.invocationCallOrder[completion]).toBeGreaterThan(f.fetcher.mock.invocationCallOrder[refund]);
  });
  it("keeps a past-due membership through period end when Stripe collects after cancel renewal", async () => {
    const f = await queuedDuringOutage("cancel", { at: now / 1000 + 1, outstanding: true });
    expect(await (await scheduled()).json()).toMatchObject({ recovered: 1, needsSupport: 0 });
    expect(f.calls.some(c => c.path === "/v1/refunds" || c.method === "DELETE")).toBe(false);
    expect(f.provider).toMatchObject({ status: "active", cancel_at_period_end: true, ended_at: null });
    expect(f.rpc).toHaveBeenCalledWith("kwn_complete_cancellation", {
      request_key: "ack1", live_end: "2028-01-18T00:00:00.000Z", unpaid: false,
    });
  });
  it("refunds only the new renewal when Stripe collects both invoices after cancel renewal", async () => {
    const f = await queuedDuringOutage("cancel", { at: now / 1000 + 1 });
    f.invoices[1].status = "paid";
    f.invoices[1].created = now / 1000 + 1; // Late invoice for a period already under way.
    expect(await (await scheduled()).json()).toMatchObject({ recovered: 1, needsSupport: 0 });
    expect(f.calls.filter(c => c.path === "/v1/refunds").map(c => c.key)).toEqual(["kws-refund-pi_renew"]);
  });
  it("leaves an invoice created before cancellation alone even if its period starts later", async () => {
    const f = await queuedDuringOutage("cancel", { at: now / 1000 + 1 });
    f.invoices[0].created = now / 1000 - 1;
    expect(await (await scheduled()).json()).toMatchObject({ recovered: 1, needsSupport: 0 });
    expect(f.calls.some(c => c.path === "/v1/refunds")).toBe(false);
  });
  it("flags a renewal starting exactly at notification without refunding it automatically", async () => {
    const f = await queuedDuringOutage("cancel", { at: now / 1000 + 1 });
    f.invoices[0].lines.data[0].period.start = now / 1000;
    expect(await (await scheduled()).json()).toMatchObject({ recovered: 0, needsSupport: 1 });
    expect(f.calls.some(c => c.path === "/v1/refunds")).toBe(false);
  });
  it("flags a renewal created in the same second as a cancellation notified 500ms into that second", async () => {
    vi.setSystemTime(now + 500);
    const f = await queuedDuringOutage("cancel", { at: now / 1000 + 1 });
    f.invoices[0].created = now / 1000;
    f.invoices[0].lines.data[0].period.start = now / 1000;
    expect(await (await scheduled()).json()).toMatchObject({ recovered: 0, needsSupport: 1 });
    expect(f.calls.some(c => c.path === "/v1/refunds")).toBe(false);
  });
  it.each(["cancel", "end-now", "refund"] as const)("refunds the intervening renewal before completing %s with email down", async action => {
    const f = await queuedDuringOutage(action, { at: now / 1000 + 1 }, true);
    expect((await scheduled()).status).toBe(503); // Mail is still unavailable.
    expect(f.rpc.mock.calls.some(([name]) => name === "kwn_claim")).toBe(false);
    const refunds = f.calls.filter(c => c.path === "/v1/refunds" && c.method === "POST");
    expect(refunds.map(c => c.key)).toEqual(action === "refund" ? ["kws-refund-pi_first", "kws-refund-pi_renew"] : ["kws-refund-pi_renew"]);
    const renewal = f.calls.findIndex(c => c.key === "kws-refund-pi_renew");
    const completion = f.rpc.mock.calls.findIndex(([name]) => name === "kwn_complete_cancellation");
    expect(f.rpc.mock.invocationCallOrder[completion]).toBeGreaterThan(f.fetcher.mock.invocationCallOrder[renewal]);
  });
  it("uses the queued date when the member retries cancel before the scheduler", async () => {
    const f = await queuedDuringOutage("cancel", { at: now / 1000 + 1 }, true);
    f.rpc.mockResolvedValueOnce({ data: [{ key: "ack1", notified_at: new Date(now).toISOString() }] });
    expect((await post("action=cancel")).headers.get("location")).toBe("/account?result=cancelled");
    expect(f.calls.filter(c => c.path === "/v1/refunds").map(c => c.key)).toEqual(["kws-refund-pi_renew"]);
    expect(f.rpc).toHaveBeenCalledWith("kwn_complete_cancellation", { request_key: "ack1", live_end: f.subRow.current_period_end, unpaid: false });
  });
  it("keeps a renewal stop open for support when the intervening refund is pending", async () => {
    const f = await queuedDuringOutage("cancel", { at: now / 1000 + 1 });
    f.failures.add("pending");
    expect(await (await scheduled()).json()).toMatchObject({ recovered: 0, needsSupport: 1 });
    expect(f.rpc.mock.calls.some(([name]) => name === "kwn_complete_cancellation")).toBe(false);
    expect(f.send).toHaveBeenCalledWith(expect.objectContaining({ to: "hello@keepwise.uk", text: expect.stringContaining("ack1") }));
  });
  it("honours a queued end-now after Stripe collects the overdue renewal and the membership becomes active", async () => {
    const f = await queuedDuringOutage("end-now", { at: now / 1000 + 1, outstanding: true });
    expect(await (await scheduled()).json()).toMatchObject({ recovered: 1, needsSupport: 0 });
    expect(f.provider.status).toBe("canceled");
    expect(f.provider.cancellation_details.comment).toBe(`kws-end-now:${now / 1000}`);
    expect(f.invoices[1].status).toBe("void");
    expect(f.calls.filter(c => c.path === "/v1/refunds").map(c => c.key)).toEqual(["kws-refund-pi_renew"]);
    expect(f.rpc).toHaveBeenCalledWith("kwn_complete_cancellation", expect.objectContaining({ request_key: "ack1" }));
  });
  it("finishes a queued end-now for a renewal taken before the request", async () => {
    const f = fixture({ capture: { at: now / 1000 - 30 } });
    f.payRow.period_end = new Date(now - 3600_000).toISOString();
    vi.mocked(senderFromEnv).mockReturnValue({ name: "outbox", send: vi.fn().mockResolvedValue({ id: "alert" }) });
    f.rpc.mockImplementation(async name => ({ data: name === "kwn_cancellation_work" ? [{ ...work, key: "ack1", channel: "account", action: "end-now",
      invoice_id: null, notified_at: new Date(now).toISOString(), ack_state: "delivered" }] : ["kwn_due_acks", "kws_gift_refund_work", "kws_payment_work"].includes(name) ? [] : true }));
    expect(await (await scheduled()).json()).toMatchObject({ recovered: 1 });
    expect(f.calls.filter(c => c.path === "/v1/refunds").map(c => c.key)).toEqual(["kws-refund-pi_renew"]);
  });
  it("gives back a first payment after the same press has already ended the membership (deleting now, roll-152 D507)", async () => {
    const f = fixture(); const request = { notified_at: new Date(now).toISOString() }; const db = vi.mocked(getDb)()!;
    const sub = (await memberSubscription(db, { id: "adult" }))!; expect(deletionRefunds(sub, new Date(now)).map(p => p.invoice)).toEqual(["in_first"]);
    expect(await processCancellation(db, sub, { ...request, key: "end", action: "end-now", invoice_id: null }, "recovery")).toBe(true);
    expect(f.provider).toMatchObject({ status: "canceled", cancellation_details: { comment: `kws-end-now:${now / 1000}` } }); expect(f.calls.some(c => c.path === "/v1/refunds")).toBe(false);
    // The hourly job can get to it after the 14 days: the press was in time.
    vi.setSystemTime(now + 20 * 86_400_000); expect(deletionRefunds(sub, new Date())).toEqual([]);
    expect(await processCancellation(db, sub, { ...request, key: "back", action: "refund", invoice_id: "in_first" }, "recovery")).toBe(true);
    expect(f.calls.filter(c => c.path === "/v1/refunds").map(c => [c.body.get("payment_intent"), c.body.get("amount")])).toEqual([["pi_first", "9900"]]);
    expect(f.calls.filter(c => c.method === "DELETE")).toHaveLength(1); expect(f.rpc).toHaveBeenCalledWith("kwn_complete_cancellation", expect.objectContaining({ request_key: "back" }));
  });
  it("finds a first payment Stripe never told us about before the ending completes, and dates its refund by the press (roll-158 Q02 J01-1)", async () => {
    const paidAt = Date.parse("2027-01-25T12:00:00Z") / 1000; const f = fixture({ paidAt: "2027-01-25T12:00:00Z" });
    Object.assign(f.payRow, { subscription_id: "not told", contract_made: "2027-01-25T12:00:00Z", cancel_info_at: null, dispatched_at: null, info_duty_met: false });
    f.binding.access_starts = f.binding.contract_made = "2027-01-25T12:00:00Z";
    const first = { object: "invoice", id: "in_first", livemode: false, status: "paid", currency: "gbp", billing_reason: "subscription_create", created: paidAt, customer: "cus_1", amount_due: 9900, amount_paid: 9900, amount_remaining: 0,
      parent: { type: "subscription_details", subscription_details: { subscription: "sub_mine" } }, lines: { object: "list", has_more: false, data: [{ parent: { type: "subscription_item_details", subscription_item_details: { proration: false } },
        pricing: { type: "price_details", price_details: { price: "price_year" } }, quantity: 1, currency: "gbp", amount: 9900, period: { start: paidAt, end: paidAt + 365 * 86400 } }] },
      payments: { object: "list", has_more: false, data: [{ object: "invoice_payment", invoice: "in_first", amount_paid: 9900, currency: "gbp", status: "paid", status_transitions: { paid_at: paidAt }, payment: { type: "payment_intent", payment_intent: "pi_first" } }] } };
    const real = f.fetcher.getMockImplementation()!; let down = true;
    f.fetcher.mockImplementation(async (input, init) => {
      const url = new URL(String(input)); const get = (init?.method ?? "GET") === "GET";
      if (get && url.pathname === "/v1/invoices" && url.searchParams.get("status") === "paid") return Response.json({ object: "list", has_more: false, data: [first] });
      if (get && url.pathname === "/v1/invoices/in_first") return down ? new Response("down", { status: 500 }) : Response.json(first);
      if (url.pathname === "/v1/payment_intents/pi_first") return Response.json({ object: "payment_intent", id: "pi_first", livemode: false, status: "succeeded", amount: 9900, amount_received: 9900, currency: "gbp", latest_charge: "ch_first" });
      if (url.pathname === "/v1/charges/ch_first") return Response.json({ object: "charge", id: "ch_first", livemode: false, payment_intent: "pi_first", created: paidAt, status: "succeeded", paid: true, captured: true, amount: 9900, amount_captured: 9900,
        currency: "gbp", refunded: false, amount_refunded: 0, balance_transaction: null });
      return real(input, init);
    });
    f.rpc.mockImplementation(async (name) => { if (name === "kws_apply_event") f.payRow.subscription_id = "row1"; return { data: true }; });
    const db = vi.mocked(getDb)()!; const sub = (await memberSubscription(db, { id: "adult" }))!; expect(sub.payments).toEqual([]); // So the press itself stored no refund.
    const end = { key: "end", action: "end-now", invoice_id: null, notified_at: new Date(now).toISOString() } as const; const names = () => f.rpc.mock.calls.map(([name]) => name);
    await expect(processCancellation(db, sub, end, "recovery")).rejects.toThrow(); expect(names()).not.toContain("kwn_complete_cancellation");
    // Tried again long after the 14 days: the press was in time.
    down = false; vi.setSystemTime(now + 60 * 86_400_000); f.rpc.mockClear();
    expect(await processCancellation(db, sub, end, "recovery")).toBe(true);
    expect(names()).toEqual(["kws_apply_event", "kwe_end_refunds", "kwn_complete_cancellation"]);
    expect(f.rpc).toHaveBeenCalledWith("kws_apply_event", expect.objectContaining({ e: expect.objectContaining({ kind: "invoice_paid", invoice: "in_first", renewal: false, paidAt: new Date(paidAt * 1000).toISOString() }) }));
    expect(f.rpc).toHaveBeenCalledWith("kwe_end_refunds", { request_key: "end", refunds: ["in_first"] });
  });
  it("gives the same refunds when a membership is ended after a failed renewal (roll-158 Q02 J01-2)", async () => {
    const f = pastDue(); expect((await post("action=end-now")).headers.get("location")).toBe("/account?result=ended");
    expect(f.rpc).toHaveBeenCalledWith("kwe_end_refunds", { request_key: "ack1", refunds: ["in_first"] });
    // One that can't be stored leaves the ending open, and no payment is given back outside its time.
    for (const [answer, paid, result, asked] of [[{ data: false }, "2027-01-25T12:00:00Z", "held", true], [{ data: true }, "2026-11-25T12:00:00Z", "ended", false]] as const) {
      const g = pastDue(); Object.assign(g.payRow, { paid_at: paid, cancel_info_at: paid }); const real = g.rpc.getMockImplementation()!;
      g.rpc.mockImplementation(async (name, args) => name === "kwe_end_refunds" ? answer : real(name, args));
      expect((await post("action=end-now")).headers.get("location")).toBe(`/account?result=${result}`); expect(g.rpc.mock.calls.some(([name]) => name === "kwe_end_refunds")).toBe(asked);
    }
  });
  it("gives back an upgrade too, once, whether or not the Family payment goes back with it (deleting now)", async () => {
    for (const [contract, due] of [["2027-01-25T12:00:00Z", ["in_first", "in_up"]], ["2026-02-01T12:00:00Z", ["in_up"]]] as const) {
      const f = fixture({ paidAt: contract }); Object.assign(f.payRow, { contract_made: contract, dispatched_at: contract, info_duty_met: true });
      f.extraPay.push({ ...f.payRow, invoice_id: "in_up", payment_id: "pi_up", amount_pence: 13607, renewal: true, paid_at: "2027-01-27T12:00:00Z", cancel_info_at: "2027-01-27T12:00:00Z", dispatched_at: "2027-01-27T12:00:00Z" });
      Object.assign(f.subRow, { plan: "plus-year", checkout_plan: "family-year", upgrade_invoice: "in_up" });
      const real = f.fetcher.getMockImplementation()!; const back = new Map<string, number>();
      f.fetcher.mockImplementation(async (input, init) => {
        const query = new URL(String(input)).searchParams.get("payment_intent"); const body = new URLSearchParams(String(init?.body ?? ""));
        if (query && back.has(query)) return Response.json({ object: "list", has_more: false, data: [{ id: "re_1", object: "refund", payment_intent: query, livemode: false, currency: "gbp", amount: back.get(query), status: "succeeded", created: now / 1000 }] });
        if (init?.method === "POST" && body.has("payment_intent")) back.set(body.get("payment_intent")!, Number(body.get("amount")));
        return real(input, init);
      });
      const db = vi.mocked(getDb)()!; const sub = (await memberSubscription(db, { id: "adult" }))!; const refunds = deletionRefunds(sub, new Date(now)).map(p => p.invoice);
      expect(refunds).toEqual(due); const request = { notified_at: new Date(now).toISOString() };
      await processCancellation(db, sub, { ...request, key: "end", action: "end-now", invoice_id: null }, "recovery");
      for (const invoice of refunds) expect(await processCancellation(db, sub, { ...request, key: invoice, action: "refund", invoice_id: invoice }, "recovery")).toBe(true);
      expect(f.calls.filter(c => c.path === "/v1/refunds").map(c => c.body.get("payment_intent")).sort()).toEqual(due.length === 2 ? ["pi_first", "pi_up"] : ["pi_up"]);
    }
  });
  it("refunds the requested invoice and a renewal captured between notification and recovery", async () => {
    const f = await queuedDuringOutage("refund", { at: now / 1000 + 1 });
    expect(await (await scheduled()).json()).toMatchObject({ recovered: 1, needsSupport: 0 });
    expect(f.calls.filter(c => c.path === "/v1/refunds").map(c => c.key)).toEqual(["kws-refund-pi_first", "kws-refund-pi_renew"]);
    expect(f.rpc).toHaveBeenCalledWith("kwn_complete_cancellation", expect.objectContaining({ request_key: "ack1" }));
  });
  it("leaves an earlier charge alone when reconciling a queued refund", async () => {
    const f = await queuedDuringOutage("refund", { at: now / 1000 - 1 });
    expect(await (await scheduled()).json()).toMatchObject({ recovered: 1, needsSupport: 0 });
    expect(f.calls.filter(c => c.path === "/v1/refunds").map(c => c.key)).toEqual(["kws-refund-pi_first"]);
  });
  it("keeps a pending follow-on refund open after the requested refund is confirmed", async () => {
    const f = await queuedDuringOutage("refund", { at: now / 1000 + 1 });
    f.payRow.refunded = true;
    f.provider.status = "canceled";
    f.failures.add("pending");
    expect(await (await scheduled()).json()).toMatchObject({ recovered: 0, needsSupport: 1 });
    expect(f.calls.filter(c => c.path === "/v1/refunds").map(c => c.key)).toEqual(["kws-refund-pi_renew"]);
    expect(f.rpc.mock.calls.some(([name]) => name === "kwn_complete_cancellation")).toBe(false);
  });
  it("keeps an unverifiable later charge open and alerts Ben even after the requested refund is confirmed", async () => {
    const f = await queuedDuringOutage("refund", { at: null });
    f.payRow.refunded = true;
    f.provider.status = "canceled";
    expect(await (await scheduled()).json()).toMatchObject({ recovered: 0, needsSupport: 1 });
    expect(f.rpc.mock.calls.some(([name]) => name === "kwn_complete_cancellation")).toBe(false);
    expect(f.send).toHaveBeenCalledWith(expect.objectContaining({
      to: "hello@keepwise.uk", text: expect.stringMatching(/ack1.*check cancellation and refund/),
    }));
  });
  it("retries a late-read email at the sending time, escalating an ambiguous notice and unresolved refund to Ben", async () => {
    const f = fixture({ paidAt: "2027-01-15T00:00:00Z", refundFailsOnce: true });
    const send = vi.fn().mockResolvedValue({ id: "alert" });
    vi.mocked(senderFromEnv).mockReturnValue({ name: "outbox", send });
    f.rpc.mockImplementation(async name => ({ data: name === "kwn_cancellation_work" ? [work] : ["kwn_due_acks", "kws_gift_refund_work", "kws_payment_work"].includes(name) ? [] : true }));
    expect((await scheduled("send", "wrong")).status).toBe(404);
    expect((await scheduled("dry-run")).status).toBe(200);
    expect(send).not.toHaveBeenCalled();
    expect(f.calls).toHaveLength(0);
    expect((await scheduled()).status).toBe(200);
    expect(f.calls.map(c => c.method)).toEqual(["GET", "DELETE", "GET", "POST"]); // Earlier refunds are read before one is asked for.
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: "hello@keepwise.uk" }));
    const body = send.mock.calls[0][0].text;
    expect(body).toMatch(/case1.*unknown/i);
    expect(body).toContain("2027-01-19T12:00:00.000Z");
    expect(body).toContain("2027-02-02T00:00:00.000Z");
    expect(body).not.toMatch(/in_first|row1|adult/);
    expect((await scheduled()).status).toBe(200);
    expect(f.calls.filter(c => c.method === "DELETE")).toHaveLength(1);
    expect(f.rpc).toHaveBeenCalledWith("kwn_complete_cancellation", expect.objectContaining({ request_key: "case1" }));
  });
  it("alerts for failed sends and a postal deadline after the weekend and UK bank holidays, even with billing complete", async () => {
    vi.setSystemTime(new Date("2026-12-31T22:00:00Z"));
    const f = fixture();
    const send = vi.fn().mockResolvedValue({ id: "alert" });
    vi.mocked(senderFromEnv).mockReturnValue({ name: "outbox", send });
    f.rpc.mockImplementation(async name => ({ data: name === "kwn_cancellation_work" ? [
      { ...work, billing_pending: false, channel: "post", notified_at: "2026-12-24T16:00:00Z", ack_state: "sent" },
      { ...work, key: "case2", billing_pending: false, notified_at: "2026-12-31T21:59:00Z", ack_state: "failed" },
    ] : [] }));
    expect((await scheduled()).status).toBe(200);
    expect(f.calls).toHaveLength(0);
    const text = send.mock.calls.map(([m]) => m.text).join(" ");
    expect(text).toContain("2027-01-01T00:00:00.000Z");
    expect(text).toMatch(/case2.*failed/i);
    send.mockRejectedValue(new Error("mail down"));
    expect((await scheduled()).status).toBe(503);
  });
  it.each([["Stripe answers", false], ["Stripe is down", true]])("finishes a gift refund that failed the first time: %s", async (_, down) => {
    const f = fixture();
    const send = vi.fn().mockResolvedValue({ id: "alert" });
    vi.mocked(senderFromEnv).mockReturnValue({ name: "outbox", send });
    f.fetcher.mockImplementation(async (input, init) => {
      if (init?.method !== "POST") return Response.json({ object: "list", has_more: false, data: [] }); // No refund yet.
      f.calls.push({ method: init?.method ?? "GET", path: new URL(String(input)).pathname, body: new URLSearchParams(String(init?.body ?? "")), key: new Headers(init?.headers).get("Idempotency-Key") });
      return down ? new Response("timeout", { status: 500 }) : Response.json({ object: "refund", payment_intent: "pi_gift", amount: 9900, currency: "gbp", status: "pending" });
    });
    f.rpc.mockImplementation(async name => ({ data: name === "kws_gift_refund_work" ? [{ intent: "gift-1", payment: "pi_gift", amount: 9900,
      requested_at: new Date(now - 60_000).toISOString(), refund_due: true, ack_state: "delivered", retry_unconfirmed: false }] : [] }));
    expect(await (await scheduled()).json()).toMatchObject({ outstanding: 1, needsSupport: down ? 1 : 0 });
    expect(f.calls.map(c => [c.path, c.key, c.body.get("amount")])).toEqual([["/v1/refunds", "kws-gift-refund-pi_gift", "9900"]]);
    expect(f.rpc).toHaveBeenCalledWith("kws_gift_refund_work", expect.objectContaining({ mode: "test" }));
    if (down) expect(send.mock.calls[0][0].text).toContain("gift:gift-1");
  });
  it("tells support how many failed refunds are open on every run until each is closed", async () => {
    const f = fixture();
    const send = vi.fn().mockResolvedValue({ id: "alert" });
    vi.mocked(senderFromEnv).mockReturnValue({ name: "outbox", send });
    f.rpc.mockImplementation(async () => ({ data: [] }));
    f.holds.push({ payment_id: "pi_a", closed_at: null }, { payment_id: "pi_b", closed_at: null });
    for (let run = 0; run < 2; run++) expect(await (await scheduled()).json()).toMatchObject({ needsSupport: 1 });
    f.holds[0].closed_at = new Date(now).toISOString();
    await scheduled();
    expect(send.mock.calls.map(([m]) => /failed refunds: (\d+)/.exec(m.text)?.[1])).toEqual(["2", "2", "1"]);
    f.holds[1].closed_at = new Date(now).toISOString();
    expect(await (await scheduled()).json()).toMatchObject({ needsSupport: 0 });
    expect(send).toHaveBeenCalledTimes(3);
  });
  it("gives a gift refund up after three failures, holding it for support", async () => {
    const f = fixture();
    vi.mocked(senderFromEnv).mockReturnValue({ name: "outbox", send: vi.fn().mockResolvedValue({ id: "alert" }) });
    const failed = ["re_1", "re_2", "re_3"].map((id) => ({ object: "refund", id, livemode: false, payment_intent: "pi_gift", amount: 9900, currency: "gbp", status: "failed" }));
    const posts: (string | null)[] = []; let shown = 1;
    f.fetcher.mockImplementation(async (_input, init) => {
      if (init?.method !== "POST") return Response.json({ object: "list", has_more: false, data: failed.slice(0, shown) });
      posts.push(new Headers(init.headers).get("Idempotency-Key"));
      return Response.json({ ...failed[0], id: "re_new", status: "pending" });
    });
    f.rpc.mockImplementation(async name => ({ data: name === "kws_gift_refund_work" ? [{ intent: "gift-1", payment: "pi_gift", amount: 9900,
      requested_at: new Date(now - 60_000).toISOString(), refund_due: true, ack_state: "delivered", retry_unconfirmed: false }] : [] }));
    await scheduled();
    expect(posts).toEqual(["kws-gift-refund-pi_gift-1"]);
    shown = 3; await scheduled();
    expect(posts).toHaveLength(1);
    expect(f.rpc).toHaveBeenCalledWith("kws_hold_refund", { payment: "pi_gift", refund: "re_1", amount: 9900, gave_up: true, whole: 9900 });
  });
  it("finishes a refund request support has returned another way, without asking Stripe again", async () => {
    const f = fixture({ paidAt: "2027-01-15T00:00:00Z" });
    vi.mocked(senderFromEnv).mockReturnValue({ name: "outbox", send: vi.fn().mockResolvedValue({ id: "alert" }) });
    f.holds.push({ payment_id: "pi_first", closed_at: new Date(now).toISOString(), amount_pence: 9900 });
    f.rpc.mockImplementation(async name => ({ data: name === "kwn_cancellation_work" ?
      [{ ...work, ack_state: "delivered" }] : ["kwn_due_acks", "kws_gift_refund_work", "kws_payment_work"].includes(name) ? [] : true }));
    expect(await (await scheduled()).json()).toMatchObject({ recovered: 1, needsSupport: 0 });
    expect(f.calls.filter(c => c.path === "/v1/refunds")).toHaveLength(0);
  });
  it("still asks Stripe for the full refund when support closed only a small failed one", async () => {
    const f = fixture();
    f.holds.push({ payment_id: "pi_first", closed_at: new Date(now).toISOString(), amount_pence: 1000 });
    await post("action=refund&invoice=in_first");
    expect(f.calls.filter(c => c.path === "/v1/refunds" && c.method === "POST").map(c => c.body.get("amount"))).toEqual(["9900"]);
  });
  it("tracks a pending refund until the verified payment changes, without another POST after success", async () => {
    const f = fixture({ paidAt: "2027-01-15T00:00:00Z" });
    f.failures.add("pending");
    const send = vi.fn().mockResolvedValue({ id: "alert" });
    vi.mocked(senderFromEnv).mockReturnValue({ name: "outbox", send });
    f.rpc.mockImplementation(async name => ({ data: name === "kwn_cancellation_work" ?
      [{ ...work, ack_state: "delivered" }] : ["kwn_due_acks", "kws_gift_refund_work", "kws_payment_work"].includes(name) ? [] : true }));
    expect(await (await scheduled()).json()).toMatchObject({ recovered: 0, needsSupport: 1 });
    expect(send.mock.calls[0][0].text).toContain("due soon 2027-02-02T00:00:00.000Z");
    expect(send.mock.calls[0][0].text).not.toContain("acknowledgement delivered");
    f.payRow.refunded = true;
    expect(await (await scheduled()).json()).toMatchObject({ recovered: 1, needsSupport: 0 });
    expect(f.calls.filter(c => c.path === "/v1/refunds")).toHaveLength(1);
  });
  it("never substitutes the adult's latest membership for the one in a request", async () => {
    const f = fixture();
    const send = vi.fn().mockResolvedValue({ id: "alert" });
    vi.mocked(senderFromEnv).mockReturnValue({ name: "outbox", send });
    f.rpc.mockImplementation(async name => ({ data: name === "kwn_cancellation_work" ?
      [{ ...work, subscription_id: "older" }] : [] }));
    expect(await (await scheduled()).json()).toMatchObject({ recovered: 0, needsSupport: 1 });
    expect(f.calls).toHaveLength(0);
  });
  it.each(["cancel", "end-now", "refund"] as const)("finishes a queued %s and a renewal taken meanwhile within the calls it is given (roll-106 Q04 J01-3)", async (action) => {
    const f = await queuedDuringOutage(action, { at: now / 1000 + 1 });
    const spend = vi.spyOn(RequestBudget.prototype, "spend");
    expect(await (await scheduled()).json()).toMatchObject({ recovered: 1 });
    const all = spend.mock.calls.length; spend.mockClear();
    // The same run with nothing queued: the difference is what this one cost.
    f.rpc.mockImplementation(async name => ({ data: ["kwn_cancellation_work", "kwn_due_acks", "kws_gift_refund_work", "kws_payment_work"].includes(name) ? [] : true }));
    await scheduled();
    expect(all - spend.mock.calls.length).toBeLessThanOrEqual(CANCELLATION_CALLS); spend.mockRestore();
  });
  it("keeps billing recovery independent of a sender outage or failed notice ledger read", async () => {
    const f = fixture();
    vi.mocked(senderFromEnv).mockReturnValue(null);
    f.rpc.mockImplementation(async name => name === "kwn_due_acks" ? { error: {} } :
      { data: name === "kwn_cancellation_work" ? [{ ...work, notified_at: "2027-01-29T00:00:00Z" }] : true });
    expect((await scheduled()).status).toBe(503);
    expect(f.rpc).toHaveBeenCalledWith("kwn_complete_cancellation", expect.objectContaining({ request_key: "case1" }));
  });
});

it("asks for a new code before an upgrade or restarting renewal, but never before cancelling, a refund or ending now", async () => {
  fixture();
  vi.mocked(getAdultSession).mockResolvedValue({ status: "authenticated", signedInAt: Math.floor(Date.now() / 1000) - 3600, expiresAt: Date.now() / 1000 + 600,
    user: { id: "adult", email: "a@example.test", hasPaidPurchase: true, isCurrent: true, isAdmin: false } });
  const send = async (body: string) => (await post(body)).headers.get("location");
  expect(await send("action=upgrade&quote=q&start_now=v")).toBe("/sign-in?reason=pay&next=%2Faccount");
  expect(await send("action=resume")).toBe("/sign-in?reason=pay&next=%2Faccount");
  for (const body of ["action=cancel", "action=end-now", "action=refund&invoice=in_1"]) expect(await send(body)).not.toContain("/sign-in");
});

describe("Family to Family Plus", () => {
  const form = "action=upgrade&quote=in_first.2027-02-15.19350&start_now=2027-01-01.12";
  function monthly() {
    const f = fixture({ paidAt: "2027-02-01T12:00:00Z" });
    // 14 of 28 days remain on this paid period.
    Object.assign(f.payRow, { amount_pence: 1100, period_end: "2027-03-01T12:00:00Z", renewal: true });
    Object.assign(f.subRow, { plan: "family-month", current_period_end: f.payRow.period_end });
    return upgradeFixture(f, "price_month");
  }

  function upgradeFixture(f: ReturnType<typeof fixture>, familyPrice: string) {
    const item = { id: "si_family", price: { id: familyPrice }, quantity: 1, current_period_end: Date.parse(f.payRow.period_end) / 1000 };
    Object.assign(f.provider, { latest_invoice: "in_first", collection_method: "charge_automatically", currency: "gbp",
      items: { object: "list", has_more: false, data: [item] } });
    const updated = { ...f.provider, latest_invoice: "in_upgrade", items: { object: "list", has_more: false,
      data: [{ ...item, price: { id: "price_plus" } }] } };
    const price = { id: "price_plus", object: "price", livemode: false, currency: "gbp", unit_amount: 19900, active: true,
      type: "recurring", recurring: { interval: "year", interval_count: 1, usage_type: "licensed" },
      billing_scheme: "per_unit", transform_quantity: null, product: "prod_plus" };
    const charge = { object: "charge", livemode: false, payment_intent: "pi_first", amount_captured: f.payRow.amount_pence, amount_refunded: 0, disputed: false };
    const write = vi.fn(async (_init: RequestInit) => Response.json(updated));
    vi.stubGlobal("fetch", async (input: string, init: RequestInit) => {
      if (init.method !== "GET") {
        expect(new URL(input).pathname).toBe("/v1/subscriptions/sub_mine");
        return write(init);
      }
      if (input.includes("/prices/price_plus")) return Response.json(price);
      if (input.includes("/payment_intents/pi_first")) return Response.json({ id: "pi_first", object: "payment_intent",
        status: "succeeded", amount_received: f.payRow.amount_pence, currency: "gbp", livemode: false, latest_charge: charge });
      return f.fetcher(input, init);
    });
    return { ...f, charge, price, write, updated };
  }

  beforeEach(() => {
    vi.setSystemTime(new Date("2027-02-15T12:00:00Z"));
    vi.spyOn(legalChecks, "canSell").mockReturnValue(true);
    vi.stubEnv("STRIPE_PRICE_MONTH", "price_month"); vi.stubEnv("STRIPE_PRICE_PLUS_YEAR", "price_plus");
    vi.stubEnv("PLUS_ON_SALE", "1");
  });
  afterEach(() => vi.restoreAllMocks());

  it("omits the upgrade form, quote and prices from store app HTML even when web upgrades are available", async () => {
    monthly();
    expect(renderToStaticMarkup(await AccountPage({}))).toContain('value="upgrade"');
    requestHeaders.set("user-agent", STORE_UA);
    const html = renderToStaticMarkup(await AccountPage({}));
    expect(html).not.toMatch(/<form data-kw-buy|Upgrade to KeepWise Family Plus|value="upgrade"|name="quote"|in_first\.2027-02-15\.19350|£199|£5\.50|£193\.50/);
    expect(html).toContain('value="cancel"');
  });

  it("refuses a valid store app upgrade before preparing or charging it", async () => {
    const f = monthly();
    requestHeaders.set("user-agent", STORE_UA);
    const response = await post(form);
    expect(response.status).toBe(403);
    expect(await response.text()).toContain("KeepWise website");
    expect(f.rpc).not.toHaveBeenCalled();
    expect(f.write).not.toHaveBeenCalled();
  });

  it("quotes the net amount and replaces the existing item in one idempotent write without automatic proration", async () => {
    const f = monthly();
    const html = renderToStaticMarkup(await AccountPage({}));
    expect(html).toContain("in_first.2027-02-15.19350");
    expect(html).toContain("£199 less £5.50 credit. Pay £193.50 today");
    expect(html).toContain("It renews automatically on 15 February 2028 at £199 a year");
    expect((await post(form)).headers.get("location")).toBe("/account?result=upgrading");
    expect(f.rpc).toHaveBeenCalledWith("kws_prepare_upgrade", { sub: "row1", family: "in_first", quoted_day: "2027-02-15",
      due: 19350, plus_price: "price_plus", wording: "2027-01-01.12" });
    expect(f.write).toHaveBeenCalledTimes(1);
    const [init] = f.write.mock.calls[0];
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("Idempotency-Key")).toBe("kws-upgrade-in_first");
    expect(Object.fromEntries(new URLSearchParams(String(init.body)))).toMatchObject({
      "items[0][id]": "si_family", "items[0][price]": "price_plus", "billing_cycle_anchor[type]": "now",
      proration_behavior: "none", payment_behavior: "error_if_incomplete", "add_invoice_items[0][price_data][unit_amount]": "-550",
      "metadata[kws_upgrade]": "in_first.2027-02-15.19350",
      "metadata[kws_upgrade_attempt]": "42",
    });
    // While waiting for the webhook, a retry uses the same key. Once Stripe shows Plus there is no write at all.
    vi.advanceTimersByTime(2000);
    await post(form);
    expect(f.write.mock.calls[1][0]).toEqual(expect.objectContaining({ body: init.body, headers: init.headers }));
    Object.assign(f.provider, f.updated);
    await post(form);
    expect(f.write).toHaveBeenCalledTimes(2);
  });

  it("uses a fresh idempotency key for a replacement attempt after expiry", async () => {
    const f = monthly();
    f.rpc.mockResolvedValue({ data: { attempt: "43", retry: true } });
    await post(form);
    await post(form);
    expect(f.write).toHaveBeenCalledTimes(2);
    const [init] = f.write.mock.calls[0];
    expect(new Headers(init.headers).get("Idempotency-Key")).toBe("kws-upgrade-in_first-43");
    expect(new URLSearchParams(String(init.body)).get("metadata[kws_upgrade_attempt]")).toBe("43");
    expect(f.write.mock.calls[1][0]).toMatchObject({ body: init.body, headers: init.headers });
  });

  it("never sends an update without a fixed attempt", async () => {
    const f = monthly();
    for (const data of [true, { attempt: "", retry: false }, { attempt: "42" }]) {
      f.rpc.mockResolvedValueOnce({ data });
      expect((await post(form)).headers.get("location")).toBe("/account?result=held");
    }
    expect(f.write).not.toHaveBeenCalled();
  });

  it("quotes a paid annual alignment trial and ends it in the same write that collects Plus", async () => {
    vi.setSystemTime(new Date("2027-03-15T12:00:00Z"));
    const annual = fixture({ paidAt: "2027-03-01T12:00:00Z" });
    annual.subRow.access_starts = annual.payRow.paid_at;
    annual.subRow.current_period_end = annual.payRow.period_end = "2028-02-29T12:00:00Z";
    const f = upgradeFixture(annual, "price_year");
    f.subRow.status = f.provider.status = "trialing";
    Object.assign(f.provider, { trial_end: Date.parse(f.payRow.period_end) / 1000 });
    const quote = "in_first.2027-03-15.10380";
    expect(renderToStaticMarkup(await AccountPage({}))).toContain(quote);
    const request = `action=upgrade&quote=${quote}&start_now=2027-01-01.12`;
    expect((await post(request)).headers.get("location")).toBe("/account?result=upgrading");
    expect(f.rpc).toHaveBeenCalledWith("kws_prepare_upgrade", expect.objectContaining({ family: "in_first", due: 10380 }));
    expect(f.write).toHaveBeenCalledTimes(1);
    expect(Object.fromEntries(new URLSearchParams(String(f.write.mock.calls[0][0].body)))).toMatchObject({
      trial_end: "now", "items[0][price]": "price_plus", "add_invoice_items[0][price_data][unit_amount]": "-9520",
      proration_behavior: "none", payment_behavior: "error_if_incomplete",
    });
    f.updated.status = "trialing";
    expect((await post(request)).headers.get("location")).toBe("/account?result=held");
  });

  it("never charges on a stale or altered quote, a missing tick, past_due, an unrecorded request or an unverified price", async () => {
    const f = monthly();
    expect((await post(form.split("&start_now")[0])).status).toBe(400);
    for (const bad of [form.replace("19350", "100"), form.replace("02-15", "02-14"), form + "&quote=x"]) await post(bad);
    f.subRow.status = "past_due";
    expect(renderToStaticMarkup(await AccountPage({}))).not.toContain("and upgrade");
    await post(form);
    expect(f.calls).toHaveLength(0);
    f.subRow.status = "active"; f.provider.status = "past_due"; await post(form);
    f.provider.status = "active"; f.price.unit_amount++; await post(form);
    f.price.unit_amount--; f.charge.amount_refunded = 1; await post(form);
    // The account page counts the household browsers once sharing is disclosed (syncDisclosed); nothing else reaches the database.
    const browsers = syncDisclosed() ? 1 : 0;
    expect(f.rpc.mock.calls.map(([name]) => name)).toEqual(Array(browsers).fill("kws_household_browsers"));
    f.charge.amount_refunded = 0; f.rpc.mockResolvedValue({ data: false }); await post(form);
    expect(f.rpc).toHaveBeenCalledTimes(browsers + 1);
    expect(f.rpc.mock.calls.at(-1)![0]).not.toBe("kws_household_browsers");
    expect(f.write).not.toHaveBeenCalled();
  });

  it("checks pending renewal cancellations under the subscription lock before creating or reusing an attempt", () => {
    const sql = readFileSync("supabase/migrations/kws_plus_upgrade.sql", "utf8")
      .split("create function kws_prepare_upgrade(")[1].split("end $$;")[0].replace(/\s+/g, " ");
    expect(sql).toMatch(/from billing_subscriptions where id = sub for update;.*exists\s*\(select .*from notice_acknowledgements a where a.subscription_id = sub and a.action = 'cancel' and a.resumed_at is null and a.completed_at is null\).*raise exception 'upgrade_unavailable'.*if s.upgrade_request_id is not null/);
  });

  it("makes no Stripe write when the locked preparation rejects the upgrade", async () => {
    const f = monthly();
    f.rpc.mockResolvedValueOnce({ data: null, error: { message: "upgrade_unavailable" } });
    expect((await post(form)).headers.get("location")).toBe("/account?result=held");
    expect(f.rpc).toHaveBeenCalledWith("kws_prepare_upgrade", expect.objectContaining({ sub: "row1" }));
    expect(f.write).not.toHaveBeenCalled();
  });

  it("leaves Family unchanged if Stripe declines the payment", async () => {
    const f = monthly();
    f.write.mockResolvedValueOnce(new Response(null, { status: 402 }));
    expect((await post(form)).headers.get("location")).toBe("/account?result=held");
    expect(f.write).toHaveBeenCalledTimes(1);
    expect(f.rpc.mock.calls.map(([name]) => name)).toEqual(["kws_prepare_upgrade"]);
    expect(renderToStaticMarkup(await AccountPage({}))).toContain("It renews on 1 March 2027 unless you cancel");
  });

  it("keeps upgrades closed by default and in live mode", async () => {
    const f = monthly();
    vi.stubEnv("PLUS_ON_SALE", "");
    expect(renderToStaticMarkup(await AccountPage({}))).not.toContain("and upgrade");
    await post(form);
    vi.stubEnv("PLUS_ON_SALE", "1"); vi.stubEnv("BILLING_MODE", "live"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture");
    await post(form);
    expect(f.calls).toHaveLength(0);
    expect(f.write).not.toHaveBeenCalled();
  });

  it("refunds only the net Plus payment and shows reinstated Family without a renewal control", async () => {
    const f = monthly();
    vi.stubGlobal("fetch", f.fetcher);
    // The paid Family invoice stays on the subscription beside the Plus upgrade invoice.
    f.extraPay.push({ ...f.payRow, invoice_id: "in_first", payment_id: "pi_first", renewal: false });
    Object.assign(f.subRow, { plan: "plus-year", checkout_plan: "family-month", upgrade_invoice: "in_upgrade" });
    Object.assign(f.payRow, { invoice_id: "in_upgrade", payment_id: "pi_upgrade", amount_pence: 19350 });
    expect((await post("action=refund&invoice=in_upgrade")).headers.get("location")).toBe("/account?result=plus-refund&invoice=in_upgrade");
    expect(f.calls.find(c => c.method === "POST")?.body.get("amount")).toBe("19350");
    Object.assign(f.subRow, { status: "canceled", plan: "family-month", ended_at: f.payRow.period_end, cancel_at_period_end: true });
    f.payRow.refunded = true;
    const html = renderToStaticMarkup(await AccountPage({}));
    expect(html).toContain("Your Family membership runs until 1 March 2027. It will not renew.");
    expect(html).not.toContain("Keep my membership");
  });
});

it("uses the amount actually paid, caps the same-day credit and counts UK days across the spring clock change", () => {
  const payment = { invoice: "in_family", paymentId: "pi_family", amountPence: 9900, paidAt: "2026-01-01T10:00:00Z",
    periodEnd: "2027-01-01T10:00:00Z", renewal: false, refunded: false, cancelInfoAt: null };
  const sub: MemberSubscription = { id: "row", intentId: "intent", providerSubscription: "sub_mine", status: "active",
    plan: "family-year", endedAt: null, accessStarts: payment.paidAt, currentPeriodEnd: payment.periodEnd,
    cancelAtPeriodEnd: false, payments: [payment] };
  expect(upgradeQuote(sub, new Date(payment.paidAt))).toMatchObject({ credit: 9900, due: 10000 });
  expect(upgradeQuote(sub, new Date("2026-07-01T10:00:00Z"))?.credit).toBe(Math.round(9900 * 184 / 365));
  expect(upgradeQuote(sub, new Date(payment.periodEnd))).toBeNull();
  sub.plan = "family-month";
  Object.assign(payment, { amountPence: 1100, paidAt: "2026-03-01T12:00:00Z", periodEnd: "2026-04-01T11:00:00Z" });
  expect(upgradeQuote(sub, new Date("2026-03-29T23:30:00Z"))?.credit).toBe(Math.round(1100 * 2 / 31));
});
