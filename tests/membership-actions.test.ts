/** KW-S2 step 4: one-step cancel, undo and refund-and-end through the real route (mocked Stripe, session and database). */
import * as legalChecks from "../lib/legal";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { senderFromEnv } from "../lib/notices/provider";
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
import AccountPage from "../app/account/page";
import { upgradeQuote } from "../lib/billing/upgrade";
import { paymentRefund, type MemberSubscription } from "../lib/billing/membership-account";

const now = Date.parse("2027-02-01T12:00:00.000Z");
const APP = "https://keepwise.test";

type RenewalCapture = { at: number | null; refunded?: number };
function fixture(opts: { paidAt?: string; renewal?: boolean; otherAdult?: boolean; refundFailsOnce?: boolean; capture?: RenewalCapture } = {}) {
  const subRow = { id: "row1", user_id: opts.otherAdult ? "someone-else" : "adult", intent_id: "intent", provider_subscription: "sub_mine",
    plan: "family-year", status: "active", cancel_at_period_end: false, access_starts: "2027-01-18T00:00:00Z",
    current_period_end: "2028-01-18T00:00:00Z", ended_at: null as string | null, created_at: "2026-12-20T10:00:00Z" };
  const payRow = { subscription_id: "row1", invoice_id: "in_first", payment_id: "pi_first", amount_pence: 9900,
    renewal: opts.renewal ?? false, paid_at: opts.paidAt ?? "2027-01-25T12:00:00Z", period_end: "2028-01-18T00:00:00Z", refunded: false, cancel_info_at: opts.paidAt ?? "2027-01-25T12:00:00Z" };
  const provider = { object: "subscription", id: "sub_mine", livemode: false, status: "active", ended_at: null as number | null,
    cancel_at_period_end: false, cancel_at: null as number | null, canceled_at: null as number | null,
    cancellation_details: { comment: null as string | null } };
  let refundFails = opts.refundFailsOnce ?? false;
  const invoices = ["in_renewal", "in_older"].map((id) => ({
    object: "invoice", id, livemode: false, status: "open",
    parent: { type: "subscription_details", subscription_details: { subscription: "sub_mine" } },
  }));
  const { capture } = opts;
  if (capture && capture.at !== null && capture.at < now / 1000) invoices[0].status = "paid";
  const failures = new Set<string>();
  let renewalRefunded = false;
  const calls: { method: string; path: string; body: URLSearchParams; key: string | null }[] = [];
  const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const path = new URL(String(input)).pathname; const method = init?.method ?? "GET";
    const body = new URLSearchParams(String(init?.body ?? ""));
    calls.push({ method, path, body, key: new Headers(init?.headers).get("Idempotency-Key") });
    if (failures.has(`${method} ${path}`)) return new Response("timeout", { status: 500 });
    if (path === "/v1/subscriptions/sub_mine") {
      if (capture && method === "GET") vi.setSystemTime(now + 2000);
      if (method === "DELETE") {
        if (capture) invoices[0].status = "paid";
        provider.status = "canceled"; provider.ended_at = Date.now() / 1000;
        provider.cancellation_details.comment = new URL(String(input)).searchParams.get("cancellation_details[comment]");
      }
      if (method === "POST") {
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
            { status: "paid", payment: { type: "payment_intent", payment_intent: "pi_renew" } },
          ] },
        })) });
      }
      if (query.get("status") !== "open") throw new Error("wrong invoice scope");
      return Response.json({ object: "list", has_more: false, data: invoices.filter((invoice) => invoice.status === "open") });
    }
    if (capture && path === "/v1/payment_intents/pi_renew") return Response.json({
      object: "payment_intent", id: "pi_renew", livemode: false, latest_charge: "ch_renew",
    });
    if (capture && path === "/v1/charges/ch_renew") return Response.json({
      object: "charge", id: "ch_renew", livemode: false, payment_intent: "pi_renew", created: now / 1000 - 60,
      status: "succeeded", paid: true, captured: true, amount: 9900, amount_captured: 9900, currency: "gbp",
      refunded: renewalRefunded, amount_refunded: renewalRefunded ? 9900 : capture.refunded ?? 0,
      balance_transaction: new URL(String(input)).searchParams.get("expand[]") === "balance_transaction" ? {
        object: "balance_transaction", source: "ch_renew", type: "charge", amount: 9900, currency: "gbp", created: capture.at,
      } : "txn_renew",
    });
    const invoice = invoices.find((i) => path === `/v1/invoices/${i.id}/void`);
    if (invoice && method === "POST") {
      if (!failures.has("still-open")) invoice.status = "void";
      return Response.json({ ...invoice, status: "void" });
    }
    if (path === "/v1/refunds" && method === "POST" && refundFails) { refundFails = false; return new Response("timeout", { status: 500 }); }
    if (path === "/v1/refunds" && method === "GET") return Response.json({ object: "list", has_more: false, data: renewalRefunded ? [
      { object: "refund", id: "re_1", livemode: false, charge: "ch_renew", status: "succeeded", created: Math.floor(Date.now() / 1000), currency: "gbp", amount: 9900 },
    ] : [] });
    if (path === "/v1/refunds" && method === "POST" && body.get("payment_intent") === "pi_renew") renewalRefunded = true;
    if (path === "/v1/refunds" && method === "POST") return Response.json({ object: "refund", id: "re_1", payment_intent: body.get("payment_intent"),
      amount: Number(body.get("amount")), currency: "gbp", status: "succeeded" });
    throw new Error(`unexpected ${method} ${path}`);
  });
  const from = vi.fn((table: string) => ({ select: vi.fn(() => ({ eq: vi.fn(async (_k: string, _v: string) =>
    ({ error: null, data: table === "billing_subscriptions" ? [subRow] : [payRow] })) })) }));
  const rpc = vi.fn().mockResolvedValue({ data: [{ key: "ack1" }], error: null });
  vi.mocked(getDb).mockReturnValue({ from, rpc } as unknown as SupabaseClient);
  vi.stubGlobal("fetch", fetcher);
  vi.mocked(getAdultSession).mockResolvedValue({ status: "authenticated", expiresAt: now / 1000 + 600,
    user: { id: "adult", email: "a@example.test", hasPaidPurchase: true, isCurrent: true, isAdmin: false } });
  return { provider, calls, fetcher, subRow, payRow, invoices, failures, rpc };
}
function pastDue(capture?: RenewalCapture) {
  const f = fixture({ capture });
  f.subRow.status = f.provider.status = "past_due";
  return f;
}
const post = (body: string, origin = APP) => POST(new Request(`${APP}/api/account/membership`, { method: "POST", body,
  headers: { origin, "content-type": "application/x-www-form-urlencoded" } }));
