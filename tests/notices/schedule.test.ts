import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { configureTestSales } from "../setup/legal-sales";
import EmailsPage from "../../app/library/emails/page";
import { renewalSummary } from "../../lib/billing/fulfilment";
import { firstRenewal, REMINDER_DAYS, ukDate } from "../../lib/billing/subscription";
import { expectedPence } from "../../lib/pricing";
import { addDays } from "../../lib/billing/uk-days.mjs";
import { familyNote } from "../../lib/billing/checkout-copy";
import { keyInfo, renewalReminderLine } from "../../lib/checkout";
import { confirmationFor } from "../../lib/notices/job";
import { monthlyReminders, priceLine, yearlyReminders } from "../../lib/notices/schedule";
import { renewalReminder, ukDay } from "../../lib/notices/templates";

const f = vi.hoisted(() => ({ approved: [] as string[] }));
vi.mock("../../lib/trust/claims", async original => ({ ...await original<typeof import("../../lib/trust/claims")>(),
  claimSignedOff: (id: string) => f.approved.includes(id) }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("../../lib/auth/session", () => ({ getAdultSession: async () =>
  ({ status: "authenticated", user: { id: "adult", email: "adult@example.test" } }) }));
vi.mock("../../lib/db", () => ({ getDb: () => null }));

const { early, final } = REMINDER_DAYS;
const timing = `between ${early.first} and ${early.last} days before`;
const last = `and again in the ${final.first} days before it`;
const runbook = readFileSync("docs/launch/SUBSCRIPTIONS.md", "utf8");
const notices = readFileSync("docs/notices/NOTICES.md", "utf8");
vi.resetModules();
configureTestSales();
const { default: TermsPage } = await import("../../app/terms/page");
const terms = renderToStaticMarkup(await TermsPage()).split("5. How long it lasts and renewal.")[1].split("</section>")[0];

vi.unstubAllEnvs();

describe("one yearly renewal schedule", () => {
  it("matches the job on both checkout pages, the offer, terms section 5 and email choices", async () => {
    expect(REMINDER_DAYS).toEqual({ early: { first: 30, last: 8 }, final: { first: 7, last: 3 } });
    const emails = renderToStaticMarkup(await EmailsPage({}));
    for (const line of [familyNote("family-year"), renewalReminderLine(), renewalSummary(), priceLine(), terms, emails]) {
      expect(line).toContain(timing);
      expect(line).toContain(last);
      expect(line).not.toMatch(/\b15[ -]days?\b|Stripe.{0,40}reminder/i);
    }
    expect(emails).toContain(`in the ${final.first} days before a renewal`);
  });

  it("changes to the exact days only once both new lines are approved, and nowhere before", () => {
    const old = [yearlyReminders(), monthlyReminders()];
    for (const one of ["CLM-400-215", "CLM-400-216"]) {
      f.approved = [one];
      expect([yearlyReminders(), monthlyReminders()]).toEqual(old);
    }
    f.approved = ["CLM-400-215", "CLM-400-216"];
    try {
      expect(yearlyReminders()).toBe("We email you between 30 and 8 days before each yearly renewal, and again between 7 and 3 days before it, with the date, the price and how to cancel.");
      expect(monthlyReminders()).toBe("We email you a reminder before the last renewal in each six months of your membership, which is usually every sixth one. It arrives between 7 and 3 days before that renewal, with the date, the price and how to cancel.");
      expect(renewalReminderLine()).toContain("again between 7 and 3 days before it");
      expect(keyInfo(new Date("2027-01-08T12:00:00Z"), "family-month").join(" ")).toContain("between 7 and 3 days before that renewal");
      expect(priceLine()).not.toContain("at least once every six months");
    } finally { f.approved = []; }
  });

  it("states when the legal right to cancel starts and ends, once approved, for contracts from 2027 only", () => {
    const line = "Your legal right to cancel starts on the day you enter into the contract";
    const info = (day: string) => keyInfo(new Date(`${day}T12:00:00Z`)).join(" ");
    expect(info("2027-01-08")).not.toContain(line);
    f.approved = ["CLM-400-217"];
    try {
      expect(info("2027-01-08")).toContain(line);
      expect(info("2026-12-31")).not.toContain(line);
    } finally { f.approved = []; }
  });

  it("keeps the runbooks and legal draft aligned and excludes a third Stripe reminder", () => {
    const draft = readFileSync("docs/launch/KW-D2_TERMS_PRIVACY_REFUND_DRAFT.md", "utf8");
    expect(draft).toContain(`${timing} each yearly renewal, and again `);
    for (const doc of [runbook, notices]) expect(doc).toContain(`${timing} each yearly renewal, and again between ${final.first} and ${final.last} days before it`);
    for (const doc of [runbook, notices, draft]) {
      expect(doc).toContain("Keep Stripe’s upcoming-renewal and trial-ending emails off");
      expect(doc).not.toMatch(/\b15[ -]days?\b/i);
    }
    expect(notices).toContain(`between ${final.first} and ${final.last} days before the last renewal in each six months`);
  });

  it.each([
    ["2026-12-18", "18 December 2027"],
    ["2027-01-08", "8 January 2028"],
  ])("shows the actual first renewal for a %s payment in checkout, terms and both mail formats", (start, expected) => {
    const paid = new Date(`${start}T15:30:00Z`);
    const renews = firstRenewal(paid);
    const info = keyInfo(paid);
    expect(info).toContain(renewalReminderLine());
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
        expect(body).toContain(`renews on ${expected} for £99.`);
        expect(body).toContain(`on your account page by the end of ${ukDay(new Date(renews.getTime() - 86_400_000))} (UK time)`);
        expect(body).toContain("https://keepwise.example/account");
      }
    }
  });

  it.each(["2026-12-11", "2026-12-18", "2027-01-08"])("checks both runbook reminder dates for %s against the billing calendar", start => {
    const paid = new Date(`${start}T12:00:00Z`);
    const renewal = firstRenewal(paid);
    const before = (days: number) => ukDay(new Date(`${addDays(ukDate(renewal), -days)}T12:00:00Z`));
    expect(runbook).toContain(`| ${ukDay(paid)} | ${ukDay(renewal)} | ${before(early.first)} | ${before(final.first)} |`);
  });
});
