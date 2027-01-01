import { describe, expect, it } from "vitest";
import { coolingOffNotice, paymentFailed, purchaseConfirmation } from "../lib/notices/templates";

const origin = "https://keepwise.uk";
const at = (day: string) => new Date(`${day}T10:00:00Z`);
const arrival = "If this email reaches you after";

describe.each([
  {
    cohort: "December", purchase: "2026-12-11", renewal: "2027-12-11", next: "2028-12-11",
    purchaseLaw: "25 December 2027", purchasePromise: "29 December 2027",
    renewalLaw: null, renewalPromise: "29 December 2028",
    delayed: "2026-12-20", delayedPromise: "5 January 2027",
    delayedRenewal: "2027-12-20", delayedRenewalPromise: "5 January 2028",
  },
  {
    cohort: "January", purchase: "2027-01-05", renewal: "2028-01-05", next: "2029-01-05",
    purchaseLaw: "18 January 2028", purchasePromise: "19 January 2028",
    renewalLaw: "18 January 2029", renewalPromise: "19 January 2029",
    delayed: "2027-01-25", delayedPromise: "8 February 2027",
    delayedRenewal: "2028-01-25", delayedRenewalPromise: "8 February 2028",
  },
])("$cohort cancellation dates", (c) => {
  const confirmation = (deliveredAt: Date) => purchaseConfirmation({
    origin, plan: "family-year", paidAt: at(c.purchase), pence: 9900, renewsAt: at(c.renewal),
    renewalPence: 9900, startRequest: null, deliveredAt,
  });
  const renewal = (deliveredAt: Date) => coolingOffNotice({
    origin, plan: "family-year", contractMade: at(c.purchase), renewedAt: at(c.renewal),
    paidAt: at(c.renewal), pence: 9900, periodEnd: at(c.next), deliveredAt,
  });

  it("never promises a restart on arrival after the final correction day", () => {
    for (const email of [confirmation(at(c.renewal)), renewal(at(c.next))]) {
      expect(email.text).not.toContain(arrival);
      expect(email.html).not.toContain(arrival);
    }
  });

  it("keeps the arrival sentence and recalculates the promise for a delayed delivery", () => {
    const purchase = confirmation(at(c.delayed));
    const notice = renewal(at(c.delayedRenewal));
    for (const [email, cutoff] of [[purchase, c.renewal], [notice, c.next]] as const) {
      const lastDay = at(cutoff).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "Europe/London" });
      for (const body of [email.text, email.html]) {
        expect(body).toContain(`but no later than ${lastDay}, our promise gives you 14 days after it arrives`);
      }
    }
    expect(purchase.text).toContain(`until the end of ${c.delayedPromise} (UK time)`);
    expect(notice.text).toMatch(new RegExp(`until (at least )?the end of ${c.delayedRenewalPromise}`));
  });

  it("gives both fixed purchase dates from the first instant after the cutoff", () => {
    const email = confirmation(new Date(`${c.renewal}T24:00:00Z`));
    for (const body of [email.text, email.html]) {
      expect(body).not.toContain(arrival);
      expect(body).not.toContain("14 days to cancel run from");
      expect(body).toContain(`Your legal cancellation period has been extended. It now ends at the end of ${c.purchaseLaw} (UK time).`);
      expect(body).toContain(`until the end of ${c.purchasePromise} (UK time)`);
    }
  });

  it("keeps the promised date when delivery falls after the legal deadline", () => {
    const email = confirmation(at(c.cohort === "December" ? "2027-12-26" : "2028-01-19"));
    expect(email.text).not.toContain(arrival);
    expect(email.text).toContain(`Your legal cancellation period has been extended. It ended at the end of ${c.purchaseLaw} (UK time).`);
    expect(email.text).toContain(`until the end of ${c.purchasePromise} (UK time)`);
  });

  it("gives the fixed renewal promise and only names a legal deadline when it applies", () => {
    const email = renewal(new Date(`${c.next}T24:00:00Z`));
    for (const body of [email.text, email.html]) {
      expect(body).not.toContain(arrival);
      expect(body).not.toMatch(/counting today|because it reaches you later/i);
      expect(body).toMatch(new RegExp(`until (at least )?the end of ${c.renewalPromise}`));
      if (c.renewalLaw) expect(body).toContain(`Your legal cancellation period has been extended. It now ends at the end of ${c.renewalLaw} (UK time).`);
      else expect(body).not.toMatch(/Under the law|law requires|cooling-off period/);
    }
  });
});

it("confirms the extension with the legal dispatch date and the later payment or delivery promise", () => {
  const email = purchaseConfirmation({ origin, plan: "family-year", contractMade: at("2027-01-05"), paidAt: at("2027-01-11"),
    dispatchedAt: at("2027-01-25"), deliveredAt: at("2027-01-26"), infoDutyMet: false,
    renewsAt: at("2028-01-11"), pence: 9900, renewalPence: 9900, startRequest: null });
  for (const body of [email.text, email.html]) {
    expect(body).toContain("Your initial legal cancellation period began on 5 January 2027. Your legal cancellation period has been extended. It now ends at the end of 7 February 2027 (UK time).");
    expect(body).toContain("until the end of 9 February 2027");
    expect(body).toContain("Ordered on: 5 January 2027");
  }
});

