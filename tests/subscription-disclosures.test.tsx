import { afterEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { configureTestSales } from "./setup/legal-sales";

vi.mock("../lib/auth/session", () => ({ getAdultSession: async () => ({ status: "authenticated", user: { id: "adult" } }) }));
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.resetModules(); });

const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
const inbox = "hello@keepwise.uk";

for (const date of ["2026-12-18", "2027-01-08"]) {
  it.each([
    ["family-year", 9900, "£99 for one year (about £8.25 a month)"],
    ["family-month", 1100, "£11 for one month"],
    ["plus-year", 19900, "£199 for one year (about £16.58 a month)"],
  ] as const)(date + " %s shows the same contract before checkout and in the durable copy", async (plan, pence, minimum) => {
    configureTestSales();
    vi.stubEnv("STRIPE_PRICE_MONTH", "price_month");
    vi.stubEnv("STRIPE_PRICE_PLUS_YEAR", "price_plus");
    vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", inbox);
    vi.stubEnv("NEXT_PUBLIC_SERVICE_ADDRESS", "3 Example Road");
    vi.stubEnv("NEXT_PUBLIC_BUSINESS_PHONE", "01632 960000");
    const paidAt = new Date(date + "T10:00:00Z");
    vi.useFakeTimers({ toFake: ["Date"] }).setSystemTime(paidAt);
    const { default: Checkout } = await import("../app/checkout/[tier]/page");
    const { default: Terms } = await import("../app/terms/page");
    const { purchaseConfirmation } = await import("../lib/notices/templates");
    const { firstRenewal } = await import("../lib/billing/subscription");
    const { startNowWording } = await import("../lib/checkout");
    const checkout = renderToStaticMarkup(await Checkout({ params: Promise.resolve({ tier: "system" }), searchParams: Promise.resolve({ plan }) }));
    const terms = renderToStaticMarkup(await Terms());
    const monthly = plan === "family-month";
    const january = date.startsWith("2027");
    const facts = { plan, pence, paidAt, contractMade: paidAt, deliveredAt: paidAt, dispatchedAt: paidAt, origin: "https://keepwise.uk",
      renewalPence: pence, renewsAt: firstRenewal(paidAt, monthly ? "month" : "year"),
      startRequest: { wording: startNowWording(paidAt).version, at: paidAt } };
    const mail = purchaseConfirmation(facts);
    const record = purchaseConfirmation({ ...facts, refunded: true });
    expect(checkout).toMatch(/Card payments only.*data-key-info.*<form/);
    const key = checkout.split("data-key-info")[1].split("</section>")[0];
    expect(key).toContain("Minimum commitment");
    expect(key).toContain('href="/terms#cancellation"');
    expect(terms).toContain('id="cancellation"');
    expect(terms).toContain("We charge the same amount to your card on each renewal date");
    const renewal = monthly ? (january ? "8 February 2027" : "18 January 2027") : (january ? "8 January 2028" : "18 December 2027");
    expect(key).toContain(`First renewal: ${renewal}`);
    expect(key).toContain(`renews automatically every ${monthly ? "month" : "year"}`);
    for (const copy of [mail.text, mail.html, record.text, record.html]) {
      expect(copy).toContain(`automatically on ${renewal} at £${pence / 100}`);
    }
    expect(key).not.toMatch(/household|sign-in|browser|registered office/i);
    expect(checkout).toContain("Each adult keeps their own sign-in private");
    for (const copy of [checkout, terms, mail.text, mail.html, record.text, record.html].map(text)) {
      for (const phrase of ["Card payments only", "online only", "18 or over", "up-to-date web browser", "internet connection",
        "email", "Fixture Seller Ltd", "registered in Scotland under company number TEST0001", "2 Example Lane", "1 Example Street",
        "Service address: 3 Example Road", "Telephone: 01632 960000", inbox]) expect(copy).toContain(phrase);
    }
    for (const copy of [key, terms, mail.text, mail.html, record.text, record.html].map(text)) {
      for (const phrase of [minimum, "No notice period", "before the renewal date", "Cancel renewal", "payment frequency", "new amount and date",
        "14th day after the day you enter the contract", january ? "whole membership" : "library and downloads"]) expect(copy).toContain(phrase);
    }
    for (const copy of [terms, mail.text, mail.html, record.text, record.html].map(text)) {
      for (const phrase of ["next working day", "within 14 days of hearing from you", "reasonable care and skill", "satisfactory quality", "repair or replacement", "price reduction", "Model cancellation form"]) expect(copy).toContain(phrase);
    }
    for (const copy of [key, mail.text, mail.html, record.text, record.html]) {
      expect(copy.includes("after each yearly renewal")).toBe(january && !monthly);
      expect(copy.includes("does not apply to that digital content")).toBe(!january);
    }
  });
}

it("requires the agreed inbox and explicit registration jurisdiction for live sales, even with other seller details", async () => {
  configureTestSales();
  vi.stubEnv("BILLING_MODE", "live");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture");
  expect((await import("../lib/legal")).canSell()).toBe(false);
  vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", inbox);
  vi.stubEnv("NEXT_PUBLIC_REGISTERED_IN", "");
  vi.resetModules();
  expect((await import("../lib/legal")).canSell()).toBe(false);
  vi.stubEnv("NEXT_PUBLIC_REGISTERED_IN", "Scotland");
  vi.resetModules();
  expect((await import("../lib/legal")).canSell()).toBe(true);
  expect((await import("../lib/checkout")).liveCheckoutAllowed("live")).toBe(false);
  vi.stubEnv("SUPPORT_EMAIL", "other@fixture.example");
  expect((await import("../lib/legal")).canSell()).toBe(false);
});
