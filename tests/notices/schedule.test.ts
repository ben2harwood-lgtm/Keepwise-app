import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { configureTestSales } from "../setup/legal-sales";
import EmailsPage from "../../app/library/emails/page";
import { renewalSummary } from "../../lib/billing/fulfilment";
import { firstRenewal, ukDate } from "../../lib/billing/subscription";
import { expectedPence } from "../../lib/pricing";
import { addDays } from "../../lib/billing/uk-days.mjs";
import { familyNote } from "../../lib/billing/checkout-copy";
import { keyInfo, RENEWAL_REMINDER_LINE } from "../../lib/checkout";
import { offer } from "../../lib/offer";
import { confirmationFor, DEFAULT_WINDOWS } from "../../lib/notices/job";
import { renewalReminder, ukDay } from "../../lib/notices/templates";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("../../lib/auth/session", () => ({ getAdultSession: async () =>
  ({ status: "authenticated", user: { id: "adult", email: "adult@example.test" } }) }));
vi.mock("../../lib/db", () => ({ getDb: () => null }));

const { earlyDays, lateDays } = DEFAULT_WINDOWS;
const timing = `between ${earlyDays} and ${lateDays + 1} days before`;
const last = `and again in the ${lateDays} days before it`;
const runbook = readFileSync("docs/launch/SUBSCRIPTIONS.md", "utf8");
const notices = readFileSync("docs/notices/NOTICES.md", "utf8");
vi.resetModules();
configureTestSales();
const { default: TermsPage } = await import("../../app/terms/page");
const terms = renderToStaticMarkup(await TermsPage()).split("5. How long it lasts and renewal.")[1].split("</section>")[0];

vi.unstubAllEnvs();

describe("one yearly renewal schedule", () => {
  it("matches the job on both checkout pages, the offer, terms section 5 and email choices", async () => {
    expect([earlyDays, lateDays]).toEqual([30, 7]);
    const emails = renderToStaticMarkup(await EmailsPage({}));
    for (const line of [familyNote("family-year"), RENEWAL_REMINDER_LINE, renewalSummary(), offer.priceLine, terms, emails]) {
      expect(line).toContain(timing);
      expect(line).toContain(last);
      expect(line).not.toMatch(/\b15[ -]days?\b|Stripe.{0,40}reminder/i);
    }
    expect(emails).toContain(`in the ${lateDays} days before a renewal`);
  });

  it("keeps the runbooks and legal draft aligned and excludes a third Stripe reminder", () => {
    for (const doc of [runbook, notices, readFileSync("docs/launch/KW-D2_TERMS_PRIVACY_REFUND_DRAFT.md", "utf8")]) {
      expect(doc).toContain(`${timing} each yearly renewal, ${last}`);
      expect(doc).toContain("Keep Stripe’s upcoming-renewal and trial-ending emails off");
      expect(doc).not.toMatch(/\b15[ -]days?\b/i);
    }
    expect(notices).toContain(`in the ${lateDays} days before a renewal, before the last renewal in each six months`);
  });

  it.each([
    ["2026-12-18", "18 December 2027"],
    ["2027-01-08", "8 January 2028"],
  ])("shows the actual first renewal for a %s payment in checkout, terms and both mail formats", (start, expected) => {
    const paid = new Date(`${start}T15:30:00Z`);
    const renews = firstRenewal(paid);
    const info = keyInfo(paid);
    expect(info).toContain(RENEWAL_REMINDER_LINE);
    expect(info.join(" ")).toContain(`First renewal: ${expected} if you pay before midnight`);
    expect(terms).toContain(expected);
    const mail = confirmationFor("https://keepwise.example", { plan: "family-year", amount_pence: 9900,
      contract_made: paid.toISOString(), dispatched_at: null, cancel_info_at: null, info_duty_met: null,
      paid_at: paid.toISOString(), renews_at: renews.toISOString(), start_wording: null, start_requested_at: null }, paid);
    for (const body of [mail.text, mail.html]) {
      expect(body).toContain(timing);
      expect(body).toContain(`renews automatically on ${expected} at £99`);
      expect(body).not.toMatch(/\b15[ -]days?\b|Stripe.{0,40}reminder/i);
    }
    for (const stage of ["early", "late"] as const) {
      const reminder = renewalReminder({ origin: "https://keepwise.example", plan: "family-year",
        contractMade: paid, renewsAt: renews, pence: expectedPence("family-year"), stage });
      for (const body of [reminder.text, reminder.html]) {
        expect(body).toContain(`renews on ${expected}. On that day we will take £99`);
        expect(body).toContain(`cancel from your account page before ${expected}`);
        expect(body).toContain("https://keepwise.example/account");
      }
    }
  });

  it.each(["2026-12-11", "2026-12-18", "2027-01-08"])("checks both runbook reminder dates for %s against the billing calendar", start => {
    const paid = new Date(`${start}T12:00:00Z`);
    const renewal = firstRenewal(paid);
    const before = (days: number) => ukDay(new Date(`${addDays(ukDate(renewal), -days)}T12:00:00Z`));
    expect(runbook).toContain(`| ${ukDay(paid)} | ${ukDay(renewal)} | ${before(earlyDays)} | ${before(lateDays)} |`);
  });
});