async function follow(response: Response) {
  const result = new URL(response.headers.get("location")!, APP).searchParams.get("result")!;
  return renderToStaticMarkup(await AccountPage({ searchParams: Promise.resolve({ result }) }));
}

beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(now); vi.stubEnv("NODE_ENV", "test"); vi.stubEnv("APP_URL", APP);
  vi.stubEnv("BILLING_MODE", "test"); vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_year");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture"); vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_" + "f".repeat(40));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe("KW-S2 account membership actions", () => {
  it("queues the live cancellation date and payment position, even before the webhook, and never acknowledges resume", async () => {
    const f = fixture();
    f.provider.status = "past_due";
    f.provider.cancel_at = Date.parse("2028-02-01T00:00:00Z") / 1000;
    await post("action=cancel");
    vi.setSystemTime(now + 60_000);
    await post("action=cancel");
    await post("action=resume");
    expect(f.rpc).toHaveBeenCalledTimes(2);
    expect(f.rpc.mock.calls[0]).toEqual(["kwn_record_ack", {
      adult: "adult", sub: "row1", action: "cancel", ends_at: "2028-02-01T00:00:00.000Z",
      past_due: true, invoice: null, cancelled_at: now / 1000,
    }]);
    expect(f.rpc.mock.calls[1]).toEqual(f.rpc.mock.calls[0]);
  });
  it("acknowledges only completed actions, using the original end date when a refund is retried", async () => {
    const f = fixture({ refundFailsOnce: true });
    await post("action=refund&invoice=in_other");
    await post("action=refund&invoice=in_first");
    expect(f.rpc).not.toHaveBeenCalled();
    vi.setSystemTime(now + 86_400_000);
    await post("action=refund&invoice=in_first");
    expect(f.rpc).toHaveBeenCalledWith("kwn_record_ack", expect.objectContaining({
      action: "refund", invoice: "in_first", ends_at: new Date(now).toISOString(),
    }));
    const overdue = pastDue();
    overdue.failures.add("still-open");
    await post("action=end-now");
    expect(overdue.rpc).not.toHaveBeenCalled();
    overdue.failures.clear();
    await post("action=end-now");
    expect(overdue.rpc).toHaveBeenCalledWith("kwn_record_ack", expect.objectContaining({
      action: "end-now", invoice: null, ends_at: new Date(now + 86_400_000).toISOString(),
    }));
  });
  it("keeps the success redirect when recording fails or the post-response sender fails", async () => {
    const f = fixture();
    f.rpc.mockRejectedValueOnce(new Error("database unavailable"));
    expect((await post("action=cancel")).headers.get("location")).toBe("/account?result=cancelled");
    expect(after).not.toHaveBeenCalled();
    const send = vi.fn().mockRejectedValue(new Error("provider offline"));
    vi.mocked(senderFromEnv).mockReturnValueOnce({ name: "outbox", send });
    const response = await post("action=cancel");
    expect(response.headers.get("location")).toBe("/account?result=cancelled");
    expect(send).not.toHaveBeenCalled();
    expect(after).toHaveBeenCalledOnce();
    f.rpc.mockResolvedValueOnce({ data: [{ key: "ack1", user_id: "adult", email: "adult@example.test",
      action: "cancel", ends_at: f.subRow.current_period_end, past_due: false }], error: null })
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
  it("cancelling twice sends one change", async () => {
    const f = fixture();
    await post("action=cancel"); await post("action=cancel");
    expect(f.calls.filter((c) => c.method === "POST")).toHaveLength(1);
  });
  it("refunds a payment within 14 days in full and ends the membership first", async () => {
    const f = fixture();
    expect((await post("action=refund&invoice=in_first")).headers.get("location")).toBe("/account?result=refunded");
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
    expect((await post("action=refund&invoice=in_first")).headers.get("location")).toBe("/account?result=refunded");
    expect(f.calls.filter((c) => c.method === "DELETE")).toHaveLength(1);
  });
  it("a subscription ended for another reason does not reopen a closed refund window", async () => {
    const f = fixture({ paidAt: "2027-01-10T12:00:00Z" });
    Object.assign(f.provider, { status: "canceled", ended_at: now / 1000 - 60 });
    expect((await post("action=refund&invoice=in_first")).headers.get("location")).toBe("/account?result=held");
    expect(f.calls.filter((c) => c.method !== "GET")).toHaveLength(0);
  });
  it("can cancel and resume while Stripe retries a failed renewal (past_due)", async () => {
    const f = fixture(); f.provider.status = "past_due";
    expect((await post("action=cancel")).headers.get("location")).toBe("/account?result=cancelled");
    expect(f.provider.cancel_at_period_end).toBe(true);
    expect((await post("action=resume")).headers.get("location")).toBe("/account?result=resumed");
  });
  it("refuses end-now for an active membership or a renewal that recovered at Stripe", async () => {
    const f = fixture();
    expect((await post("action=end-now")).headers.get("location")).toBe("/account?result=held");
    expect(f.calls).toHaveLength(0);
    f.subRow.status = "past_due";
    expect((await post("action=end-now")).headers.get("location")).toBe("/account?result=held");
    expect(f.calls.map((c) => c.method)).toEqual(["GET"]);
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
    const response = await post("action=end-now");
    expect(response.headers.get("location")).toBe("/account?result=ended");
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
  it("leaves a renewal captured before end-now alone", async () => {
    const f = pastDue({ at: now / 1000 - 1 });
    expect((await post("action=end-now")).headers.get("location")).toBe("/account?result=ended");
    expect(f.calls.some((c) => c.path === "/v1/charges/ch_renew")).toBe(true);
    expect(f.calls.some((c) => c.path === "/v1/refunds")).toBe(false);
  });
  it.each([{ at: now / 1000, refunded: 1000 }, { at: null }])("holds a partial refund or unverifiable capture during end-now (%j)", async (capture) => {
    const f = pastDue(capture);
    expect((await post("action=end-now")).status).toBe(503);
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
    expect(html).toContain("We could not confirm this request.");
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

describe("Family to Family Plus", () => {
  const form = "action=upgrade&quote=in_first.2027-02-15.19350&start_now=2027-01-01.1";
  function monthly() {
    const f = fixture({ paidAt: "2027-02-01T12:00:00Z" });
    // 14 of 28 days remain on this paid period.
    Object.assign(f.payRow, { amount_pence: 1100, period_end: "2027-03-01T12:00:00Z", renewal: true });
    Object.assign(f.subRow, { plan: "family-month", current_period_end: f.payRow.period_end });
    const item = { id: "si_family", price: { id: "price_month" }, quantity: 1, current_period_end: Date.parse(f.payRow.period_end) / 1000 };
    Object.assign(f.provider, { latest_invoice: "in_first", collection_method: "charge_automatically", currency: "gbp",
      items: { object: "list", has_more: false, data: [item] } });
    const updated = { ...f.provider, latest_invoice: "in_upgrade", items: { object: "list", has_more: false,
      data: [{ ...item, price: { id: "price_plus" } }] } };
    const price = { id: "price_plus", object: "price", livemode: false, currency: "gbp", unit_amount: 19900, active: true,
      type: "recurring", recurring: { interval: "year", interval_count: 1, usage_type: "licensed" },
      billing_scheme: "per_unit", transform_quantity: null, product: "prod_plus" };
    const charge = { object: "charge", livemode: false, payment_intent: "pi_first", amount_captured: 1100, amount_refunded: 0, disputed: false };
    const write = vi.fn(async (_init: RequestInit) => Response.json(updated));
    vi.stubGlobal("fetch", async (input: string, init: RequestInit) => {
      if (init.method !== "GET") {
        expect(new URL(input).pathname).toBe("/v1/subscriptions/sub_mine");
        return write(init);
      }
      if (input.includes("/prices/price_plus")) return Response.json(price);
      if (input.includes("/payment_intents/pi_first")) return Response.json({ id: "pi_first", object: "payment_intent",
        status: "succeeded", amount_received: 1100, currency: "gbp", livemode: false, latest_charge: charge });
      return f.fetcher(input, init);
    });
    f.rpc.mockResolvedValue({ data: true, error: null });
    return { ...f, charge, price, write, updated };
  }

  beforeEach(() => {
    vi.setSystemTime(new Date("2027-02-15T12:00:00Z"));
    vi.spyOn(legalChecks, "canSell").mockReturnValue(true);
    vi.stubEnv("STRIPE_PRICE_MONTH", "price_month"); vi.stubEnv("STRIPE_PRICE_PLUS_YEAR", "price_plus");
    vi.stubEnv("PLUS_ON_SALE", "1");
  });
  afterEach(() => vi.restoreAllMocks());

  it("quotes the net amount and replaces the existing item in one idempotent write without automatic proration", async () => {
    const f = monthly();
    const html = renderToStaticMarkup(await AccountPage({}));
    expect(html).toContain("in_first.2027-02-15.19350");
    expect(html).toContain("£199 less £5.50 credit. Pay £193.50 today");
    expect(html).toContain("It renews automatically on 15 February 2028 at £199 a year");
    expect((await post(form)).headers.get("location")).toBe("/account?result=upgrading");
    expect(f.rpc).toHaveBeenCalledWith("kws_prepare_upgrade", { sub: "row1", family: "in_first", quoted_day: "2027-02-15",
      due: 19350, plus_price: "price_plus", wording: "2027-01-01.1" });
    expect(f.write).toHaveBeenCalledTimes(1);
    const [init] = f.write.mock.calls[0];
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("Idempotency-Key")).toBe("kws-upgrade-in_first");
    expect(Object.fromEntries(new URLSearchParams(String(init.body)))).toMatchObject({
      "items[0][id]": "si_family", "items[0][price]": "price_plus", "billing_cycle_anchor[type]": "now",
      proration_behavior: "none", payment_behavior: "error_if_incomplete", "add_invoice_items[0][price_data][unit_amount]": "-550",
      "metadata[kws_upgrade]": "in_first.2027-02-15.19350",
    });
    // While waiting for the webhook, a retry uses the same key. Once Stripe shows Plus there is no write at all.
    await post(form);
    expect(f.write.mock.calls[1][0]).toEqual(expect.objectContaining({ body: init.body, headers: init.headers }));
    Object.assign(f.provider, f.updated);
    await post(form);
    expect(f.write).toHaveBeenCalledTimes(2);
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
    expect(f.rpc).not.toHaveBeenCalled();
    f.charge.amount_refunded = 0; f.rpc.mockResolvedValue({ data: false }); await post(form);
    expect(f.rpc).toHaveBeenCalledTimes(1);
    expect(f.write).not.toHaveBeenCalled();
  });

  it("leaves Family unchanged if Stripe declines the payment", async () => {
    const f = monthly();
    f.write.mockResolvedValueOnce(new Response(null, { status: 402 }));
    expect((await post(form)).headers.get("location")).toBe("/account?result=held");
    expect(f.write).toHaveBeenCalledTimes(1);
    expect(f.rpc.mock.calls.map(([name]) => name)).toEqual(["kws_prepare_upgrade"]);
    expect(renderToStaticMarkup(await AccountPage({}))).toContain("It renews on 1 March 2027 at £11 a month");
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
    Object.assign(f.subRow, { plan: "plus-year", checkout_plan: "family-month", upgrade_invoice: "in_upgrade" });
    Object.assign(f.payRow, { invoice_id: "in_upgrade", payment_id: "pi_upgrade", amount_pence: 19350 });
    expect((await post("action=refund&invoice=in_upgrade")).headers.get("location")).toBe("/account?result=plus-refund");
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
