import { afterEach, describe, expect, it, vi } from "vitest";
import type { AccessUser } from "../lib/access";
import type { AccountPurchase } from "../lib/billing/account";
import type { MemberPayment, MemberSubscription } from "../lib/billing/membership-account";

vi.mock("../lib/auth/session", () => ({ getAdultSession: vi.fn() }));
vi.mock("../lib/db", () => ({ getDb: vi.fn() }));
vi.mock("../lib/billing/account", async (original) => ({
  ...(await original<typeof import("../lib/billing/account")>()), accountPurchases: vi.fn(),
}));
vi.mock("../lib/billing/membership-account", async (original) => ({
  ...(await original<typeof import("../lib/billing/membership-account")>()), memberSubscription: vi.fn(),
}));

import { getAdultSession } from "../lib/auth/session";
import { getDb } from "../lib/db";
import { accountPurchases } from "../lib/billing/account";
import { memberSubscription } from "../lib/billing/membership-account";
import { familyPlusEntitlement, holdsFamilyPlus } from "../lib/entitlement/family-plus";
import { currentAdultHoldsFamilyPlus } from "../lib/entitlement/family-plus-server";

const now = Date.parse("2027-06-01T12:00:00Z");
const starts = "2027-01-01T12:00:00Z";
const ends = "2028-01-01T12:00:00Z";

const payment = (over: Partial<MemberPayment> = {}): MemberPayment => ({
  invoice: "in_1", paymentId: "pi_1", amountPence: 19900, renewal: false, paidAt: starts, periodEnd: ends,
  refunded: false, plan: "plus-year", cancelInfoAt: starts, ...over,
});
const plus = (over: Partial<MemberSubscription> = {}): MemberSubscription => ({
  id: "sub", intentId: "intent", providerSubscription: "sub_test", plan: "plus-year", checkoutPlan: "plus-year",
  upgradeInvoice: null, status: "active", cancelAtPeriodEnd: false, accessStarts: starts, currentPeriodEnd: ends,
  endedAt: null, payments: [payment()], ...over,
});
const adult: AccessUser = {
  id: "adult", email: "adult@example.test", hasPaidPurchase: true, isCurrent: true, isAdmin: false,
  accessStartsAt: starts, accessEndsAt: ends,
};
/** A redeemed gift covers library access; the adult's own paid window is kept separately. */
const gifted: AccessUser = { ...adult, viaGift: true, accessEndsAt: "2028-03-01T12:00:00Z", ownAccessEndsAt: ends };
const purchase: AccountPurchase = {
  id: "intent", tier: "system", amount_pence: 19900, currency: "GBP", paid_at: starts, period_end: ends,
  refunded: false, session_id: null,
};
const check = (user: AccessUser | null, sub: MemberSubscription | null, facts: { purchase?: AccountPurchase } = { purchase }) =>
  familyPlusEntitlement(user, sub, { ...facts, now });

