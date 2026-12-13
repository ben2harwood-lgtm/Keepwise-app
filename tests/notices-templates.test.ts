import { describe, expect, it } from "vitest";
import { coolingOffNotice, purchaseConfirmation } from "../lib/notices/templates";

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

  it("keeps the arrival sentence through the last UK day of each correction window", () => {
    for (const email of [confirmation(at(c.renewal)), renewal(at(c.next))]) {
      expect(email.text).toContain(arrival);
      expect(email.html).toContain(arrival);
    }
  });

  it("keeps the arrival sentence and recalculates the promise for a delayed delivery", () => {
    const purchase = confirmation(at(c.delayed));
    const notice = renewal(at(c.delayedRenewal));
    for (const body of [purchase.text, purchase.html, notice.text, notice.html]) {
      expect(body).toContain("your time to cancel runs from the day it arrives");
    }
    expect(purchase.text).toContain(`until the end of ${c.delayedPromise} (UK time)`);
    expect(notice.text).toContain(`until the end of ${c.delayedRenewalPromise}`);
  });

  it("gives both fixed purchase dates from the first instant after the cutoff", () => {
    const email = confirmation(new Date(`${c.renewal}T24:00:00Z`));
    for (const body of [email.text, email.html]) {
      expect(body).not.toContain(arrival);
      expect(body).not.toContain("14 days to cancel run from");
      expect(body).toContain(`under the law is ${c.purchaseLaw}`);
      expect(body).toContain(`until the end of ${c.purchasePromise} (UK time)`);
    }
  });

  it("keeps the promised date when delivery falls after the legal deadline", () => {
    const email = confirmation(at(c.cohort === "December" ? "2027-12-26" : "2028-01-19"));
    expect(email.text).not.toContain(arrival);
    expect(email.text).toContain(`under the law was ${c.purchaseLaw}`);
    expect(email.text).toContain(`until the end of ${c.purchasePromise} (UK time)`);
  });

  it("gives the fixed renewal promise and only names a legal deadline when it applies", () => {
    const email = renewal(new Date(`${c.next}T24:00:00Z`));
    for (const body of [email.text, email.html]) {
      expect(body).not.toContain(arrival);
      expect(body).not.toMatch(/counting today|because it reaches you later/i);
      expect(body).toContain(`until the end of ${c.renewalPromise}`);
      if (c.renewalLaw) expect(body).toContain(`Under the law it now ends at the end of ${c.renewalLaw}`);
      else expect(body).not.toMatch(/Under the law|law requires|cooling-off period/);
    }
  });
});