it("says what happens to a payment cancelled in time once every day has passed (CLM-400-221)", () => {
  const facts = { origin, plan: "family-year" as const, contractMade: at("2027-01-05"), paidAt: at("2027-01-05"), dispatchedAt: at("2027-01-25"),
    deliveredAt: at("2027-01-25"), renewsAt: at("2028-01-05"), pence: 9900, renewalPence: 9900, startRequest: null };
  expect(purchaseConfirmation({ ...facts, asOf: at("2027-06-01") }).text).toContain("Your legal cancellation period has been extended. It ended at the end of 7 February 2027 (UK time). If you cancelled in time, we refund the whole payment without deducting anything for the days you have used. If you think you should have your money back");
  expect(purchaseConfirmation({ ...facts, dispatchedAt: facts.paidAt, deliveredAt: facts.paidAt, asOf: at("2027-06-01") }).text).not.toContain("If you cancelled in time");
});

it("states both deadlines when collection follows liability and the notice was on time", () => {
  const email = coolingOffNotice({ origin, plan: "family-year", contractMade: at("2027-01-05"), renewedAt: at("2028-01-05"),
    paidAt: at("2028-01-25"), dispatchedAt: at("2028-01-05"), deliveredAt: at("2028-01-06"), pence: 9900, periodEnd: at("2029-01-05") });
  expect(email.text).toContain("19 January 2028");
  expect(email.text).toContain("8 February 2028");
  expect(email.text).not.toContain("has been extended");
});

it("retains the December cohort and dates the order even if the first charge was in January", () => {
  const email = purchaseConfirmation({ origin, plan: "family-year", contractMade: at("2026-12-31"), paidAt: at("2027-01-01"),
    dispatchedAt: at("2027-01-01"), deliveredAt: at("2027-01-01"), infoDutyMet: true,
    renewsAt: at("2028-01-01"), pence: 9900, renewalPence: 9900,
    startRequest: { wording: "2026-12-11.2", at: at("2026-12-31") } });
  expect(email.text).toContain("Ordered on: 31 December 2026");
  expect(email.text).toContain("Your initial legal cancellation period began on 31 December 2026 and ends at the end of 14 January 2027 (UK time).");
  expect(email.text).toContain("until the end of 15 January 2027");
  expect(email.text).toContain("request and acknowledgement");
  expect(email.text).not.toMatch(/has been extended|after each yearly renewal \(to the end/);
});

it("says the law extended the period when a person has found the information duty wasn't met, and never once they found it was", () => {
  const facts = { origin, plan: "family-year" as const, contractMade: at("2027-01-05"), renewedAt: at("2028-01-05"),
    paidAt: at("2028-01-05"), dispatchedAt: at("2028-01-05"), deliveredAt: at("2028-01-05"), pence: 9900, periodEnd: at("2029-01-05") };
  // A notice that went on the right day but left something out, corrected on 25 January (then again the same day it renewed).
  expect(coolingOffNotice({ ...facts, infoDutyMet: false, correctedAt: at("2028-01-25") }).text)
    .toContain("Your legal cancellation period has been extended. It now ends at the end of 7 February 2028 (UK time).");
  // Found not met with no correction on record: the law's longest period, never one counted from the defective email.
  expect(coolingOffNotice({ ...facts, infoDutyMet: false, correctedAt: null }).text)
    .toContain("Your legal cancellation period has been extended. It now ends at the end of 18 January 2029 (UK time).");
  // Found to have been met: no extension, however late the copy.
  expect(coolingOffNotice({ ...facts, infoDutyMet: true, deliveredAt: at("2028-01-10") }).text)
    .toContain("began on 5 January 2028 and ends at the end of 19 January 2028 (UK time).");
});

it("tells someone with a declined payment to end their membership only while it is still unpaid", () => {
  const { text } = paymentFailed({ origin, plan: "family-year", renewedAt: at("2028-01-05"), pence: 9900 });
  expect(text).toContain("If your account still shows this payment as failed and you do not want to keep your membership, choose \"End now\" there instead.");
  expect(text.match(/End now/g)).toHaveLength(1);
  expect(text.indexOf("End now")).toBeLessThan(text.indexOf("has now been paid, do not pay again"));
});

it("the last eligible dispatch remains true on next-day delivery", () => {
  const facts = { origin, plan: "family-year" as const, contractMade: at("2027-01-05"), renewedAt: at("2028-01-05"),
    paidAt: at("2028-01-05"), dispatchedAt: at("2029-01-05"), pence: 9900, periodEnd: at("2029-01-05") };
  for (const deliveredAt of [at("2029-01-05"), at("2029-01-06")]) {
    const email = coolingOffNotice({ ...facts, deliveredAt });
    for (const body of [email.text, email.html]) {
      expect(body).toContain("Your legal cancellation period has been extended. It now ends at the end of 18 January 2029 (UK time).");
      expect(body).toContain("19 January 2029");
      expect(body).not.toMatch(/counting today|If this email reaches you/);
    }
  }
});
