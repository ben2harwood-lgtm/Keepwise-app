/** Buying again after a membership ends: what the pages offer and what checkout allows. Fakes only, no network. */
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { SupabaseClient } from "@supabase/supabase-js";

const sales = vi.hoisted(() => ({ open: true }));
vi.mock("../lib/sales-open", () => ({ salesOpen: async () => sales.open }));
vi.mock("../lib/billing/membership-account", async original => ({
  ...await original<typeof import("../lib/billing/membership-account")>(), memberSubscription: vi.fn(),
}));
import { memberSubscription, type MemberSubscription } from "../lib/billing/membership-account";
import { membershipState } from "../lib/billing/membership-state";
import { canRejoin, purchaseDetails } from "../lib/billing/standing";
import { databaseCheckoutIo, prepareCheckout, startNowWording, type CheckoutIo } from "../lib/checkout";
import { StandingNote } from "../components/StandingNote";
import type { AccessUser } from "../lib/access";

const NOW = Date.now(); const day = (n: number) => new Date(NOW + n * 86_400_000).toISOString();
const adult: AccessUser = { id: "adult-1", email: "adult@example.test", hasPaidPurchase: true, hasSubscriptionWindow: true, isCurrent: false, isAdmin: false,
  accessStartsAt: day(-40), accessEndsAt: day(-9) };
const ended = { id: "s", intentId: "old", providerSubscription: "sub_old", plan: "family-month", status: "canceled", cancelAtPeriodEnd: true,
  accessStarts: day(-40), currentPeriodEnd: day(-9), endedAt: day(-9),
  payments: [{ invoice: "in_1", paymentId: "pi_1", amountPence: 1100, renewal: false, paidAt: day(-40), periodEnd: day(-9), refunded: false, cancelInfoAt: day(-40) }] } as MemberSubscription;
afterEach(() => { sales.open = true; vi.unstubAllEnvs(); vi.clearAllMocks(); });

const NEXT = "12345678-1234-4234-8234-123456789abc";
function fakes(allowed: unknown, session: Record<string, unknown> | null = null) {
  vi.stubEnv("BILLING_MODE", "test"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture"); vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_" + "f".repeat(40)); vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_fixture");
  vi.mocked(memberSubscription).mockResolvedValue(ended);
  const data = [{ id: "old", session_id: "cs_test_old", refunded: false, retired_at: null, paid_at: day(-40) },
    ...(session ? [{ id: NEXT, session_id: "cs_test_next", refunded: false, retired_at: null, paid_at: null }] : [])];
  const db = { rpc: vi.fn(async () => ({ data: allowed, error: allowed === null ? {} : null })),
    from: () => ({ select: () => ({ eq: () => ({ eq: async () => ({ data, error: null }) }) }) }) };
  const fetcher = vi.fn(async (input: string | URL | Request) => Response.json(String(input).includes("/payment_intents/")
    ? { object: "payment_intent", id: "pi_next", livemode: false, status: "processing", currency: "gbp", amount: 1100, amount_received: 0 }
    : String(input).includes("/invoices/") ? { object: "invoice", id: "in_next", livemode: false, status: "open", billing_reason: "subscription_create", currency: "gbp", amount_due: 1100, amount_paid: 0,
      parent: { type: "subscription_details", subscription_details: { subscription: "sub_next" } },
      payments: { object: "list", has_more: false, data: [{ status: "open", payment: { type: "payment_intent", payment_intent: "pi_next" } }] } }
    : { object: "checkout.session", id: "cs_test_next", livemode: false, client_reference_id: NEXT, status: "complete", mode: "subscription",
      payment_intent: null, subscription: "sub_next", invoice: "in_next", ...session }));
  return { db: db as unknown as SupabaseClient, rpc: db.rpc, fetcher };
}

