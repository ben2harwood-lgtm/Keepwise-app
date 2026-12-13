import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { claims } from "../../content/claims/register.json";
import { MONTHLY_REMINDERS, YEARLY_REMINDERS } from "../../lib/notices/schedule";
import { configureTestSales } from "../setup/legal-sales";
import EmailsPage from "../../app/library/emails/page";
import { renewalSummary } from "../../lib/billing/fulfilment";
import { foundingFirstRenewal, ukDate } from "../../lib/billing/subscription";
import { addDays } from "../../lib/billing/uk-days.mjs";
import { checkoutConfig, foundingKeyInfo, RENEWAL_REMINDER_LINE } from "../../lib/checkout";
import { offer } from "../../lib/offer";
import { confirmationFor, DEFAULT_WINDOWS } from "../../lib/notices/job";
import { ukDay } from "../../lib/notices/templates";

vi.mock("../../lib/auth/session", () => ({ getAdultSession: async () =>
  ({ status: "authenticated", user: { id: "adult", email: "adult@example.test" } }) }));
vi.mock("../../lib/db", () => ({ getDb: () => null }));

const { earlyDays, lateDays, retryDays } = DEFAULT_WINDOWS;
const timing = `about ${earlyDays} days and again about ${lateDays} days before`;
const runbook = readFileSync("docs/launch/SUBSCRIPTIONS.md", "utf8");
const notices = readFileSync("docs/notices/NOTICES.md", "utf8");
vi.resetModules();
configureTestSales();
const { default: TermsPage } = await import("../../app/terms/page");
const terms = renderToStaticMarkup(await TermsPage()).split("5. How long it lasts and renewal.")[1].split("</section>")[0];

vi.unstubAllEnvs();

describe("one yearly renewal schedule", () => {
  it("matches the job on both checkout pages, the offer, terms section 5 and email choices", async () => {
    expect([earlyDays, lateDays, retryDays]).toEqual([30, 7, 4]);
    const emails = renderToStaticMarkup(await EmailsPage({}));
    for (const line of [checkoutConfig("system").note, RENEWAL_REMINDER_LINE, renewalSummary(), offer.priceLine, terms, emails]) {
      expect(line).toContain(timing);
    }
    for (const line of [RENEWAL_REMINDER_LINE, terms, emails]) {
      expect(line).toContain("30 to 26 days before");
      expect(line).toContain("7 to 3 days before");
    }
    expect(emails).toContain("7 to 3 days before the last renewal in each six-month period");
  });

  it("uses the registered window promises in the rendered membership wording", () => {
    expect(claims.find(c => c.id === "CLM-140")?.wording).toBe(YEARLY_REMINDERS);
    expect(claims.find(c => c.id === "CLM-141")?.wording).toBe(MONTHLY_REMINDERS);
  });

  it("keeps the runbooks and legal draft aligned and excludes a third Stripe reminder", () => {
    for (const doc of [runbook, notices, readFileSync("docs/launch/KW-D2_TERMS_PRIVACY_REFUND_DRAFT.md", "utf8")]) {
      expect(doc).toContain(`${timing} each yearly renewal`);
      expect(doc).toContain("Keep Stripe’s upcoming-renewal and trial-ending emails off");
      expect(doc).not.toMatch(/\b15[ -]days?\b/i);
    }
    expect(notices).toContain("7 to 3 days before the last renewal in each six-month period");
    expect(notices).not.toContain("175 days");
  });

  it.each([
    ["2026-12-18", "18 December 2027"],
    ["2027-01-08", "8 January 2028"],
  ])("shows the actual first renewal for a %s payment in checkout, terms and both mail formats", (start, expected) => {
    const paid = new Date(`${start}T15:30:00Z`);
    const renews = foundingFirstRenewal(paid);
    const info = foundingKeyInfo(paid);
    expect(info).toContain(RENEWAL_REMINDER_LINE);
    expect(info.join(" ")).toContain(`First renewal: ${expected} if you pay before midnight`);
    expect(terms).toContain(expected);
    const mail = confirmationFor("https://keepwise.example", { plan: "founding", amount_pence: 7900,
      paid_at: paid.toISOString(), renews_at: renews.toISOString(), start_wording: null, start_requested_at: null }, paid);
    for (const body of [mail.text, mail.html]) {
      expect(body).toContain(timing);
      expect(body).toContain("30 to 26 days before");
      expect(body).toContain("7 to 3 days before");
      expect(body).toContain(`renews automatically on ${expected} at £99`);
    }
  });

  it.each(["2026-12-11", "2026-12-18", "2027-01-08"])("checks both runbook reminder dates for %s against the billing calendar", start => {
    const paid = new Date(`${start}T12:00:00Z`);
    const renewal = foundingFirstRenewal(paid);
    const before = (days: number) => ukDay(new Date(`${addDays(ukDate(renewal), -days)}T12:00:00Z`));
    expect(runbook).toContain(`| ${ukDay(paid)} | ${ukDay(renewal)} | ${before(earlyDays)} | ${before(lateDays)} |`);
  });
});
