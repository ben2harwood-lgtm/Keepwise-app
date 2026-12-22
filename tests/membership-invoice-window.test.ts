import { describe, expect, it } from "vitest";
import { membershipState, receiptMembership } from "../lib/billing/membership-state";

// The renewal window comes only from verified paid invoices (Neon review of the membership holds).
const pay = (over: Record<string, unknown>) => ({ invoice: "in_1", paymentId: "pi_1", amountPence: 9900, renewal: false,
  paidAt: "2026-06-02T12:00:00Z", periodEnd: "2027-06-02T12:00:00Z", refunded: false, cancelInfoAt: null, ...over });
const sub = (over: Record<string, unknown>, payments: unknown[]) => ({ id: "row", intentId: "p1", providerSubscription: "sub_1",
  status: "active", plan: "family-year", endedAt: null, accessStarts: "2026-06-02T12:00:00Z",
  currentPeriodEnd: "2027-06-02T12:00:00Z", cancelAtPeriodEnd: false, payments, ...over }) as never;
const adult = (over: Record<string, unknown> = {}) => ({ hasPaidPurchase: true, viaHousehold: false, viaGift: false,
  accessStartsAt: "2026-06-02T12:00:00Z", accessEndsAt: "2028-06-02T12:00:00Z", ...over }) as never;
const now = (iso: string) => ({ now: Date.parse(iso) });

