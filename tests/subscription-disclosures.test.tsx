import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { companyDisclosure } from "./helpers/company";
import { configureTestSales } from "./setup/legal-sales";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("../lib/auth/session", () => ({
  getAdultSession: async () => ({ status: "authenticated", user: { id: "adult" } }),
}));
vi.mock("../lib/db", async () => { const { emptyDb } = await import("./helpers/empty-db"); return { getDb: () => emptyDb() }; });

beforeEach(() => {
  configureTestSales();
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("SUPPORT_EMAIL", "");
  vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", "hello@keepwise.uk");
  vi.stubEnv("STRIPE_PRICE_MONTH", "price_month");
  vi.stubEnv("STRIPE_PRICE_PLUS_YEAR", "price_plus");
  vi.useFakeTimers({ toFake: ["Date"] });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.resetModules(); });

const seller = companyDisclosure.replace("support@fixture.example", "hello@keepwise.uk");
const common = [
  "No minimum notice is needed. Cancel before the renewal date to avoid the next payment.",
  "Price changes apply only at renewal.",
  "We email you the new price in time to cancel.",
  "We accept card payments only, in pounds sterling.",
  "Online only, for one household. The buyer must be a parent or carer aged 18 or over.",
  "You need an up-to-date web browser and an internet connection to use the library.",
  "You need access to your email for sign-in codes.",
];

describe.each(["2026-12-18", "2027-01-08"])("G1 contract made on %s", day => {
  it.each([
    ["family-year", 9900, "year", "365 days"],
    ["family-month", 1100, "month", "one calendar month"],
    ["plus-year", 19900, "year", "365 days"],
  ] as const)("agrees across %s checkout, terms and durable copies", async (plan, pence, interval, duration) => {
    vi.stubEnv("PLUS_ON_SALE", "1");
    const paidAt = new Date(day + "T12:00:00Z");
    vi.setSystemTime(paidAt);
    const { default: Checkout } = await import("../app/checkout/[tier]/page");
    const { default: Terms } = await import("../app/terms/page");
    const { startNowWording } = await import("../lib/checkout");
    const { firstRenewal } = await import("../lib/billing/subscription");
    const { purchaseConfirmation } = await import("../lib/notices/templates");
    const checkout = renderToStaticMarkup(await Checkout({
      params: Promise.resolve({ tier: "system" }), searchParams: Promise.resolve({ plan }),
    }));
    const terms = renderToStaticMarkup(await Terms());
    const tick = startNowWording(paidAt, plan);
    const facts = { plan, pence, renewalPence: pence, origin: "https://keepwise.uk", paidAt,
      contractMade: paidAt, deliveredAt: paidAt, renewsAt: firstRenewal(paidAt, interval),
      startRequest: { at: paidAt, wording: tick.version } };
    const mail = purchaseConfirmation(facts);
    const record = purchaseConfirmation({ ...facts, refunded: true });
    const key = checkout.match(/<section[^>]*data-key-info[^>]*>.*?<\/section>/s)?.[0] ?? "";
    expect(key).toContain('class="card"');
    expect(checkout.indexOf(key)).toBeLessThan(checkout.indexOf('name="start_now"'));
    expect(key).not.toContain("web browser");
    expect(key).toContain("Minimum commitment");
    expect(key).toContain(duration);
    expect(key).toContain(`you pay £${pence / 100} for your first ${interval}`);
    expect(key).toContain(`renews automatically every ${interval}`);
    expect(key).toContain("No minimum notice");
    expect(key).toContain("Price changes apply only at renewal");
    for (const anchor of ["cancelling", "consumer-rights"]) {
      expect(key).toContain(`href="/terms#${anchor}"`);
      expect(terms).toContain(`id="${anchor}"`);
      for (const confirmation of [mail, record]) {
        expect(confirmation.text).toContain(`https://keepwise.uk/terms#${anchor}`);
        expect(confirmation.html).toContain(`href="https://keepwise.uk/terms#${anchor}"`);
      }
    }
    for (const copy of [checkout, terms, mail.text, mail.html, record.text, record.html]) {
      // The terms give the same company facts in their own sentence (lib/legal.ts companyIntro).
      for (const line of [...(copy === terms ? ["Fixture Seller Ltd", "company number TEST0001", "2 Example Lane, Test City", "1 Example Street, Test Town", "hello@keepwise.uk", "Fixture VAT wording"] : [seller]), ...common, "Minimum commitment", duration, `£${pence / 100}`]) {
        expect(copy.includes(line), line).toBe(true);
      }
    }
    const january = day.startsWith("2027");
    expect(terms).toContain(`£${pence / 100} a ${interval}`);
    expect(terms).toContain("If you buy before 1 January 2027");
    expect(terms).toContain("If you bought your membership on or after 1 January 2027");
    expect(key.includes("Your legal right after each renewal")).toBe(january && interval === "year");
    for (const copy of [checkout, mail.text, mail.html, record.text, record.html]) {
      expect(copy).toContain(tick.label);
      expect(copy.includes("does not apply to that digital content")).toBe(!january);
      const right = copy === checkout ? "within 14 days after each yearly renewal" : "the law also gives you a right to cancel each yearly renewal";
      expect(copy.includes(right)).toBe(january && interval === "year");
    }
  });
});
