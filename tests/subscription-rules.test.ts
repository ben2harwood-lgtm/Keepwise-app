import { describe, expect, it } from "vitest";
import { coolingOffEnds, commercialRefundEnds, endOfUkDay, foundingAccessStart, foundingFirstRenewal, refundRight, ukDate } from "../lib/billing/subscription";

const at = (iso: string) => new Date(iso);

describe("founding first year (Ben, 11 Dec: charge on the day access starts)", () => {
  it("opens at payment and runs 365 days, for December buyers too", () => {
    expect(foundingAccessStart(at("2026-12-18T10:00:00Z")).toISOString()).toBe("2026-12-18T10:00:00.000Z");
    expect(foundingFirstRenewal(at("2026-12-18T10:00:00Z")).toISOString()).toBe("2027-12-18T10:00:00.000Z");
  });
  it("a December payment's 14-day refund window covers days of open access", () => {
    const paid = at("2026-12-18T10:00:00Z");
    expect(refundRight({ paidAt: paid, renewal: false, refunded: false }, at("2026-12-31T10:00:00Z"))).toBe("commercial");
    expect(refundRight({ paidAt: paid, renewal: false, refunded: false }, at("2027-01-02T10:00:00Z"))).toBeNull();
    expect(foundingAccessStart(paid).getTime()).toBeLessThanOrEqual(paid.getTime());
  });
  it("runs from the payment for later buyers", () => {
    expect(foundingFirstRenewal(at("2027-03-01T09:30:00Z")).toISOString()).toBe("2028-02-29T09:30:00.000Z");
  });
});

describe("UK calendar days", () => {
  it("ends a winter day at midnight GMT and a summer day at midnight BST", () => {
    expect(endOfUkDay("2027-01-31").toISOString()).toBe("2027-02-01T00:00:00.000Z");
    expect(endOfUkDay("2027-07-01").toISOString()).toBe("2027-07-01T23:00:00.000Z");
    // Clocks change: last Sunday of March / October 2027.
    expect(endOfUkDay("2027-03-27").toISOString()).toBe("2027-03-28T00:00:00.000Z");
    expect(endOfUkDay("2027-03-28").toISOString()).toBe("2027-03-28T23:00:00.000Z");
    expect(endOfUkDay("2027-10-30").toISOString()).toBe("2027-10-30T23:00:00.000Z");
    expect(endOfUkDay("2027-10-31").toISOString()).toBe("2027-11-01T00:00:00.000Z");
  });
  it("reads the UK date, not the UTC date", () => {
    expect(ukDate(at("2027-07-01T23:30:00Z"))).toBe("2027-07-02");
    expect(ukDate(at("2027-01-01T23:30:00Z"))).toBe("2027-01-01");
  });
});

describe("renewal cooling-off (DMCC s265(2))", () => {
  it("runs to the end of the 14th day beginning with the day after renewal", () => {
    // Renewed 18 Jan 2028 at 00:00 GMT: day after is 19 Jan, 14th day is 1 Feb, ends 2 Feb 00:00 GMT.
    expect(coolingOffEnds(at("2028-01-18T00:00:00Z")).toISOString()).toBe("2028-02-02T00:00:00.000Z");
    // Renewed at noon BST on 1 Jul 2027: 14th day is 15 Jul, ends 15 Jul 23:00 UTC.
    expect(coolingOffEnds(at("2027-07-01T11:00:00Z")).toISOString()).toBe("2027-07-15T23:00:00.000Z");
  });
  it("is later than the commercial 14 days to the instant", () => {
    const paid = at("2028-01-18T12:00:00Z");
    expect(commercialRefundEnds(paid).toISOString()).toBe("2028-02-01T12:00:00.000Z");
    expect(coolingOffEnds(paid).getTime()).toBeGreaterThan(commercialRefundEnds(paid).getTime());
  });
});

describe("which refund right applies", () => {
  const renewal = { paidAt: at("2028-01-18T12:00:00Z"), renewal: true, refunded: false };
  const first = { ...renewal, renewal: false };
  it("commercial within 14 days of any payment", () => {
    expect(refundRight(first, at("2028-02-01T12:00:00Z"))).toBe("commercial");
    expect(refundRight(renewal, at("2028-01-20T00:00:00Z"))).toBe("commercial");
  });
  it("cooling-off covers the rest of the final statutory day for a renewal only", () => {
    expect(refundRight(renewal, at("2028-02-01T20:00:00Z"))).toBe("cooling-off");
    expect(refundRight(first, at("2028-02-01T20:00:00Z"))).toBeNull();
    expect(refundRight(renewal, at("2028-02-02T00:00:00Z"))).toBeNull();
  });
  it("never for a refunded or future payment", () => {
    expect(refundRight({ ...first, refunded: true }, at("2028-01-19T00:00:00Z"))).toBeNull();
    expect(refundRight(first, at("2028-01-17T00:00:00Z"))).toBeNull();
  });
});
