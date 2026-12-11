/** KW-S2 step 4: one-step cancel, undo and refund-and-end through the real route (mocked Stripe, session and database). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
vi.mock("../lib/auth/session", () => ({ getAdultSession: vi.fn() }));
vi.mock("../lib/db", () => ({ getDb: vi.fn() }));
import { getAdultSession } from "../lib/auth/session";
import { getDb } from "../lib/db";
import { POST } from "../app/api/account/membership/route";
import { paymentRefund } from "../lib/billing/membership-account";

const now = Date.parse("2027-02-01T12:00:00.000Z");
const APP = "https://keepwise.test";

function fixture(opts: { paidAt?: string; renewal?: boolean; otherAdult?: boolean; refundFailsOnce?: boolean } = {}) {
  const subRow = { id: "row1", user_id: opts.otherAdult ? "someone-else" : "adult", intent_id: "intent", provider_subscription: "sub_mine",
    plan: "founding", status: "active", cancel_at_period_end: false, access_starts: "2027-01-18T00:00:00Z",
    current_period_end: "2028-01-18T00:00:00Z", ended_at: null, created_at: "2026-12-20T10:00:00Z" };
  const payRow = { subscription_id: "row1", invoice_id: "in_first", payment_id: "pi_first", amount_pence: opts.renewal ? 9900 : 7900,
    renewal: opts.renewal ?? false, paid_at: opts.paidAt ?? "2027-01-25T12:00:00Z", period_end: "2028-01-18T00:00:00Z", refunded: false, cancel_info_at: opts.paidAt ?? "2027-01-25T12:00:00Z" };
  const provider = { object: "subscription", id: "sub_mine", livemode: false, status: "active", ended_at: null as number | null,
    cancel_at_period_end: false, cancellation_details: { comment: null as string | null } };
  let refundFails = opts.refundFailsOnce ?? false;
  const calls: { method: string; path: string; body: URLSearchParams; key: string | null }[] = [];
  const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const path = new URL(String(input)).pathname; const method = init?.method ?? "GET";
    const body = new URLSearchParams(String(init?.body ?? ""));
    calls.push({ method, path, body, key: new Headers(init?.headers).get("Idempotency-Key") });
    if (path === "/v1/subscriptions/sub_mine") {
      if (method === "DELETE") {
        provider.status = "canceled"; provider.ended_at = now / 1000;
        provider.cancellation_details.comment = new URL(String(input)).searchParams.get("cancellation_details[comment]");
      }
      if (method === "POST") provider.cancel_at_period_end = body.get("cancel_at_period_end") === "true";
      return Response.json(provider);
    }
    if (path === "/v1/refunds" && method === "POST" && refundFails) { refundFails = false; return new Response("timeout", { status: 500 }); }
    if (path === "/v1/refunds" && method === "POST") return Response.json({ object: "refund", id: "re_1", payment_intent: body.get("payment_intent"),
      amount: Number(body.get("amount")), currency: "gbp", status: "succeeded" });
    throw new Error(`unexpected ${method} ${path}`);
  });
  const from = vi.fn((table: string) => ({ select: vi.fn(() => ({ eq: vi.fn(async (_k: string, _v: string) =>
    ({ error: null, data: table === "billing_subscriptions" ? [subRow] : [payRow] })) })) }));
  vi.mocked(getDb).mockReturnValue({ from } as unknown as SupabaseClient);
  vi.stubGlobal("fetch", fetcher);
  vi.mocked(getAdultSession).mockResolvedValue({ status: "authenticated", expiresAt: now / 1000 + 600,
    user: { id: "adult", email: "a@example.test", hasPaidPurchase: true, isCurrent: true, isAdmin: false } });
  return { provider, calls, fetcher, subRow, payRow };
}
const post = (body: string, origin = APP) => POST(new Request(`${APP}/api/account/membership`, { method: "POST", body,
  headers: { origin, "content-type": "application/x-www-form-urlencoded" } }));

beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(now); vi.stubEnv("NODE_ENV", "test"); vi.stubEnv("APP_URL", APP);
  vi.stubEnv("BILLING_MODE", "test"); vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_year");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture"); vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_" + "f".repeat(40));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe("KW-S2 account membership actions", () => {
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
    expect(Object.fromEntries(refund.body)).toEqual({ payment_intent: "pi_first", amount: "7900", reason: "requested_by_customer" });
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
    expect((await post("action=refund")).status).toBe(400);
    expect((await post("action=delete")).status).toBe(400);
    vi.mocked(getAdultSession).mockResolvedValueOnce({ status: "absent", user: null });
    expect((await post("action=cancel")).headers.get("location")).toBe("/sign-in?next=%2Faccount");
    expect(f.calls).toHaveLength(0);
  });
});