describe("membership window from paid invoices only", () => {
  it("ignores an older, longer access window from a previous purchase", () => {
    const s = membershipState(adult(), sub({}, [pay({})]), now("2026-12-01T12:00:00Z"));
    expect(s).toMatchObject({ kind: "active", date: "2027-06-02T12:00:00Z" });
  });

  it("does not let a gift window hide a failed renewal", () => {
    const first = pay({});
    const s = membershipState(adult({ viaGift: true }), sub({ status: "past_due", currentPeriodEnd: "2028-06-02T12:00:00Z" }, [first]),
      now("2027-06-02T13:00:00Z"));
    expect(s).toMatchObject({ kind: "past_due" });
  });

  it.each([
    ["zero-amount", { amountPence: 0 }],
    ["negative", { amountPence: -5000 }],
    ["unpaid", { paidAt: "" }],
  ])("a %s invoice does not extend the window or clear past_due", (_, bad) => {
    const first = pay({});
    const extra = pay({ invoice: "in_x", renewal: true, periodEnd: "2028-06-02T12:00:00Z", ...bad });
    const s = membershipState(adult(), sub({ status: "past_due", currentPeriodEnd: "2028-06-02T12:00:00Z" }, [first, extra]),
      now("2027-06-02T13:00:00Z"));
    expect(s).toMatchObject({ kind: "past_due" });
  });

  it("gives the same answer whatever order the invoices arrive in, and ignores an unparseable period", () => {
    const a = pay({ invoice: "in_bad", periodEnd: "invalid" });
    const b = pay({ invoice: "in_ok", renewal: true, periodEnd: "2028-06-02T12:00:00Z" });
    const first = pay({ invoice: "in_first" });
    for (const list of [[a, first, b], [b, first, a], [first, a, b]]) {
      const s = membershipState(adult({ viaGift: true }), sub({ currentPeriodEnd: "2028-06-02T12:00:00Z" }, list), now("2027-12-01T12:00:00Z"));
      expect(s).toMatchObject({ kind: "active", date: "2028-06-02T12:00:00Z" });
    }
  });

  it("keeps past_due when a renewal has already been paid (Month 3, post-upgrade and Year 3 failures)", () => {
    const first = pay({ invoice: "in_1", amountPence: 1100, periodEnd: "2027-02-28T12:00:00Z", paidAt: "2027-01-31T12:00:00Z" });
    const month2 = pay({ invoice: "in_2", renewal: true, amountPence: 1100, paidAt: "2027-02-28T12:00:00Z", periodEnd: "2027-03-31T12:00:00Z" });
    const failing = { plan: "family-month", status: "past_due", currentPeriodEnd: "2027-03-31T11:00:00Z" };
    const at = now("2027-03-31T11:30:00Z");
    expect(membershipState(adult(), sub(failing, [first, month2]), at)).toMatchObject({ kind: "past_due" });
    expect(membershipState(adult(), sub({ ...failing, cancelAtPeriodEnd: true }, [first, month2]), at)).toMatchObject({ kind: "past_due" });
    const upg = pay({ invoice: "in_upg", renewal: true, plan: "plus-year", periodEnd: "2028-06-15T12:00:00Z", amountPence: 14100 });
    expect(membershipState(adult(), sub({ plan: "plus-year", status: "past_due", upgradeInvoice: "in_upg", currentPeriodEnd: "2028-06-14T12:00:00Z" }, [pay({}), upg]),
      now("2028-06-14T13:00:00Z"))).toMatchObject({ kind: "past_due" });
  });

  it("takes reinstated Family cover from the paid Family invoice, not the subscription end date", () => {
    const family = pay({ invoice: "in_fam" });
    const upgrade = pay({ invoice: "in_upg", renewal: true, amountPence: 10000, periodEnd: "2027-09-02T12:00:00Z", refunded: true });
    const canceled = { status: "canceled", plan: "family-year", upgradeInvoice: "in_upg", endedAt: "2027-09-02T12:00:00Z" };
    expect(membershipState(adult(), sub(canceled, [family, upgrade]), now("2027-03-01T12:00:00Z")))
      .toMatchObject({ kind: "active", message: "Your Family membership runs until 2 June 2027. It will not renew." });
    expect(membershipState(adult(), sub(canceled, [family, upgrade]), now("2027-07-01T12:00:00Z")).kind).not.toBe("active");
    expect(membershipState(adult(), sub(canceled, [{ ...family, refunded: true }, upgrade]), now("2027-03-01T12:00:00Z")).kind).toBe("refunded");
  });

  // kws_plus_upgrade.sql puts the plan back to Family in both cases. Only ended_at tells them apart:
  // the Family period end when Family is restored, or the refund time when its refund right had closed.
  describe("after a Plus upgrade is refunded", () => {
    const family = pay({ invoice: "in_fam", plan: "family-year" });
    const upgrade = pay({ invoice: "in_upg", renewal: true, plan: "plus-year", amountPence: 10000,
      paidAt: "2026-09-02T12:00:00Z", periodEnd: "2027-09-02T12:00:00Z", refunded: true });
    const refunded = (endedAt: string | null) => sub({ status: "canceled", plan: "family-year", checkoutPlan: "family-year",
      upgradeInvoice: "in_upg", cancelAtPeriodEnd: true, endedAt }, [upgrade, family]);

    it.each(["2026-09-10T12:00:00Z", null])("does not report active Family when it was not restored (cutoff %s)", endedAt => {
      for (const at of ["2026-09-10T12:00:01Z", "2026-12-01T12:00:00Z", "2027-06-02T11:59:59Z"]) {
        const state = membershipState(adult({ hasPaidPurchase: false, accessEndsAt: endedAt }), refunded(endedAt), now(at));
        expect(state).toMatchObject({ kind: "refunded", control: null });
        expect(state.message).not.toContain("Family membership runs until");
      }
    });

    it("keeps a restored Family active until its original end, and no longer", () => {
      const restored = refunded("2027-06-02T12:00:00Z");
      for (const at of ["2026-09-10T12:00:01Z", "2027-06-02T11:59:59Z"]) {
        expect(membershipState(adult(), restored, now(at))).toMatchObject({ kind: "active", source: "manual", control: null,
          message: "Your Family membership runs until 2 June 2027. It will not renew." });
      }
      expect(membershipState(adult(), restored, now("2027-06-02T12:00:00Z")).kind).toBe("refunded");
    });
  });

  it("does not take Plus renewals as Family cover", () => {
    const family = pay({ invoice: "in_fam" });
    const upgrade = pay({ invoice: "in_upg", renewal: true, plan: "plus-year", periodEnd: "2027-09-02T12:00:00Z", refunded: true });
    const plus2 = pay({ invoice: "in_plus_2", renewal: true, plan: "plus-year", periodEnd: "2028-09-02T12:00:00Z" });
    const canceled = { status: "canceled", plan: "family-year", upgradeInvoice: "in_upg", endedAt: "2028-09-02T12:00:00Z" };
    const s = membershipState(adult(), sub(canceled, [family, upgrade, plus2]), now("2027-07-01T12:00:00Z"));
    expect(s.kind).not.toBe("active");
  });

  it("builds a receipt only from recorded invoices, whatever the order", () => {
    const purchase = { id: "p1", paid_at: "2026-06-02T12:00:00Z", refunded: false, amount_pence: 9900, period_end: "2027-06-02T12:00:00Z", tier: "family" } as never;
    const trial = pay({ invoice: "in_trial", amountPence: 0, periodEnd: "2026-07-02T12:00:00Z" });
    const bad = pay({ invoice: "in_bad", periodEnd: "invalid" });
    const ok = pay({ invoice: "in_ok" });
    for (const list of [[trial, bad, ok], [ok, bad, trial], [bad, ok, trial]]) {
      const r = receiptMembership(adult(), purchase, sub({}, list));
      expect(r.paidThrough).toBe("2027-06-02T12:00:00Z");
      expect(r.amountPence).toBe(9900);
    }
  });
});
