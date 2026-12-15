import { describe, expect, it } from "vitest";
import { ukBankHolidays, cancelDeadlines, cancelEnds, coolingOffEnds, workingDayFrom, commercialRefundEnds, endOfUkDay, firstRenewal, refundRight, ukDate } from "../lib/billing/subscription";

const at = (iso: string) => new Date(iso);

const firstRenewalDay = (date: Date) => new Date(Date.parse(ukDate(date)) + 365 * 86_400_000).toISOString().slice(0, 10);

it.each([
  ["2027-03-15T23:30Z", "2027-04-16"],
  ["2027-10-15T23:30Z", "2027-11-15"],
  ["2027-08-30T23:30Z", "2027-10-01"],
  ["2028-01-31T12:00Z", "2028-02-29"],
])("shows the UK date of Stripe's monthly cycle from %s", (start, day) => {
  expect(ukDate(firstRenewal(at(start), "month"))).toBe(day);
});

describe("annual membership (Ben, 11 Dec: charge on the day access starts)", () => {
  it("opens at payment and runs 365 days, for December buyers too", () => {
    expect(firstRenewal(at("2027-01-31T10:00:00Z"), "month").toISOString()).toBe("2027-02-28T10:00:00.000Z");
    expect(firstRenewal(at("2026-12-18T10:00:00Z")).toISOString()).toBe("2027-12-18T10:00:00.000Z");
  });
  it("a December payment's 14-day refund window covers days of open access", () => {
    const paid = at("2026-12-18T10:00:00Z");
    expect(refundRight({ paidAt: paid, renewal: false, refunded: false, cancelInfoAt: paid }, at("2026-12-31T10:00:00Z"))).toBe("commercial");
    // Paid 18 Dec: the 14th day is 1 January 2027, a bank holiday, then a weekend and Scotland's Mon 4 Jan: it runs
    // to the end of Tue 5 Jan.
    expect(refundRight({ paidAt: paid, renewal: false, refunded: false, cancelInfoAt: paid }, at("2027-01-05T23:59:00Z"))).toBe("commercial");
    expect(refundRight({ paidAt: paid, renewal: false, refunded: false, cancelInfoAt: paid }, at("2027-01-06T00:00:00Z"))).toBeNull();
    expect(firstRenewal(paid)).toEqual(at("2027-12-18T10:00:00Z"));
  });
  it("runs from the payment for later buyers, 365 UK days on, at the same UK clock time", () => {
    expect(firstRenewal(at("2027-03-01T09:30:00Z")).toISOString()).toBe("2028-02-29T09:30:00.000Z");
    // Summer: 10:00 BST stays 10:00 BST.
    expect(firstRenewal(at("2027-07-01T09:00:00Z")).toISOString()).toBe("2028-06-30T09:00:00.000Z");
  });
  it("gives the date checkout showed that UK day, whatever time the buyer pays (Astra, PR 78)", () => {
    // Checkout opened 09:00 GMT on 27 March 2027 shows 26 March 2028; paying at 23:30 GMT that day must match,
    // although 365 x 24 hours later is already 27 March in BST.
    expect(firstRenewalDay(at("2027-03-27T09:00:00Z"))).toBe("2028-03-26");
    for (const paid of ["2027-03-27T00:00:00Z", "2027-03-27T09:00:00Z", "2027-03-27T23:30:00Z"]) {
      expect(ukDate(firstRenewal(at(paid)))).toBe("2028-03-26");
    }
    // A 25-hour day (clocks back, 31 Oct 2027): paying at 23:30 GMT still renews on the shown day.
    expect(ukDate(firstRenewal(at("2027-10-31T23:30:00Z")))).toBe(firstRenewalDay(at("2027-10-31T23:30:00Z")));
    // Every hour of a year: the renewal falls on the day shown, never earlier than 364 days on.
    for (let t = Date.parse("2027-01-01T00:00:00Z"); t < Date.parse("2028-01-01T00:00:00Z"); t += 3_600_000) {
      const renewal = firstRenewal(new Date(t));
      expect(ukDate(renewal)).toBe(firstRenewalDay(new Date(t)));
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
  it("never sent: 12 months after the ordinary end; received within the 12 months beginning 4 December 2026, the full 14 days after it (reg 31(2)); after them, nothing added (Astra round 6)", () => {
    expect(cancelEnds({ paidAt, cancelInfoAt: null }).toISOString()).toBe("2027-12-18T00:00:00.000Z");
    expect(cancelDeadlines({ paidAt, cancelInfoAt: at("2027-12-02T12:00:00Z") }).statutory?.toISOString()).toBe("2027-12-17T00:00:00.000Z"); // end of 16 December
    expect(cancelDeadlines({ paidAt, cancelInfoAt: at("2027-12-03T12:00:00Z") }).statutory?.toISOString()).toBe("2027-12-18T00:00:00.000Z"); // last day in: end of 17 December
    expect(cancelEnds({ paidAt, cancelInfoAt: at("2027-12-17T12:00:00Z") }).toISOString()).toBe("2027-12-18T00:00:00.000Z"); // outside the window: nothing added
    expect(refundRight({ paidAt, renewal: false, refunded: false, cancelInfoAt: null }, at("2027-06-01T12:00:00Z"))).toBe("commercial");
  });
});

describe("checkout's renewal date is the date charged", () => {
  it("is the same calculation (firstRenewalDay reads firstRenewal)", () => {
    for (const paid of ["2027-03-27T23:59:00Z", "2027-03-28T00:05:00Z", "2026-12-11T10:00:00Z"]) {
      expect(firstRenewalDay(at(paid))).toBe(ukDate(firstRenewal(at(paid))));
    }
    expect(firstRenewalDay(at("2026-12-11T10:00:00Z"))).toBe("2027-12-11");
  });
});

describe("a last day on a weekend or bank holiday runs to the next working day (Team 12 / Astra, PR 79)", () => {
  it("an 11 December 2026 payment can be cancelled until the end of Tuesday 29 December", () => {
    expect(commercialRefundEnds(at("2026-12-11T10:00:00Z")).toISOString()).toBe("2026-12-30T00:00:00.000Z");
    expect(refundRight({ paidAt: at("2026-12-11T10:00:00Z"), renewal: false, refunded: false, cancelInfoAt: at("2026-12-11T10:01:00Z") },
      at("2026-12-28T18:00:00Z"))).toBe("commercial");
  });
  it("weekends and Easter move on; a working day stays", () => {
    expect(workingDayFrom("2027-01-02")).toBe("2027-01-05"); // Saturday, Sunday, Scotland's substitute 2 January
    expect(workingDayFrom("2027-03-26")).toBe("2027-03-30"); // Good Friday, weekend, Easter Monday
    expect(workingDayFrom("2027-06-15")).toBe("2027-06-15");
  });
  it("counts bank holidays in every UK nation, by rule, so the dates never run out (Astra round 3)", () => {
    // gov.uk/bank-holidays: Scotland's 2 January (substitute Mon 4 Jan 2027), St Andrew's Day, NI's St Patrick's
    // Day and Battle of the Boyne (substitute Mon 13 July 2026), and both August Mondays.
    expect([...ukBankHolidays(2027)].sort()).toEqual(["2027-01-01", "2027-01-04", "2027-03-17", "2027-03-26", "2027-03-29",
      "2027-05-03", "2027-05-31", "2027-07-12", "2027-08-02", "2027-08-30", "2027-11-30", "2027-12-27", "2027-12-28"]);
    expect([...ukBankHolidays(2026)]).toEqual(expect.arrayContaining(["2026-01-02", "2026-07-13", "2026-08-03", "2026-11-30", "2026-12-28"]));
    expect([...ukBankHolidays(2028)]).toEqual(expect.arrayContaining(["2028-01-03", "2028-01-04"])); // 1 Jan a Saturday
    expect(ukBankHolidays(2026).has("2026-06-15")).toBe(true); // Scotland's one-off (Astra round 4)
    for (let year = 2026; year < 2060; year++) expect(ukBankHolidays(year).size).toBeGreaterThanOrEqual(13);
  });
  it("an 18 December 2026 payment runs past New Year and Scotland's 4 January, to the end of Tuesday 5 January", () => {
    expect(commercialRefundEnds(at("2026-12-18T10:00:00Z")).toISOString()).toBe("2027-01-06T00:00:00.000Z");
  });
  it("the 12-month extension also moves off a weekend: 4 December 2026 with no details sent runs to Monday 20 December 2027", () => {
    expect(cancelEnds({ paidAt: at("2026-12-04T10:00:00Z"), cancelInfoAt: null }).toISOString()).toBe("2027-12-21T00:00:00.000Z");
  });
});

describe("the law's end and our promise, from one function for the account and every email (Astra, PR 78 round 5)", () => {
  const end = (d: Date | null) => d?.toISOString();
  it("a first purchase confirmed late: 14 days after the day received (CCR reg 31(2))", () => {
    const d = cancelDeadlines({ paidAt: at("2026-12-11T10:00:00Z"), cancelInfoAt: at("2026-12-30T10:00:00Z") });
    expect(end(d.statutory)).toBe("2027-01-14T00:00:00.000Z"); // end of 13 January
    expect(end(d.promised)).toBe("2027-01-14T00:00:00.000Z");
  });
  it("a renewal corrected late: the correction day is day 1 in law (7 February); our promise runs a day longer (8 February)", () => {
    const d = cancelDeadlines({ paidAt: at("2028-01-05T10:00:00Z"), cancelInfoAt: at("2028-01-25T10:00:00Z"), renewal: true });
    expect(end(d.statutory)).toBe("2028-02-08T00:00:00.000Z");
    expect(end(d.promised)).toBe("2028-02-09T00:00:00.000Z");
  });
  it("a renewal correction after the 12 months beginning with the period's first day adds nothing (Astra round 6): 10 January 2029 still ends the law's period on 18 January 2029 (reg 6(3)(b))", () => {
    for (const info of ["2029-01-10T10:00:00Z", "2029-01-23T10:00:00Z"]) {
      const period = { paidAt: at("2028-01-05T10:00:00Z"), cancelInfoAt: at(info), renewal: true };
      const d = cancelDeadlines(period);
      expect(end(d.statutory)).toBe("2029-01-19T00:00:00.000Z"); // end of 18 January 2029: the 12 months beginning 19 January 2028
      expect(end(d.promised)).toBe("2029-01-20T00:00:00.000Z"); // our promise: end of Friday 19 January 2029
      expect(end(cancelEnds(period))).toBe(end(d.promised));
    }
  });
  it("received on the last day of the 12 months beginning with the day after the renewal (5 January 2029): 14 days beginning that day", () => {
    const d = cancelDeadlines({ paidAt: at("2028-01-05T10:00:00Z"), cancelInfoAt: at("2029-01-05T10:00:00Z"), renewal: true });
    expect(end(d.statutory)).toBe("2029-01-19T00:00:00.000Z"); // end of 18 January 2029
    expect(end(d.promised)).toBe("2029-01-20T00:00:00.000Z"); // end of 19 January 2029
  });
  it("a December first purchase keeps CCR counting at the window's edge: received 11 December 2027 for an 11 December 2026 purchase runs 14 days after it", () => {
    const d = cancelDeadlines({ paidAt: at("2026-12-11T10:00:00Z"), cancelInfoAt: at("2027-12-11T10:00:00Z") });
    expect(end(d.statutory)).toBe("2027-12-26T00:00:00.000Z"); // end of 25 December 2027
    const after = cancelDeadlines({ paidAt: at("2026-12-11T10:00:00Z"), cancelInfoAt: at("2027-12-12T10:00:00Z") });
    expect(end(after.statutory)).toBe("2027-12-26T00:00:00.000Z"); // outside: 12 months after the ordinary end (25 December 2027)
  });
  it("a first purchase from 1 January 2027 follows reg 5: received late, the 14 days begin with the day received; never received, the 12 months begin with the ordinary end", () => {
    const late = cancelDeadlines({ paidAt: at("2027-01-05T10:00:00Z"), cancelInfoAt: at("2027-01-25T10:00:00Z") });
    expect(end(late.statutory)).toBe("2027-02-08T00:00:00.000Z"); // end of 7 February 2027
    expect(end(late.promised)).toBe("2027-02-09T00:00:00.000Z"); // end of Monday 8 February
    const never = cancelDeadlines({ paidAt: at("2027-01-05T10:00:00Z"), cancelInfoAt: null });
    expect(end(never.statutory)).toBe("2028-01-19T00:00:00.000Z"); // end of 18 January 2028
    expect(end(never.promised)).toBe("2028-01-20T00:00:00.000Z"); // end of 19 January 2028
  });
  it("an on-time renewal names the law's end and our longer promise separately (8 January 2028: 22 and 24 January)", () => {
    const d = cancelDeadlines({ paidAt: at("2028-01-08T10:00:00Z"), cancelInfoAt: at("2028-01-08T10:01:00Z"), renewal: true });
    expect(end(d.statutory)).toBe("2028-01-23T00:00:00.000Z"); // end of Saturday 22 January
    expect(end(d.promised)).toBe("2028-01-25T00:00:00.000Z"); // end of Monday 24 January
  });
  it("never sent: 12 months after the ordinary end; on time: the ordinary end; the promise is never earlier than the law", () => {
    const never = cancelDeadlines({ paidAt: at("2026-12-04T10:00:00Z"), cancelInfoAt: null });
    expect(end(never.statutory)).toBe("2027-12-19T00:00:00.000Z"); // end of Saturday 18 December 2027
    expect(end(never.promised)).toBe("2027-12-21T00:00:00.000Z"); // to the end of Monday 20 December
    const onTime = cancelDeadlines({ paidAt: at("2026-12-18T10:00:00Z"), cancelInfoAt: at("2026-12-18T10:01:00Z") });
    expect(end(onTime.statutory)).toBe("2027-01-02T00:00:00.000Z"); // end of 1 January
    expect(end(onTime.promised)).toBe("2027-01-06T00:00:00.000Z"); // end of Tuesday 5 January
  });
});

describe("the original contract, liability, capture, compliant dispatch and delivery", () => {
  const day = (s: string) => at(s + "T10:00:00Z");
  const first = { contractMade: day("2027-01-05"), paidAt: day("2027-01-11"), dispatchedAt: day("2027-01-05"),
    cancelInfoAt: day("2027-01-12") };
  it("keeps the ordinary statutory end despite delayed capture and delivery", () => {
    expect(cancelDeadlines(first)).toMatchObject({ statutory: endOfUkDay("2027-01-19"), promised: endOfUkDay("2027-01-26"), extended: false });
  });
  it("uses the binding order at midnight and CCR receipt when required information was missing", () => {
    const period = { contractMade: at("2026-12-31T23:59:59Z"), paidAt: day("2027-01-01"), dispatchedAt: day("2027-01-03"),
      cancelInfoAt: day("2027-01-05"), infoDutyMet: true };
    expect(cancelDeadlines(period).statutory).toEqual(endOfUkDay("2027-01-14"));
    expect(cancelDeadlines({ ...period, infoDutyMet: false }).statutory).toEqual(endOfUkDay("2027-01-19"));
  });
  it("recognises a December receipt even without a separate electronic send record", () => {
    const paidAt = day("2026-12-15");
    expect(cancelDeadlines({ contractMade: paidAt, paidAt, dispatchedAt: null, cancelInfoAt: paidAt })).toMatchObject({
      statutory: endOfUkDay("2026-12-29"), promised: endOfUkDay("2026-12-29"), extended: false });
  });
  it.each([day("2026-12-15"), undefined])("counts from December receipt with dispatchedAt=%s", (dispatchedAt) => {
    const paidAt = day("2026-12-15");
    const period = { contractMade: paidAt, paidAt, dispatchedAt, cancelInfoAt: day("2026-12-20"), infoDutyMet: null };
    expect(cancelDeadlines(period).statutory).toEqual(endOfUkDay("2027-01-03"));
  });
  it("uses same-day dispatch for a January contract despite later receipt", () => {
    const paidAt = day("2027-01-01");
    const period = { contractMade: paidAt, paidAt, dispatchedAt: paidAt, cancelInfoAt: day("2027-01-06"), infoDutyMet: null };
    expect(cancelDeadlines(period).statutory).toEqual(endOfUkDay("2027-01-15"));
  });
  it("does not count delivery as a compliant SCR correction or infer a breach from a late copy alone", () => {
    const late = { ...first, dispatchedAt: day("2027-01-25"), cancelInfoAt: day("2027-01-26") };
    expect(cancelDeadlines({ ...late, infoDutyMet: true }).statutory).toEqual(endOfUkDay("2027-01-19"));
    expect(cancelDeadlines({ ...late, infoDutyMet: false })).toMatchObject({
      statutory: endOfUkDay("2027-02-07"), promised: endOfUkDay("2027-02-09"), extended: true });
    expect(cancelDeadlines({ ...first, infoDutyMet: false }).statutory).toEqual(endOfUkDay("2028-01-18"));
    expect(cancelDeadlines({ ...late, dispatchedAt: null, infoDutyMet: false }).statutory).toEqual(endOfUkDay("2028-01-18"));
  });
  it("takes annual liability before collection, without creating a statutory renewal for December or ordinary monthly contracts", () => {
    const renewal = { ...first, renewal: true, plan: "family-year" as const, renewedAt: day("2028-01-05"),
      paidAt: day("2028-01-25"), dispatchedAt: day("2028-01-05"), cancelInfoAt: day("2028-01-06") };
    expect(cancelDeadlines(renewal)).toMatchObject({ statutory: endOfUkDay("2028-01-19"), promised: endOfUkDay("2028-02-08") });
    for (const period of [{ ...renewal, contractMade: day("2026-12-31") }, { ...renewal, plan: "family-month" as const }]) {
      expect(cancelDeadlines(period)).toMatchObject({ statutory: null, promised: endOfUkDay("2028-02-08") });
    }
  });
  it("keeps 29 February as the first counting day and lets the last correction day run through 28 February", () => {
    const period = { contractMade: day("2028-02-28"), paidAt: day("2028-02-28"),
      dispatchedAt: day("2029-02-28"), cancelInfoAt: day("2029-03-01") };
    expect(cancelDeadlines(period)).toMatchObject({ correctionLastDay: "2029-02-28", statutory: endOfUkDay("2029-03-13"),
      promised: endOfUkDay("2029-03-14") });
    const leap = { ...period, contractMade: day("2028-02-15"), paidAt: day("2028-02-15"), dispatchedAt: null };
    expect(cancelDeadlines(leap).statutory).toEqual(endOfUkDay("2029-02-28"));
  });
});