describe("Family Plus entitlement (pure)", () => {
  it("grants an adult whose own paid Plus subscription is active", () => {
    expect(check(adult, plus())).toEqual({ holds: true });
    expect(holdsFamilyPlus(adult, plus(), { purchase, now })).toBe(true);
  });

  it("keeps Plus until the period end after the adult cancels renewal", () => {
    expect(check(adult, plus({ cancelAtPeriodEnd: true }))).toEqual({ holds: true });
  });

  it("denies Plus from the paid cutoff when the subscription advances before the renewal invoice", () => {
    const nextEnd = "2029-01-01T12:00:00Z";
    const updated = plus({ currentPeriodEnd: nextEnd });
    const cutoff = Date.parse(ends);
    const expired = { ...adult, isCurrent: false };
    expect(holdsFamilyPlus(adult, updated, { purchase, now: cutoff - 1 })).toBe(true);
    expect(holdsFamilyPlus(expired, updated, { purchase, now: cutoff })).toBe(false);
    expect(holdsFamilyPlus(gifted, updated, { purchase, now: cutoff })).toBe(false);

    const renewal = payment({ invoice: "in_2", paymentId: "pi_2", renewal: true, paidAt: ends, periodEnd: nextEnd });
    const renewed = { ...updated, payments: [renewal, payment()] };
    expect(holdsFamilyPlus({ ...adult, accessEndsAt: nextEnd }, renewed, { purchase, now: cutoff })).toBe(true);
  });

  it("grants an adult who pays for active Plus even while a gift also covers them", () => {
    expect(check(gifted, plus())).toEqual({ holds: true });
    expect(check({ ...gifted, accessEndsAt: "2029-06-01T12:00:00Z" }, plus({ cancelAtPeriodEnd: true }))).toEqual({ holds: true });
  });

  it("keeps Plus after a paid upgrade from Family", () => {
    const first = payment({ invoice: "in_family", plan: "family-year", amountPence: 9900 });
    const upgrade = payment({ invoice: "in_up", renewal: true, amountPence: 15000, paidAt: "2027-03-01T12:00:00Z" });
    expect(check(adult, plus({ checkoutPlan: "family-year", upgradeInvoice: "in_up", payments: [upgrade, first] })))
      .toEqual({ holds: true });
  });

  // Only a paid invoice sets the membership window, so a missing or lapsed one is refused as waiting or expired first.
  const closed: [string, AccessUser | null, MemberSubscription | null, { purchase?: AccountPurchase }, string][] = [
    ["signed out", null, plus(), { purchase }, "signed_out"],
    ["no subscription (one-off Family or nothing)", adult, null, { purchase }, "no_subscription"],
    ["annual Family", adult, plus({ plan: "family-year", checkoutPlan: "family-year", payments: [payment({ plan: "family-year", amountPence: 9900 })] }), { purchase }, "not_plus"],
    ["monthly Family", adult, plus({ plan: "family-month", checkoutPlan: "family-month", payments: [payment({ plan: "family-month", amountPence: 1100 })] }), { purchase }, "not_plus"],
    ["gift only, no payment of their own", { ...adult, viaGift: true, hasPaidPurchase: false }, null, {}, "no_subscription"],
    ["gift cover with a paid Family subscription", gifted, plus({ plan: "family-year", checkoutPlan: "family-year", payments: [payment({ plan: "family-year", amountPence: 9900 })] }), { purchase }, "not_plus"],
    ["gift cover with an expired own Plus", { ...gifted, ownAccessEndsAt: "2027-05-01T12:00:00Z" }, plus({ currentPeriodEnd: "2027-05-01T12:00:00Z", payments: [payment({ periodEnd: "2027-05-01T12:00:00Z" })] }), { purchase }, "expired"],
    ["gift cover with a refunded own Plus", gifted, plus({ payments: [payment({ refunded: true })] }), { purchase }, "refunded"],
    ["gift cover with a past due own Plus", gifted, plus({ status: "past_due" }), { purchase }, "past_due"],
    ["gift cover with an unpaid own Plus checkout", { ...gifted, hasPaidPurchase: false }, plus({ status: "incomplete", payments: [] }), { purchase: { ...purchase, paid_at: null } }, "waiting"],
    ["gift cover with no checkout record for the Plus subscription", gifted, plus(), {}, "no_purchase"],
    ["household cover from another adult's Plus", { ...adult, viaHousehold: true }, plus(), { purchase }, "household"],
    ["missing checkout record", adult, plus(), {}, "no_purchase"],
    ["another subscription's checkout record", adult, plus(), { purchase: { ...purchase, id: "other" } }, "no_purchase"],
    ["refunded checkout", adult, plus(), { purchase: { ...purchase, refunded: true } }, "refunded"],
    ["refunded Plus payment", adult, plus({ payments: [payment({ refunded: true })] }), { purchase }, "refunded"],
    ["past due renewal", adult, plus({ status: "past_due" }), { purchase }, "past_due"],
    ["ended subscription", adult, plus({ status: "canceled", endedAt: "2027-05-01T12:00:00Z" }), { purchase }, "ended"],
    ["unpaid or incomplete status", adult, plus({ status: "unpaid" }), { purchase }, "past_due"],
    ["expired period", { ...adult, accessEndsAt: "2027-05-01T12:00:00Z" }, plus({ currentPeriodEnd: "2027-05-01T12:00:00Z", payments: [payment({ periodEnd: "2027-05-01T12:00:00Z" })] }), { purchase }, "expired"],
    ["waiting for first invoice", { ...adult, hasPaidPurchase: false }, plus({ status: "incomplete", payments: [] }), { purchase: { ...purchase, paid_at: null } }, "waiting"],
    ["access not yet open", adult, plus({ accessStarts: "2027-07-01T12:00:00Z" }), { purchase }, "waiting"],
    ["no paid Plus invoice yet", adult, plus({ payments: [] }), { purchase }, "waiting"],
    ["open access but only an old Plus invoice", adult, plus({ payments: [payment({ periodEnd: "2027-05-01T12:00:00Z" })] }), { purchase }, "expired"],
    ["Plus invoice dated in the future", adult, plus({ payments: [payment({ paidAt: "2027-07-01T12:00:00Z" })] }), { purchase }, "no_plus_payment"],
    ["verified access has not started", { ...adult, accessStartsAt: "2027-07-01T12:00:00Z" }, plus(), { purchase }, "waiting"],
    ["expired own access despite a current invoice and gift", { ...gifted, ownAccessEndsAt: "2027-05-01T12:00:00Z" }, plus(), { purchase }, "expired"],
    ["gift without a verified own end", { ...gifted, ownAccessEndsAt: null }, plus(), { purchase }, "expired"],
    ["Plus refunded back to a Family period", adult, plus({ plan: "family-year", checkoutPlan: "family-year", status: "canceled", upgradeInvoice: "in_up", endedAt: "2027-12-01T12:00:00Z", payments: [payment({ plan: "family-year", amountPence: 9900 })] }), { purchase }, "not_plus"],
    ["unknown plan", adult, plus({ plan: "gold" as never }), { purchase }, "not_plus"],
  ];
  it.each(closed)("fails closed: %s", (_, user, sub, facts, reason) => {
    expect(check(user, sub, facts)).toEqual({ holds: false, reason });
  });
});