it("offers a new membership only when the database says the old one is over", async () => {
  const yes = fakes(true);
  expect(await purchaseDetails(adult, yes.db, yes.fetcher)).toMatchObject({ standing: "closed", rejoin: true });
  expect(yes.rpc).toHaveBeenCalledWith("kws_can_rejoin", { adult: "adult-1" });
  for (const answer of [false, null]) {
    const no = fakes(answer);
    expect((await purchaseDetails(adult, no.db, no.fetcher)).rejoin).toBeUndefined();
  }
});
it("never asks or offers while sales are closed", async () => {
  sales.open = false; const { db, rpc } = fakes(true);
  expect(await canRejoin(db, adult)).toBe(false); expect(rpc).not.toHaveBeenCalled();
});
it.each([["paid", "confirming"], ["unpaid", "pending"]])("shows a new payment that is %s instead of the old ending", async (payment_status, standing) => {
  const { db, fetcher } = fakes(true, { payment_status });
  expect(await purchaseDetails(adult, db, fetcher)).toEqual({ standing });
});
it("makes no offer when it can't read whether the next one has been paid for", async () => {
  const { db } = fakes(true, { payment_status: "paid" });
  const found = await purchaseDetails(adult, db, async () => { throw new Error("timeout"); });
  expect(found.standing).toBe("closed"); expect(found.rejoin).toBeUndefined();
  const unread = { rpc: async () => ({ data: true, error: null }), from: () => ({ select: () => ({ eq: () => ({ eq: async () => ({ data: null, error: {} }) }) }) }) };
  expect((await purchaseDetails(adult, unread as unknown as SupabaseClient)).rejoin).toBeUndefined();
});
it("puts the link on the ended note, hidden in the store apps and gone when sales close", () => {
  const note = (open: boolean, rejoin: boolean) => renderToStaticMarkup(<StandingNote standing="closed" state={membershipState(adult, ended)} rejoin={rejoin} sales={open} />);
  expect(note(true, true)).toMatch(/<p data-kw-buy="true"><a[^>]*href="\/checkout\/system"[^>]*>See the membership<\/a>/);
  expect(note(false, true)).not.toContain("/checkout/system"); expect(note(true, false)).not.toContain("/checkout/system");
});
it("treats the next membership as waiting until it is confirmed itself", () => {
  const next = { ...ended, id: "s2", intentId: NEXT, status: "active", cancelAtPeriodEnd: false, endedAt: null, accessStarts: day(-0.01), currentPeriodEnd: day(31),
    payments: [{ ...ended.payments[0], invoice: "in_2", paidAt: day(-0.01), periodEnd: day(31), cancelInfoAt: null }] } as MemberSubscription;
  expect(membershipState(adult, next).kind).toBe("waiting");
  expect(membershipState({ ...adult, accessStartsAt: next.accessStarts, accessEndsAt: day(31) }, next).kind).toBe("active");
});

const plan = "family-month"; const tick = startNowWording(new Date(NOW), plan).version;
it("lets an adult through to a new checkout only once their own access has ended", async () => {
  const createIntent = vi.fn(async () => { throw new Error("reached"); });
  const io = (user: AccessUser) => ({ adult: async () => user, createIntent } as unknown as CheckoutIo);
  await expect(prepareCheckout("system", io(adult), tick, new Date(NOW), plan)).rejects.toThrow("reached");
  createIntent.mockClear();
  for (const user of [{ ...adult, accessEndsAt: day(1) }, { ...adult, accessEndsAt: null }, { ...adult, hasSubscriptionWindow: false },
    { ...adult, viaGift: true, accessEndsAt: day(-1), ownAccessEndsAt: day(5) }]) {
    await expect(prepareCheckout("system", io(user), tick, new Date(NOW), plan)).rejects.toThrow("checkout_denied");
  }
  expect(createIntent).not.toHaveBeenCalled();
});
it("never starts a second session on a checkout the database says is paid", async () => {
  const row = { id: "old", user_id: "adult-1", auth_subject: "subject", tier: "system", plan, amount_pence: 1100, currency: "GBP", price_id: "price_x",
    session_id: null, created_at: day(-40), provider_context: null, refunded: false, paid_at: day(-40), payment_id: "pi_1" };
  const db = { rpc: async () => ({ data: row, error: null }), from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { auth_subject: "subject" }, error: null }) }) }) }) };
  const create = vi.fn();
  await expect(databaseCheckoutIo(db as unknown as SupabaseClient, adult, create, "price_x").createIntent("adult-1", "system", plan)).rejects.toThrow("checkout_denied");
  expect(create).not.toHaveBeenCalled();
});

/** A payment from the ended membership, refunded after buying again. */
const route = vi.hoisted(() => ({ request: vi.fn(async (..._: unknown[]) => true as boolean | null), past: vi.fn(async (..._: unknown[]) => [] as unknown[]) }));
it.each([["in_1", "past-refund&invoice=in_1", true], ["in_1", "held", false], ["in_other", "held", true]])("refund of %s after buying again answers %s", async (invoice, result, done) => {
  vi.resetModules();
  vi.doMock("../lib/auth/session", () => ({ getAdultSession: async () => ({ status: "authenticated", user: adult }) }));
  vi.doMock("../lib/auth/policy", async original => ({ ...await original<typeof import("../lib/auth/policy")>(), sameOriginPost: () => true }));
  vi.doMock("../lib/db", () => ({ getDb: () => ({}) }));
  vi.doMock("../lib/notices/acknowledgement", () => ({ requestCancellation: route.request, withRenewalClaim: vi.fn() }));
  vi.doMock("../lib/billing/membership-account", () => ({ setRenewal: vi.fn(), pastMemberships: route.past,
    memberSubscription: async () => ({ ...ended, id: "s2", intentId: NEXT, payments: [{ ...ended.payments[0], invoice: "in_2" }] }) }));
  route.request.mockResolvedValue(done); route.past.mockResolvedValue([ended]);
  const { POST } = await import("../app/api/account/membership/route");
  const response = await POST(new Request("https://keepwise.test/api/account/membership", { method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ action: "refund", invoice }) }));
  expect(response.headers.get("location")).toBe(`/account?result=${result}`);
  if (invoice === "in_1") expect(route.request).toHaveBeenCalledWith({}, "adult-1", ended, "refund", "in_1", expect.any(Date));
  else expect(route.request).not.toHaveBeenCalled();
});
