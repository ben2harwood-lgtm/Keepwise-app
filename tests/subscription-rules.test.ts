import { describe, expect, it } from "vitest";
import { BANK_HOLIDAYS_EW, cancelEnds, coolingOffEnds, workingDayFrom, commercialRefundEnds, endOfUkDay, foundingAccessStart, foundingFirstRenewal, foundingFirstRenewalDay, refundRight, ukDate } from "../lib/billing/subscription";

const at = (iso: string) => new Date(iso);

describe("founding first year (Ben, 11 Dec: charge on the day access starts)", () => {
  it("opens at payment and runs 365 days, for December buyers too", () => {
    expect(foundingAccessStart(at("2026-12-18T10:00:00Z")).toISOString()).toBe("2026-12-18T10:00:00.000Z");
    expect(foundingFirstRenewal(at("2026-12-18T10:00:00Z")).toISOString()).toBe("2027-12-18T10:00:00.000Z");
  });
  it("a December payment's 14-day refund window covers days of open access", () => {
    const paid = at("2026-12-18T10:00:00Z");
    expect(refundRight({ paidAt: paid, renewal: false, refunded: false, cancelInfoAt: paid }, at("2026-12-31T10:00:00Z"))).toBe("commercial");
    // Paid 18 Dec: the 14th day is 1 January 2027, a bank holiday, then a weekend: it runs to the end of Mon 4 Jan.
    expect(refundRight({ paidAt: paid, renewal: false, refunded: false, cancelInfoAt: paid }, at("2027-01-04T23:59:00Z"))).toBe("commercial");
    expect(refundRight({ paidAt: paid, renewal: false, refunded: false, cancelInfoAt: paid }, at("2027-01-05T00:00:00Z"))).toBeNull();
    expect(foundingAccessStart(paid).getTime()).toBeLessThanOrEqual(paid.getTime());
  });
  it("runs from the payment for later buyers, 365 UK days on, at the same UK clock time", () => {
    expect(foundingFirstRenewal(at("2027-03-01T09:30:00Z")).toISOString()).toBe("2028-02-29T09:30:00.000Z");
    // Summer: 10:00 BST stays 10:00 BST.
    expect(foundingFirstRenewal(at("2027-07-01T09:00:00Z")).toISOString()).toBe("2028-06-30T09:00:00.000Z");
  });
  it("gives the date checkout showed that UK day, whatever time the buyer pays (Astra, PR 78)", () => {
    // Checkout opened 09:00 GMT on 27 March 2027 shows 26 March 2028; paying at 23:30 GMT that day must match,
    // although 365 x 24 hours later is already 27 March in BST.
    expect(foundingFirstRenewalDay(at("2027-03-27T09:00:00Z"))).toBe("2028-03-26");
    for (const paid of ["2027-03-27T00:00:00Z", "2027-03-27T09:00:00Z", "2027-03-27T23:30:00Z"]) {
      expect(ukDate(foundingFirstRenewal(at(paid)))).toBe("2028-03-26");
    }
    // A 25-hour day (clocks back, 31 Oct 2027): paying at 23:30 GMT still renews on the shown day.
    expect(ukDate(foundingFirstRenewal(at("2027-10-31T23:30:00Z")))).toBe(foundingFirstRenewalDay(at("2027-10-31T23:30:00Z")));
    // Every hour of a year: the renewal falls on the day shown, never earlier than 364 days on.
    for (let t = Date.parse("2027-01-01T00:00:00Z"); t < Date.parse("2028-01-01T00:00:00Z"); t += 3_600_000) {
      const renewal = foundingFirstRenewal(new Date(t));
      expect(ukDate(renewal)).toBe(foundingFirstRenewalDay(new Date(t)));
      expect(renewal.getTime() - t).toBeGreaterThan(364 * 86_400_000);
    }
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
  it("is the same day as the 14 days to cancel any payment", () => {
    const paid = at("2028-01-18T12:00:00Z");
    expect(commercialRefundEnds(paid).toISOString()).toBe("2028-02-02T00:00:00.000Z");
    expect(coolingOffEnds(paid).getTime()).toBe(commercialRefundEnds(paid).getTime());
  });
});

describe("which refund right applies", () => {
  const renewal = { paidAt: at("2028-01-18T12:00:00Z"), renewal: true, refunded: false, cancelInfoAt: at("2028-01-18T12:00:01Z") };
  const first = { ...renewal, renewal: false };
  it("to the end of the 14th UK day after the day of any payment, first or renewal", () => {
    for (const p of [first, renewal]) {
      expect(refundRight(p, at("2028-01-20T00:00:00Z"))).toBe("commercial");
      expect(refundRight(p, at("2028-02-01T23:59:59Z"))).toBe("commercial");
      expect(refundRight(p, at("2028-02-02T00:00:00Z"))).toBeNull();
    }
  });
  it("Astra's case: paid 10:00 on 3 December, still open at 18:00 on 17 December, closed on the 18th", () => {
    const paid = { paidAt: at("2026-12-03T10:00:00Z"), renewal: false, refunded: false, cancelInfoAt: at("2026-12-03T10:01:00Z") };
    expect(refundRight(paid, at("2026-12-17T18:00:00Z"))).toBe("commercial");
    expect(refundRight(paid, at("2026-12-18T00:00:00Z"))).toBeNull();
  });
  it("never for a refunded or future payment", () => {
    expect(refundRight({ ...first, refunded: true }, at("2028-01-19T00:00:00Z"))).toBeNull();
    expect(refundRight(first, at("2028-01-17T00:00:00Z"))).toBeNull();
  });
});

describe("the period to cancel runs on when the cancellation details are late (CCR 2013 reg 31)", () => {
  const paidAt = at("2026-12-03T10:00:00Z");
  it("sent on the payment day: the ordinary end of 17 December", () => {
    expect(cancelEnds({ paidAt, cancelInfoAt: at("2026-12-03T10:05:00Z") }).toISOString()).toBe("2026-12-18T00:00:00.000Z");
  });
  it("sent late: 14 days after the day they were sent, if later", () => {
    expect(cancelEnds({ paidAt, cancelInfoAt: at("2027-02-01T09:00:00Z") }).toISOString()).toBe("2027-02-16T00:00:00.000Z");
    // Sent within the ordinary period, the ordinary end can still be the later one... and 14 days after a send on
    // 10 December is later than 17 December.
    expect(cancelEnds({ paidAt, cancelInfoAt: at("2026-12-10T09:00:00Z") }).toISOString()).toBe("2026-12-25T00:00:00.000Z");
  });
  it("never sent: 12 months after the ordinary end, and a late send can't go past that", () => {
    expect(cancelEnds({ paidAt, cancelInfoAt: null }).toISOString()).toBe("2027-12-18T00:00:00.000Z");
    expect(cancelEnds({ paidAt, cancelInfoAt: at("2027-12-17T12:00:00Z") }).toISOString()).toBe("2027-12-18T00:00:00.000Z");
    expect(refundRight({ paidAt, renewal: false, refunded: false, cancelInfoAt: null }, at("2027-06-01T12:00:00Z"))).toBe("commercial");
  });
});

describe("checkout's renewal date is the date charged", () => {
  it("is the same calculation (foundingFirstRenewalDay reads foundingFirstRenewal)", () => {
    for (const paid of ["2027-03-27T23:59:00Z", "2027-03-28T00:05:00Z", "2026-12-11T10:00:00Z"]) {
      expect(foundingFirstRenewalDay(at(paid))).toBe(ukDate(foundingFirstRenewal(at(paid))));
    }
    expect(foundingFirstRenewalDay(at("2026-12-11T10:00:00Z"))).toBe("2027-12-11");
  });
});

describe("a last day on a weekend or bank holiday runs to the next working day (Team 12 / Astra, PR 79)", () => {
  it("an 11 December 2026 payment can be cancelled until the end of Tuesday 29 December", () => {
    expect(commercialRefundEnds(at("2026-12-11T10:00:00Z")).toISOString()).toBe("2026-12-30T00:00:00.000Z");
    expect(refundRight({ paidAt: at("2026-12-11T10:00:00Z"), renewal: false, refunded: false, cancelInfoAt: at("2026-12-11T10:01:00Z") },
      at("2026-12-28T18:00:00Z"))).toBe("commercial");
  });
  it("weekends and Easter move on; a working day stays", () => {
    expect(workingDayFrom("2027-01-02")).toBe("2027-01-04"); // Saturday
    expect(workingDayFrom("2027-03-26")).toBe("2027-03-30"); // Good Friday, weekend, Easter Monday
    expect(workingDayFrom("2027-06-15")).toBe("2027-06-15");
  });
  it("the bank holiday list reaches at least a year past today, so no deadline is cut short", () => {
    const last = BANK_HOLIDAYS_EW[BANK_HOLIDAYS_EW.length - 1];
    expect(Date.parse(`${last}T00:00:00Z`) - Date.now()).toBeGreaterThan(400 * 86_400_000);
  });
});