describe("currentAdultHoldsFamilyPlus (server wrapper)", () => {
  afterEach(() => { vi.useRealTimers(); vi.resetAllMocks(); });
  const signIn = () => vi.mocked(getAdultSession).mockResolvedValue({ status: "authenticated", user: adult, expiresAt: now / 1000 + 600 });

  it("answers from the signed-in adult's own records", async () => {
    vi.useFakeTimers({ now, toFake: ["Date"] });
    signIn();
    vi.mocked(getDb).mockReturnValue({} as never);
    vi.mocked(accountPurchases).mockResolvedValue([{ ...purchase, id: "older" }, purchase]);
    vi.mocked(memberSubscription).mockResolvedValue(plus());
    expect(await currentAdultHoldsFamilyPlus()).toBe(true);
    expect(memberSubscription).toHaveBeenCalledWith({}, adult);
  });

  it("fails closed when signed out", async () => {
    vi.mocked(getAdultSession).mockResolvedValue({ status: "expired", user: null });
    expect(await currentAdultHoldsFamilyPlus()).toBe(false);
    expect(memberSubscription).not.toHaveBeenCalled();
  });

  it("fails closed without a database", async () => {
    signIn();
    vi.mocked(getDb).mockReturnValue(null);
    expect(await currentAdultHoldsFamilyPlus()).toBe(false);
  });

  it("fails closed when a billing read throws", async () => {
    signIn();
    vi.mocked(getDb).mockReturnValue({} as never);
    vi.mocked(accountPurchases).mockResolvedValue([purchase]);
    vi.mocked(memberSubscription).mockRejectedValue(new Error("membership_unavailable"));
    expect(await currentAdultHoldsFamilyPlus()).toBe(false);
  });

  it("fails closed when the session read throws", async () => {
    vi.mocked(getAdultSession).mockRejectedValue(new Error("down"));
    expect(await currentAdultHoldsFamilyPlus()).toBe(false);
  });
});
