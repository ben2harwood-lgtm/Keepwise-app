import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import * as legalChecks from "../lib/legal";
import { stubSender } from "./helpers/sender-env";
import { renderToStaticMarkup } from "react-dom/server";
import { companyDisclosure, stubCompany } from "./helpers/company";
import { hasLibraryAccess, type AccessUser } from "../lib/access";
import type { AccountPurchase } from "../lib/billing/account";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("../lib/auth/session", () => ({ getAdultSession: vi.fn() }));
const database = vi.hoisted(() => ({ now: {} as unknown }));
vi.mock("../lib/db", () => ({ getDb: () => database.now }));
vi.mock("../lib/billing/founding", async original => ({
  ...await original<typeof import("../lib/billing/founding")>(), foundingEnds: vi.fn(),
}));
vi.mock("../lib/billing/account", async (original) => ({
  ...(await original<typeof import("../lib/billing/account")>()), accountPurchases: vi.fn(),
}));
vi.mock("../components/RefreshWhileConfirming", () => ({ RefreshWhileConfirming: () => null })); // Needs a browser; see library-confirming.test.tsx.
vi.mock("../lib/notices/waiting", () => ({ confirmationWaitingFor: vi.fn(), latestPurchaseCopyFor: vi.fn() }));
vi.mock("../lib/billing/local", () => ({ localBillingUrl: vi.fn(), localBillingRequest: vi.fn() }));
vi.mock("../lib/billing/membership-account", async (original) => ({
  ...(await original<typeof import("../lib/billing/membership-account")>()), memberSubscription: vi.fn(async () => null),
  pastMemberships: vi.fn(async () => []),
}));

import { confirmationWaitingFor } from "../lib/notices/waiting";
import { getAdultSession } from "../lib/auth/session";
import { accountPurchases } from "../lib/billing/account";
import { foundingEnds } from "../lib/billing/founding";
import { localBillingRequest, localBillingUrl } from "../lib/billing/local";
import { memberSubscription, pastMemberships, type MemberSubscription } from "../lib/billing/membership-account";
import { membershipState, subscriptionThatCounts } from "../lib/billing/membership-state";
import { lockedStanding } from "../lib/billing/standing";
import { planNotice } from "../components/StandingNote";
import { gbpPence, offer } from "../lib/pricing";
import PlanPage from "../app/plan/page";
import PricingPage from "../app/pricing/page";
import LibraryHubPage from "../app/library/page";
import { confirmationFor } from "../lib/notices/job";
import { claimSignedOff } from "../lib/trust/claims";
import { CLEARING_WARNING } from "../lib/deletion-copies";
import { MONTHLY_REMINDER, YEARLY_REMINDER } from "./helpers/switch-state";
const realSignedOff = claimSignedOff;
import * as trust from "../lib/trust/claims";
import AccountPage from "../app/account/page";
import ReceiptPage from "../app/account/receipt/page";

const now = Date.parse("2027-06-01T12:00:00Z");
const member: AccessUser = { id: "adult", email: "adult@example.test", hasPaidPurchase: true, isCurrent: true, isAdmin: false };
const purchase: AccountPurchase = {
  id: "intent", tier: "system", amount_pence: 9900, currency: "GBP", paid_at: "2027-05-01T12:00:00Z",
  period_end: "2028-05-01T12:00:00Z", refunded: false, session_id: null,
};

function signIn(user: AccessUser) {
  vi.mocked(getAdultSession).mockResolvedValue({ status: "authenticated", user, expiresAt: now / 1000 + 600 });
}

/** Stripe test keys, a sender and seller details, on an address that is not the live one. */
function openTestPayments() {
  stubSender(); vi.spyOn(legalChecks, "canSell").mockReturnValue(true);
  for (const [key, value] of Object.entries({ APP_URL: "https://keepwise.test", BILLING_MODE: "test", STRIPE_SECRET_KEY: "sk_test_fixture",
    STRIPE_PRICE_SYSTEM: "price_year", STRIPE_WEBHOOK_SECRET: `whsec_${"f".repeat(40)}` })) vi.stubEnv(key, value);
}
beforeEach(() => {
  vi.useFakeTimers({ now, toFake: ["Date"] });
  vi.stubEnv("LAUNCH_ALL", "0");
  vi.stubEnv("KEEPWISE_RELEASE", "");
  signIn(member);
  vi.mocked(memberSubscription).mockResolvedValue(null);
  vi.mocked(pastMemberships).mockResolvedValue([]);
  vi.mocked(accountPurchases).mockResolvedValue([purchase]);
  vi.mocked(localBillingUrl).mockReturnValue(null);
  vi.mocked(localBillingRequest).mockResolvedValue("none");
});
beforeEach(() => { vi.mocked(foundingEnds).mockResolvedValue(null); });
afterEach(() => { database.now = {}; vi.resetAllMocks(); vi.useRealTimers(); vi.unstubAllEnvs(); });

/** No earlier renewal is open, and a one-off renewal has its own price. */
function renewalsOnSale() {
  vi.stubEnv("STRIPE_PRICE_MEMBERSHIP", "price_once");
  database.now = { from: () => ({ select: () => ({ eq: () => ({ eq: async () => ({ data: [], error: null }) }) }) }) };
}

async function account() {
  return renderToStaticMarkup(await AccountPage({}));
}

async function memberPages() {
  const home = await LibraryHubPage({});
  const memberHome = home.type as () => Promise<JSX.Element>;
  return [renderToStaticMarkup(await PlanPage()), renderToStaticMarkup(await memberHome())];
}

async function lockedPages(adult: AccessUser) {
  // The plan only mounts its server-provided notice after reading this browser's saved answers.
  return [renderToStaticMarkup(await planNotice(adult)), (await memberPages())[1]];
}

async function receiptForPurchase() {
  return renderToStaticMarkup(await ReceiptPage({ searchParams: Promise.resolve({ purchase: purchase.id }) }));
}

it.each([
  ["2027-06-11T12:00:00Z", "Your library access runs until 11 June 2027."],
  ["2027-05-31T12:00:00Z", "Your library access ended on 31 May 2027."],
  [null, "Your library access has no set end date."],
  [new Date(0).toISOString(), "We could not confirm the end date for your library access."],
])("shows the verified membership access status for %s", async (accessEndsAt, message) => {
  signIn({ ...member, accessEndsAt });
  const html = await account();
  expect(html).toContain(message);
  expect(html).not.toMatch(/does not renew/i);
  expect(html).not.toContain('action="/api/billing/checkout"');
});

it("does not describe a live self-service refund window or access period on a refunded account", async () => {
  signIn({ ...member, hasPaidPurchase: false, accessEndsAt: null });
  vi.mocked(accountPurchases).mockResolvedValueOnce([{ ...purchase, refunded: true }]);
  const refunded = await account();
  expect(refunded).toContain("Refund confirmed. This purchase no longer grants membership access.");
  expect(refunded).not.toContain("Your library access");
  const hosted = await account();
  expect(hosted).not.toContain("self-service refund window has ended");
  vi.mocked(localBillingUrl).mockReturnValue("http://127.0.0.1:54321");
  expect(await account()).toContain("self-service refund window has ended");
});

it("hides the unconfirmed amount but keeps the payment status available", async () => {
  vi.mocked(accountPurchases).mockResolvedValue([{ ...purchase, paid_at: null }]);
  const html = await account();
  expect(html).toContain('<p data-kw-buy="true">£99 GBP</p>');
  expect(html).toContain("Payment has not been confirmed.");
});

it("keeps every gift record outside the store buy markers", async () => {
  vi.mocked(accountPurchases).mockResolvedValue([{ ...purchase, tier: "gift" },
    { ...purchase, id: "pending", tier: "gift", paid_at: null }]);
  const gifts = (await account()).match(/<article[^>]*><h2>Gift membership<\/h2>.*?<\/article>/g)!;
  expect(gifts).toHaveLength(2);
  expect(gifts[0].split("View and print receipt")[0]).not.toContain("data-kw-buy");
  expect(gifts[0]).toContain('href="/account/receipt?purchase=intent"');
  // The record of an unfinished gift stays; only the way to buy or manage one is marked.
  expect(gifts[1]).not.toMatch(/^<article[^>]*data-kw-buy/);
  expect(gifts[1]).not.toContain("View and print receipt");
});

it("keeps a prepaid gift separate from the buyer’s membership and renewal dates", async () => {
  vi.mocked(accountPurchases).mockResolvedValue([{ ...purchase, tier: "gift" }]);
  const html = await account();
  expect(html).toContain("Gift membership");
  expect(html).not.toContain("Stored paid-through date");
  const receipt = renderToStaticMarkup(await ReceiptPage({ searchParams: Promise.resolve({ purchase: purchase.id }) }));
  expect(receipt).toContain("Gift membership");
  expect(receipt).toContain("365 days from redemption. No automatic renewal.");
  expect(receipt).not.toContain("Paid until:");
  expect(receipt).not.toContain("data-membership-state");
});

it("prints the company's registration, separate trading address, email and VAT line on the receipt", async () => {
  stubCompany();
  const Receipt = (await import("../app/account/receipt/page")).default;
  const receipt = renderToStaticMarkup(await Receipt({ searchParams: Promise.resolve({ purchase: purchase.id }) }));
  expect(receipt).toContain(`Seller: ${companyDisclosure}`);
});

it("labels a renewal receipt with its original purchase type and amount", async () => {
  vi.mocked(accountPurchases).mockResolvedValue([{ ...purchase, tier: "stay-current", amount_pence: 4900 }]);
  const receipt = renderToStaticMarkup(await ReceiptPage({ searchParams: Promise.resolve({ purchase: purchase.id }) }));
  expect(receipt).toContain("Membership renewal · £49");
  expect(receipt).not.toContain("Household membership ·");
});

it("an auto-renewing receipt shows the verified first period's end, not the checkout's one-calendar-year estimate (Astra, PR 78)", async () => {
  // Paid 1 March 2027: 365 days on is 29 February 2028, a day before the checkout's estimate of 1 March 2028.
  vi.mocked(accountPurchases).mockResolvedValue([{ ...purchase, paid_at: "2027-03-01T10:00:00Z", period_end: "2028-03-01T10:00:00Z" }]);
  vi.mocked(memberSubscription).mockResolvedValueOnce({ id: "s", intentId: purchase.id, providerSubscription: "sub_x", plan: "family-year",
    status: "active", cancelAtPeriodEnd: false, accessStarts: "2027-03-01T10:00:00Z", currentPeriodEnd: "2028-02-29T10:00:00Z", endedAt: null,
    payments: [{ invoice: "in_1", paymentId: "pi_1", amountPence: 9900, renewal: false, paidAt: "2027-03-01T10:00:00Z",
      periodEnd: "2028-02-29T10:00:00Z", refunded: false, cancelInfoAt: "2027-03-01T10:01:00Z" }] });
  const receipt = renderToStaticMarkup(await ReceiptPage({ searchParams: Promise.resolve({ purchase: purchase.id }) }));
  expect(receipt).toContain("Paid until: 29 February 2028, when it renews unless you cancel before then");
  expect(receipt).not.toContain("1 March 2028");
});

describe("KW-S2 auto-renewing membership on the account page", () => {
  const sub = (over: Partial<MemberSubscription> = {}): MemberSubscription => ({
    id: "s", intentId: "intent", providerSubscription: "sub_x", plan: "family-year", status: "active", cancelAtPeriodEnd: false,
    accessStarts: "2027-01-18T00:00:00Z", currentPeriodEnd: "2028-01-18T00:00:00Z", endedAt: null,
    payments: [{ invoice: "in_1", paymentId: "pi_1", amountPence: 9900, renewal: false, paidAt: "2027-05-25T12:00:00Z",
      periodEnd: "2028-01-18T00:00:00Z", refunded: false, cancelInfoAt: "2027-05-25T12:01:00Z" }], ...over });
  it("marks only the existing renewal sentence as a commitment", async () => {
    vi.mocked(memberSubscription).mockResolvedValue(sub());
    const html = await account();
    expect(html).toMatch(/<p data-kw-commitment="true">It renews on 18 January 2028 at £99 a year unless you cancel\./);
    expect(html.match(/data-kw-commitment/g)).toHaveLength(1);
    expect(await receiptForPurchase()).toContain('<p data-kw-commitment="true">Your next payment is £99.');
    expect(html).toContain(">Cancel renewal</button>");
  });
  const expiresNow = new Date(now).toISOString();
  it("says at the top of the page when signing out everywhere failed, with the button beside it", async () => {
    const html = renderToStaticMarkup(await AccountPage({ searchParams: Promise.resolve({ result: "still-signed-in" }) }));
    const told = html.indexOf("We could not sign you out everywhere");
    expect(told).toBeGreaterThan(html.indexOf("Signed in as")); expect(told).toBeLessThan(html.indexOf("Open your membership"));
    expect(html.match(/We could not sign you out everywhere/g)).toHaveLength(1);
    const again = html.indexOf('action="/auth/sign-out-everywhere"');
    expect(again).toBeGreaterThan(told); expect(again).toBeLessThan(html.indexOf("Open your membership"));
    expect(renderToStaticMarkup(await AccountPage({}))).not.toContain("We could not sign you out everywhere");
  });
  it("warns beside every sign-out button that this browser is cleared, once the words are signed off", async () => {
    const line = "Signing out here normally clears the plans and progress linked to your account in this browser. Answers saved before signing in may still be here. If clearing fails, use this browser’s site-data settings. To keep your plans, first download a copy under “Saved plans and progress on this browser”. For your first-phone plan, choose “Download my answers” on its page. That file makes the plan again, but not your ticks. On a shared device, a download may not be safe either.";
    const signed = vi.spyOn(trust, "claimSignedOff").mockReturnValue(false);
    expect(renderToStaticMarkup(await AccountPage({}))).not.toContain(line);
    signed.mockReturnValue(true);
    const html = renderToStaticMarkup(await AccountPage({}));
    signed.mockRestore();
    // The site-data line is followed by CLM-400-122's warning once that is approved (read when the module loads), and by nothing before.
    const warning = realSignedOff("CLM-400-122") ? " Clearing a site’s data removes everything KeepWise has saved in that browser profile, including anything saved by someone else who uses it. Save a copy of anything you or they still need first." : "";
    expect(CLEARING_WARNING).toBe(warning);
    for (const action of ["/auth/sign-out", "/auth/sign-out-everywhere"]) expect(html).toContain(`<p>${line}${warning}</p><form action="${action}" method="post">`);
    const again = vi.spyOn(trust, "claimSignedOff").mockReturnValue(true);
    const failed = renderToStaticMarkup(await AccountPage({ searchParams: Promise.resolve({ result: "still-signed-in" }) }));
    again.mockRestore();
    expect(failed.split(`<p>${line}${warning}</p><form action="/auth/sign-out-everywhere" method="post">`)).toHaveLength(3);
  });
  it("identifies the signed-in adult and explains what sign-out leaves on a shared browser", async () => {
    const html = await account();
    expect(html).toContain(`Signed in as ${member.email}.`);
    // Never an unconditional promise that signing out clears everything (Astra R10 J01-4).
    expect(html).not.toContain("Signing out clears them from this browser");
    expect(html.includes("anyone using this browser can see your saved plans and progress.")).toBe(claimSignedOff("CLM-400-090"));
  });
  it("withholds a renewal quote when invoices disagree, without hiding the original receipt", async () => {
    const first = sub().payments[0];
    vi.mocked(memberSubscription).mockResolvedValue(sub({ payments: [
      { ...first, invoice: "in_other", renewal: true, amountPence: 7900 }, first,
    ] }));
    expect(await account()).not.toContain("at £99 a year");
    const receipt = await receiptForPurchase();
    expect(receipt).toContain("KeepWise Family · £99 GBP");
    expect(receipt).not.toContain("Your next payment");
  });
  describe("Family Plus upgrades", () => {
    const first = { ...sub().payments[0], plan: "family-year" as const, paidAt: "2026-01-18", periodEnd: "2027-01-18" };
    const family = { ...first, invoice: "in_family", paymentId: "pi_family", renewal: true,
      paidAt: first.periodEnd, periodEnd: "2028-01-18" };
    const upgrade = { ...family, invoice: "in_upgrade", paymentId: "pi_upgrade", plan: "plus-year" as const,
      amountPence: 13607, paidAt: "2027-05-31", periodEnd: "2028-05-31" };
    const renewal = { ...upgrade, invoice: "in_plus", paymentId: "pi_plus", amountPence: 19900,
      paidAt: upgrade.periodEnd, periodEnd: "2029-05-31" };
    const plus = sub({ plan: "plus-year", checkoutPlan: first.plan, upgradeInvoice: upgrade.invoice,
      accessStarts: first.paidAt, currentPeriodEnd: upgrade.periodEnd, payments: [upgrade, family, first] });

    it("quotes the full annual price after credit and after the next Plus renewal", async () => {
      vi.mocked(memberSubscription).mockResolvedValue(plus);
      expect(await account()).toContain("It renews on 31 May 2028 at £199 a year unless you cancel.");
      expect(await receiptForPurchase()).toContain("KeepWise Family · £99 GBP");
      vi.setSystemTime(new Date("2028-06-01"));
      vi.mocked(memberSubscription).mockResolvedValue({ ...plus, currentPeriodEnd: renewal.periodEnd,
        payments: [renewal, ...plus.payments] });
      expect(await account()).toContain("It renews on 31 May 2029 at £199 a year unless you cancel.");
    });

    it("says a cancellation inside the legal period refunds the later payments too", async () => {
      vi.setSystemTime(new Date("2027-06-02T12:00:00Z"));
      const legal = { ...first, contractMade: "2027-05-28", paidAt: "2027-05-28", cancelInfoAt: "2027-05-28", periodEnd: "2028-05-28" };
      const both = { ...plus, accessStarts: legal.paidAt, payments: [upgrade, legal] };
      vi.mocked(memberSubscription).mockResolvedValue(both);
      const html = await account();
      expect(html).not.toContain("It does not refund your Family Plus payment");
      expect(html).not.toContain("This refunds your Family payment only");
      expect(html).toContain(claimSignedOff("CLM-400-101") ? "We also refund every payment for it made since this one." : "A refund ends your membership straight away.");
      vi.mocked(memberSubscription).mockResolvedValue({ ...both, status: "canceled", endedAt: "2027-06-01T12:00:00Z" });
      const spy = vi.spyOn(trust, "claimSignedOff"); onTestFinished(() => spy.mockRestore());
      for (const approved of [false, true]) {
        spy.mockReturnValue(approved);
        const ended = await account();
        expect(ended).toContain("Refund this payment");
        expect(ended).not.toMatch(/This refunds your Family payment only|membership straight away/);
        expect(ended.includes("We also refund every payment for it made since this one.")).toBe(approved);
      }
    });

    it("explains the Family refund while Plus is live, and drops the Plus words once the upgrade is refunded", async () => {
      vi.setSystemTime(new Date("2027-06-02T12:00:00Z"));
      // Agreed before 2027, so a renewal carries our own refund promise and no legal cancellation right.
      const recent = { ...family, contractMade: "2026-01-18", paidAt: "2027-05-28", periodEnd: "2028-05-28" };
      vi.mocked(memberSubscription).mockResolvedValue({ ...plus, payments: [upgrade, recent, first] });
      expect(await account()).toContain("including Family Plus. It does not refund your Family Plus payment");
      vi.mocked(memberSubscription).mockResolvedValue({ ...plus, plan: "family-year", status: "canceled", endedAt: recent.periodEnd,
        payments: [{ ...upgrade, refunded: true }, recent, first] });
      const after = await account();
      expect(after).toContain("A refund ends your membership straight away.");
      expect(after).not.toContain("including Family Plus");
    });

    it.each([
      ["missing first invoice", [upgrade, family]],
      ["missing upgrade invoice", [renewal, family, first]],
      ["wrong upgrade plan", [{ ...upgrade, plan: family.plan }, family, first]],
      ["conflicting Family renewal", [upgrade, { ...family, amountPence: 7900 }, first]],
      ["conflicting Plus renewal", [{ ...renewal, amountPence: upgrade.amountPence }, ...plus.payments]],
    ] as const)("keeps cancellation but omits the quote for a %s", async (_, payments) => {
      vi.mocked(memberSubscription).mockResolvedValue({ ...plus, payments: [...payments] });
      const html = await account();
      expect(html).toMatch(/It renews on 31 May 202[89] unless you cancel\./);
      expect(html).toContain(">Cancel renewal</button>");
    });
  });
  it("keeps the agreed amount on the account and receipt when the catalogue changes", async () => {
    const first = { ...sub().payments[0], amountPence: 7900 };
    vi.mocked(accountPurchases).mockResolvedValue([{ ...purchase, amount_pence: first.amountPence }]);
    vi.mocked(memberSubscription).mockResolvedValue(sub({ payments: [first] }));
    expect(await account()).toContain("It renews on 18 January 2028 at £79 a year unless you cancel.");
    expect(await receiptForPurchase()).toContain("Your next payment is £79.");
  });
  it("keeps cancellation available without quoting a price when the first invoice is missing", async () => {
    vi.mocked(memberSubscription).mockResolvedValue(sub({ payments: [{ ...sub().payments[0], renewal: true }] }));
    const html = await account();
    expect(html).toContain(">Cancel renewal</button>");
    expect(html).not.toContain("at £99 a year");
  });
  const expired = sub({ currentPeriodEnd: expiresNow, payments: [{ ...sub().payments[0], periodEnd: expiresNow }] });
  it.each([
    ["2027-06-06T12:00:00.000Z", "Your gift covers library access until 6 June 2027."],
    ["2027-06-03T12:00:00.000Z", "Your free Founding Families year runs until 3 June 2027."],
  ])("shows the selected access end %s on the account, plan and dashboard", async (accessEndsAt, message) => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0m");
    // Not set: a running free year keeps its own words after invitations stop.
    vi.stubEnv("FOUNDING_FAMILIES", "");
    vi.mocked(foundingEnds).mockResolvedValue("2027-06-03T13:00:00+01:00");
    vi.mocked(accountPurchases).mockResolvedValue([]);
    signIn({ ...member, hasPaidPurchase: false, viaGift: true, accessStartsAt: "2027-04-30T00:00:00Z", accessEndsAt });
    const html = await account();
    expect(html).toContain(message);
    for (const page of [html, ...await memberPages()]) {
      expect(page).toContain(message);
      if (accessEndsAt.startsWith("2027-06-03")) expect(page).not.toContain("Your gift covers");
      expect(page).not.toContain('href="/checkout/');
    }
  });

  it("r0m keeps a one-off member's end date without a renewal checkout", async () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0m");
    signIn({ ...member, accessEndsAt: "2027-06-06T12:00:00Z" });
    for (const page of await memberPages()) {
      expect(page).toContain("Your library access runs until 6 June 2027.");
      expect(page).not.toContain('href="/checkout/');
    }
  });

  it("offers a first purchase instead of renewal near the end of gift-only cover", async () => {
    signIn({ ...member, hasPaidPurchase: false, viaGift: true, accessStartsAt: "2027-04-30T00:00:00Z", accessEndsAt: "2027-06-06T12:00:00Z" });
    vi.mocked(accountPurchases).mockResolvedValue([]);
    database.now = { from: () => ({ select: () => ({ eq: () => ({ eq: async () => ({ data: [], error: null }) }) }) }) };
    for (const html of [await account(), ...await memberPages()]) {
      expect(html).toContain("Your gift covers library access until 6 June 2027.");
      expect(html).toContain('href="/checkout/system"');
      expect(html).not.toContain("/checkout/stay-current");
    }
  });

  it("keeps Stripe's renewal date when a subscriber redeems a longer gift", async () => {
    vi.mocked(memberSubscription).mockResolvedValue(sub());
    const recipient = { ...member, viaGift: true, accessStartsAt: expiresNow, accessEndsAt: "2028-05-31T12:00:00Z" };
    signIn(recipient);
    const html = await account();
    expect(html).toContain("It renews on 18 January 2028 at £99 a year unless you cancel.");
    expect(html).not.toContain("It renews on 31 May 2028");
    expect(html).toContain("Your gift covers library access until 31 May 2028.");
    vi.setSystemTime(new Date("2028-02-01T12:00:00Z"));
    expect(hasLibraryAccess(recipient)).toBe(true);
  });

  it("keeps the verified checkout waiting from binding through invoice projection until access opens", async () => {
    const adult = { ...member, hasPaidPurchase: false, isCurrent: false };
    signIn(adult);
    const bound = sub({ status: "incomplete", payments: [] });
    vi.mocked(accountPurchases).mockResolvedValue([{ ...purchase, paid_at: null, session_id: "cs_test_first" }]);
    vi.mocked(memberSubscription).mockResolvedValue(bound);
    expect(membershipState(adult, bound)).toMatchObject({ kind: "waiting", control: null });
    // An older access window cannot expire a new binding before its first invoice arrives.
    expect(membershipState({ ...member, accessEndsAt: expiresNow }, bound)).toMatchObject({ kind: "waiting", control: null });
    const html = await account();
    expect(html).toContain("Payment received.");
    expect(html).not.toMatch(/unpaid|No payment is confirmed|account\/receipt|checkout\//);
    await expect(receiptForPurchase()).rejects.toThrow(/404/);
    for (const page of [renderToStaticMarkup(await PricingPage()), (await memberPages())[1]]) {
      expect(page).not.toMatch(/data-buy-box|href="\/checkout\//);
      expect(page).toContain('href="/account"');
    }
    expect(hasLibraryAccess(adult)).toBe(false);

    vi.mocked(accountPurchases).mockResolvedValue([purchase]);
    vi.mocked(memberSubscription).mockResolvedValue(sub({ status: "incomplete" }));
    expect(await receiptForPurchase()).toContain('data-membership-state="waiting"');
    signIn({ ...member, accessStartsAt: bound.accessStarts, accessEndsAt: bound.currentPeriodEnd });
    expect(await account()).toContain(">Cancel renewal</button>");
  });

  it("keeps confirmed access and renewal controls while the subscription status lags", () => {
    const bound = sub({ status: "incomplete" });
    const adult = { ...member, accessStartsAt: bound.accessStarts, accessEndsAt: bound.currentPeriodEnd };
    expect(membershipState(adult, bound)).toMatchObject({ kind: "active", control: { value: "cancel" } });
    expect(membershipState(adult, { ...bound, cancelAtPeriodEnd: true }))
      .toMatchObject({ kind: "cancelling", control: { value: "resume" } });
  });

  it("uses the June renewal even before the subscription update, keeping the first receipt historical", async () => {
    vi.setSystemTime(new Date("2027-06-02T13:00:00Z"));
    const oldEnd = "2027-06-02T12:00:00Z";
    const end = "2028-06-02T12:00:00Z";
    const first = { ...sub().payments[0], paidAt: "2026-06-02T12:00:00Z", periodEnd: oldEnd };
    const renewal = { ...first, renewal: true, invoice: "in_2", paidAt: oldEnd, periodEnd: end, amountPence: 9900 };
    const annual = sub({ accessStarts: first.paidAt, currentPeriodEnd: oldEnd, payments: [renewal, first] });
    const adult = { ...member, accessStartsAt: first.paidAt, accessEndsAt: end };
    signIn(adult);
    vi.mocked(memberSubscription).mockResolvedValue(annual);
    expect(hasLibraryAccess(adult)).toBe(true);
    for (const html of [await account(), await receiptForPurchase(), ...await memberPages()]) {
      expect(html).toContain("It renews on 2 June 2028");
      expect(html).not.toMatch(/has ended|ended on 2 June 2027|when it renews/);
    }
    expect(await receiptForPurchase()).toContain("Paid until: 2 June 2027");
    // Only a paid invoice advances the renewal date. An access window cannot do it alone.
    expect(membershipState(adult, { ...annual, payments: [first] })).toMatchObject({ kind: "expired" });
    expect(membershipState({ ...adult, accessEndsAt: oldEnd }, annual)).toMatchObject({ kind: "active", date: end });
    expect(membershipState({ ...adult, accessEndsAt: oldEnd }, { ...annual, payments: [first], currentPeriodEnd: end }))
      .toMatchObject({ kind: "expired", control: { value: "cancel" } });
  });

  it.each([false, true])("keeps access expired when the schedule advances before payment (cancelled %s)", async cancelAtPeriodEnd => {
    vi.setSystemTime(new Date("2027-06-02T13:00:00Z"));
    const oldEnd = "2027-06-02T12:00:00Z";
    const first = { ...sub().payments[0], paidAt: "2026-06-02T12:00:00Z", periodEnd: oldEnd };
    const adult = { ...member, accessStartsAt: first.paidAt, accessEndsAt: oldEnd, isCurrent: false };
    openTestPayments();
    signIn(adult);
    vi.mocked(memberSubscription).mockResolvedValue(sub({ accessStarts: first.paidAt, cancelAtPeriodEnd,
      currentPeriodEnd: "2028-06-02T12:00:00Z", payments: [first] }));
    expect(hasLibraryAccess(adult)).toBe(false);
    for (const page of [await account(), await receiptForPurchase(), ...await lockedPages(adult)]) {
      expect(page).toContain('data-membership-state="expired"');
      expect(page).toContain("Your last paid period ended on 2 June 2027. We’re waiting for confirmation of your renewal payment.");
      expect(page).not.toMatch(/Your membership has ended|stays open until/);
      expect(page).toContain(cancelAtPeriodEnd ? "You have stopped future renewals." : "stops future renewals at the end");
      expect(page).toContain("already due or in progress");
      expect(page).not.toMatch(/Nothing more is charged|nothing more to pay|It renews on|when it renews|2 June 2028/);
    }
    expect(await account()).toContain(cancelAtPeriodEnd ? ">Keep my membership</button>" : ">Cancel renewal</button>");
  });

  it("says a renewal being taken is open, then paused after three days, and never claims more than the member has", () => {
    const end = "2027-06-02T12:00:00Z";
    const live = sub({ accessStarts: "2026-06-02T12:00:00Z", currentPeriodEnd: "2028-06-02T12:00:00Z",
      payments: [{ ...sub().payments[0], paidAt: "2026-06-02T12:00:00Z", periodEnd: end }] });
    const adult = { ...member, accessEndsAt: "2027-06-05T12:00:00Z" };
    const at = (time: string, who = adult, own = live) => membershipState(who, own, { now: Date.parse(time), own: true });
    const stopped = { ...live, cancelAtPeriodEnd: true };
    for (const own of [live, stopped]) {
      expect(at("2027-06-05T11:59:59Z", adult, own).message).toContain("Your membership stays open until 5 June 2027 while we wait.");
      const late = at("2027-06-05T12:00:00Z", adult, own);
      expect(late.message).toContain("so this membership is paused. It opens again when the payment goes through.");
      expect(late).toMatchObject({ kind: "expired", control: { value: own === live ? "cancel" : "resume" } });
    }
    // Stopped before the renewal: no new period began, so the membership has simply ended.
    expect(at("2027-06-02T13:00:00Z", { ...adult, accessEndsAt: end }, { ...stopped, currentPeriodEnd: end }).message)
      .toContain("Your membership has ended. Access ended on 2 June 2027.");
    // Never confirmed, so it was never open: the confirmation is what the member needs.
    expect(at("2027-06-02T13:00:00Z", { ...adult, hasPaidPurchase: false, accessEndsAt: undefined } as never)).toMatchObject({ kind: "waiting" });
  });

  it.each(["2027-06-02", "2028-06-02"])("keeps past_due visible after a paid renewal until the status read clears it, schedule ending %s", async schedule => {
    vi.setSystemTime(new Date("2027-06-02T13:00:00Z"));
    const first = { ...sub().payments[0], paidAt: "2026-06-02T12:00:00Z", periodEnd: "2027-06-02T12:00:00Z" };
    const renewal = { ...first, renewal: true, invoice: "in_2", paidAt: first.periodEnd, periodEnd: "2028-06-02T12:00:00Z" };
    const adult = { ...member, accessStartsAt: first.paidAt, accessEndsAt: renewal.periodEnd };
    signIn(adult);
    const annual = sub({ status: "past_due", accessStarts: first.paidAt, currentPeriodEnd: schedule + "T12:00:00Z",
      payments: [renewal, first] });
    vi.mocked(memberSubscription).mockResolvedValue(annual);
    expect(hasLibraryAccess(adult)).toBe(true);
    // Our invoice list cannot tell a stale past_due from a fresh one, so the failure stays shown with End now.
    for (const page of [await account(), await receiptForPurchase()]) {
      expect(page).not.toContain("It renews on 2 June 2028");
    }
    expect(membershipState(adult, annual)).toMatchObject({ kind: "past_due" });
    expect(membershipState(adult, { ...annual, cancelAtPeriodEnd: true })).toMatchObject({ kind: "past_due" });
    expect(membershipState(adult, { ...annual, payments: [first] })).toMatchObject({ kind: "past_due" });
  });

  it("recovers only the buyer's confirmation despite expired household cover, even on a billing read failure", async () => {
    const adult = { ...member, viaHousehold: true, accessStartsAt: "2027-04-30T00:00:00Z", hasPaidPurchase: false, isCurrent: false, accessEndsAt: "2027-05-01" };
    signIn(adult);
    vi.mocked(memberSubscription).mockResolvedValue(sub());
    expect(hasLibraryAccess(adult)).toBe(false);
    expect(await lockedStanding(adult)).toBe("waiting");
    expect(renderToStaticMarkup(await planNotice(adult))).toContain("Payment received.");
    vi.mocked(confirmationWaitingFor).mockResolvedValue({
      invoice: "in_own", rendered: { text: "My confirmation", html: "", subject: "Confirmation" },
    });
    for (const unavailable of [false, true]) {
      if (unavailable) vi.mocked(memberSubscription).mockRejectedValue(new Error("offline"));
      const locked = (await memberPages())[1];
      expect(confirmationWaitingFor).toHaveBeenCalledWith(adult.id);
      expect(locked).toContain("Save my confirmation");
      expect(locked).toContain('value="in_own"');
      expect(locked).not.toMatch(/Cancel renewal|Keep my membership|1 May 2027|data-buy-box|data-member-home/);
    }
  });

  it.each([false, true])("explains what can still be collected after expiry (cancellation scheduled %s)", async cancelAtPeriodEnd => {
    openTestPayments();
    signIn({ ...member, accessEndsAt: expiresNow, isCurrent: false });
    vi.mocked(memberSubscription).mockResolvedValue({ ...expired, cancelAtPeriodEnd });
    for (const html of [await account(), await receiptForPurchase()]) {
      expect(html).toContain("future renewals");
      expect(html).toContain("already due or in progress");
      expect(html).not.toMatch(/stop any further payment|Nothing more is charged/);
      if (cancelAtPeriodEnd) expect(html).not.toMatch(/cancel renewal/i);
    }
    expect(await account()).toContain(cancelAtPeriodEnd ? ">Keep my membership</button>" : ">Cancel renewal</button>");
  });

  it("says how long a membership paid through Apple runs, and offers none of our own billing buttons", () => {
    const adult = { ...member, viaApple: true };
    const at = (time: string) => membershipState({ ...adult, accessEndsAt: "2027-06-30T23:30:00Z" }, null, { now: Date.parse(time) });
    const open = at("2027-06-01T00:00:00Z");
    expect(open).toMatchObject({ kind: "active", source: "apple", control: null });
    expect(open.message).toContain("1 July 2027");
    expect(open.message).not.toMatch(/renew/i); // Only Apple knows. The Apple card under it says how it stands.
    expect(at("2027-07-02T00:00:00Z")).toMatchObject({ kind: "ended", source: "apple", control: null });
    // A web membership that ended or was refunded before says nothing about this one. One still running does.
    const now = Date.parse("2027-06-01T00:00:00Z"); const paying = { ...adult, accessEndsAt: "2027-06-30T23:30:00Z" };
    const old = { ...sub(), status: "canceled", endedAt: "2026-10-19T12:00:00Z" };
    const refunded = { ...old, payments: old.payments.map(p => ({ ...p, refunded: true })) };
    for (const was of [old, refunded]) {
      expect(["ended", "refunded"]).toContain(membershipState(paying, was, { own: true, now }).kind);
      expect(subscriptionThatCounts(paying, was, { now })).toBeNull();
      expect(subscriptionThatCounts({ ...paying, viaApple: undefined }, was, { now })).toBe(was);
      expect(subscriptionThatCounts(paying, was, { now: Date.parse("2027-07-02T00:00:00Z") })).toBe(was);
    }
    expect(subscriptionThatCounts(paying, sub(), { now })).not.toBeNull();
    expect(membershipState(paying, null, { own: true, now, purchase: { ...purchase, refunded: true } })).toMatchObject({ kind: "active", source: "apple" });
  });

  it("shows London dates for manual and household access around midnight in summer", () => {
    const adult = { ...member, accessEndsAt: "2027-06-30T23:30:00Z" };
    for (const viaHousehold of [false, true]) {
      expect(membershipState({ ...adult, viaHousehold }, null).message).toContain("1 July 2027");
    }
  });

  it("keeps an earlier membership's payments and refund button beside the new one", async () => {
    vi.mocked(memberSubscription).mockResolvedValue(sub());
    const old = sub({ id: "old", intentId: "old-intent", status: "canceled", endedAt: new Date(now - 1000).toISOString() });
    old.payments = [{ ...old.payments[0], invoice: "in_old", paidAt: new Date(now - 5 * 86_400_000).toISOString() }];
    vi.mocked(pastMemberships).mockResolvedValueOnce([old]);
    vi.mocked(accountPurchases).mockResolvedValue([purchase, { ...purchase, id: "old-intent" }]);
    signIn(member); const html = await account();
    expect(html).toContain('value="in_old"'); expect(html).toContain("Your membership has ended");
    expect(html).toContain("purchase=old-intent"); expect(html).not.toContain("not enabled in this candidate");
    expect(html.match(/Cancel renewal<\/button>/g)).toHaveLength(1);
  });
  it("distinguishes a checkout without payment from a paid invoice awaiting confirmation", async () => {
    const adult = { ...member, hasPaidPurchase: false, isCurrent: false };
    // An unpaid checkout has an intent, but cannot yet have a verified subscription binding.
    const unpaid = { ...purchase, paid_at: null, session_id: "cs_test_unpaid" };
    expect(membershipState(adult, null)).toMatchObject({ kind: "unpaid", control: null });
    expect(membershipState(adult, null, { purchase: unpaid })).toMatchObject({ kind: "unpaid", control: null });
    signIn(adult);
    vi.mocked(accountPurchases).mockResolvedValue([]);
    expect(await account()).toContain('data-membership-state="unpaid"');
    await expect(receiptForPurchase()).rejects.toThrow(/404/);

    // A sent email alone (cancelInfoAt) does not prove delivery. The session has no access window yet.
    vi.mocked(accountPurchases).mockResolvedValue([purchase]);
    vi.mocked(memberSubscription).mockResolvedValue(sub());
    const waiting = membershipState(adult, sub());
    expect(waiting.kind).toBe("waiting");
    for (const html of [await account(), await receiptForPurchase(), renderToStaticMarkup(await planNotice(adult)),
      (await memberPages())[1]]) {
      expect(html).toContain(waiting.message);
      expect(html).not.toMatch(/It renews on|when it renews|data-buy-box|href="\/checkout\//);
    }
    expect(await account()).toContain(">Cancel renewal</button>");
    vi.mocked(confirmationWaitingFor).mockResolvedValueOnce({
      invoice: "in_1", rendered: { text: "Confirmation copy", html: "", subject: "Confirmation" },
    });
    const locked = (await memberPages())[1];
    expect(locked).toContain("Save my confirmation");
    expect(locked).not.toMatch(/data-buy-box|data-member-home/);
    signIn(member);
    expect(await account()).toContain('data-membership-state="active"');
  });

  it("offers another membership on the account page only when no new payment is under way", async () => {
    openTestPayments();
    vi.mocked(memberSubscription).mockResolvedValue(sub({ status: "canceled", endedAt: "2027-05-20T12:00:00Z" }));
    signIn({ ...member, isCurrent: false, accessEndsAt: "2027-05-20T12:00:00Z" });
    const next = "12345678-1234-4234-8234-123456789abc";
    const invoice = { object: "invoice", id: "in_next", livemode: false, status: "open",
      parent: { type: "subscription_details", subscription_details: { subscription: "sub_next" } },
      payments: { object: "list", has_more: false, data: [{ payment: { type: "payment_intent", payment_intent: "pi_next" } }] } };
    const session = { object: "checkout.session", id: "cs_test_next", livemode: false, client_reference_id: next, status: "complete",
      payment_status: "unpaid", mode: "subscription", payment_intent: null, subscription: "sub_next", invoice: "in_next" };
    const show = async (rows: unknown[] | null) => {
      database.now = { rpc: async () => ({ data: true, error: null }),
        from: () => ({ select: () => ({ eq: () => ({ eq: async () => ({ data: rows, error: rows ? null : {} }) }) }) }) };
      return (await account()).includes('href="/checkout/system"');
    };
    vi.stubGlobal("fetch", vi.fn(async (url: string) => String(url).includes("/subscriptions/") ? Response.json({ object: "subscription", id: "sub_x", livemode: false, status: "canceled" })
      : Response.json(String(url).includes("/payment_intents/") ? { object: "payment_intent", id: "pi_next", livemode: false, status: "processing" }
        : String(url).includes("/invoices/") ? invoice : session)));
    try {
      expect(await show([])).toBe(true);
      expect(await show([{ id: next, session_id: "cs_test_next", refunded: false, retired_at: null, paid_at: null }])).toBe(false);
      expect(await show(null)).toBe(false);
    } finally { vi.unstubAllGlobals(); }
  });

  it("dates an unpaid account without inventing a refund period or a receipt", async () => {
    signIn({ ...member, hasPaidPurchase: false, isCurrent: false });
    vi.mocked(accountPurchases).mockResolvedValue([]);
    database.now = { from: () => ({ select: () => ({ eq: () => ({ eq: async () => ({ data: [], error: null }) }) }) }) };
    vi.setSystemTime(new Date("2027-06-01T23:30:00Z"));
    const locked = (await memberPages())[1];
    for (const page of [locked, await account()]) {
      expect(page).toContain('data-membership-state="unpaid"');
      expect(page).toContain("As of 2 June 2027, no payment is recorded and there is no refund deadline.");
      expect(page).not.toMatch(/Refund this payment|Paid:|account\/receipt/);
    }
    expect(locked).toContain('href="/account"');
    expect(locked).toContain('href="/checkout/system"');
    await expect(receiptForPurchase()).rejects.toThrow(/404/);
  });

  it.each([
    [null, "8 June 2028"],
    ["2027-05-30T22:30:00Z", "14 June 2027"], // a late notice, then a Sunday
  ])("keeps the waiting screen, account and receipt together for cancellation information at %s", async (cancelInfoAt, lastDay) => {
    const adult = { ...member, hasPaidPurchase: false, isCurrent: false };
    signIn(adult);
    vi.mocked(memberSubscription).mockResolvedValue(sub({ payments: [{ ...sub().payments[0], cancelInfoAt }] }));
    vi.mocked(confirmationWaitingFor).mockResolvedValue({
      invoice: "in_1", rendered: { text: "Confirmation copy", html: "", subject: "Confirmation" },
    });
    const [plan, locked] = await lockedPages(adult);
    expect(locked).toContain("Save my confirmation");
    expect(locked).toContain("Confirmation copy");
    const receipt = await receiptForPurchase();
    for (const page of [locked, plan, receipt]) {
      expect(page).toContain('href="/account"');
      expect(page).toContain("Paid: 25 May 2027");
    }
    for (const page of [locked, plan, receipt, await account()]) {
      expect(page).toContain('data-membership-state="waiting"');
      expect(page).toContain("Your membership is waiting for confirmation.");
      expect(page).toContain(`the end of ${lastDay} (UK time)`);
      // The locked pages say it in StandingNote's words, the account and receipt in refundMessage's.
      expect(/if you never receive or save|We have no record yet that you have your cancellation details\./.test(page)).toBe(cancelInfoAt === null);
      expect(page).not.toMatch(/data-buy-box|href="\/checkout\/|data-member-home/);
    }
    expect(await account()).toContain("Refund this payment");
  });

  it("leads with the saved-today deadline from the confirmation and separates the undelivered case", async () => {
    vi.setSystemTime(new Date("2027-06-02T12:00:00Z"));
    const adult = { ...member, hasPaidPurchase: false, isCurrent: false };
    signIn(adult);
    const payment = { ...sub().payments[0], cancelInfoAt: null };
    vi.mocked(memberSubscription).mockResolvedValue(sub({ payments: [payment] }));
    const rendered = confirmationFor("https://keepwise.example", {
      plan: "family-year", amount_pence: payment.amountPence, paid_at: payment.paidAt, renews_at: payment.periodEnd,
      contract_made: payment.paidAt, dispatched_at: null, info_duty_met: null,
      start_wording: null, start_requested_at: null, cancel_info_at: null,
    });
    expect(rendered.text).toContain("16 June 2027");
    vi.mocked(confirmationWaitingFor).mockResolvedValue({ invoice: payment.invoice, rendered });
    for (const html of await lockedPages(adult)) {
      expect(html).toMatch(/If you save your confirmation today[^<]*16 June 2027 \(UK time\)\.<\/p>/);
      expect(html.indexOf("16 June 2027")).toBeLessThan(html.indexOf("8 June 2028"));
      expect(html).toMatch(/<details>.*if you never receive or save.*8 June 2028.*<\/details>/i);
    }
  });

  it("dates a paid checkout before its invoice arrives without guessing a deadline or asking for payment", async () => {
    const adult = { ...member, hasPaidPurchase: false, isCurrent: false };
    signIn(adult);
    vi.mocked(memberSubscription).mockResolvedValue(sub({ status: "incomplete", payments: [] }));
    for (const page of [await account(), await receiptForPurchase(), ...await lockedPages(adult)]) {
      expect(page).toContain('data-membership-state="waiting"');
      expect(page).toContain("Paid on 1 May 2027. We cannot confirm the refund deadline yet.");
      expect(page).not.toMatch(/No payment is confirmed|Refund deadline:|href="\/checkout\//);
    }
  });

  it("keeps a bound annual checkout waiting if its own payment date cannot be read", async () => {
    const adult = { ...member, hasPaidPurchase: false, isCurrent: false };
    signIn(adult);
    vi.mocked(memberSubscription).mockResolvedValue(sub({ plan: "family-year", payments: [] }));
    vi.mocked(accountPurchases).mockResolvedValue([{ ...purchase, id: "other", refunded: true }]);
    for (const unavailable of [false, true]) {
      if (unavailable) vi.mocked(accountPurchases).mockRejectedValue(new Error("offline"));
      for (const page of await lockedPages(adult)) {
        expect(page).toContain('data-membership-state="waiting"');
        expect(page).not.toMatch(/Paid on|Refund deadline:|data-buy-box|href="\/checkout\//);
      }
    }
  });

  it("shows the same pending annual payment when gift access already opens the plan and dashboard", async () => {
    signIn({ ...member, viaGift: true, accessStartsAt: "2027-04-30T00:00:00Z", hasPaidPurchase: false, accessEndsAt: "2027-07-01" });
    vi.mocked(memberSubscription).mockResolvedValue(sub({ plan: "family-year", status: "incomplete", payments: [] }));
    for (const page of [...await memberPages(), await account(), await receiptForPurchase()]) {
      expect(page).toContain('data-membership-state="waiting"');
      expect(page).toContain("Paid on 1 May 2027. We cannot confirm the refund deadline yet.");
      expect(page).not.toMatch(/It renews on|when it renews|stay-current|Refund deadline:/);
    }
  });

  it("never attaches another invoice's refund deadline to the saved confirmation", async () => {
    signIn({ ...member, hasPaidPurchase: false, isCurrent: false });
    vi.mocked(memberSubscription).mockResolvedValue(sub());
    vi.mocked(confirmationWaitingFor).mockResolvedValue({
      invoice: "another", rendered: { text: "Confirmation copy", html: "", subject: "Confirmation" },
    });
    const locked = (await memberPages())[1];
    expect(locked).toContain('data-membership-state="waiting"');
    expect(locked).toContain("Save my confirmation");
    expect(locked).toContain('href="/account"');
    expect(locked).not.toMatch(/8 June 2027|data-buy-box/);
  });

  it("keeps the dated expiry and past refund deadline visible without offering a second checkout", async () => {
    const end = "2027-05-30T23:30:00Z";
    const adult = { ...member, accessEndsAt: end, isCurrent: false };
    signIn(adult);
    vi.mocked(memberSubscription).mockResolvedValue(sub({ currentPeriodEnd: end, payments: [{ ...sub().payments[0],
      paidAt: purchase.paid_at!, cancelInfoAt: purchase.paid_at, periodEnd: end }] }));
    for (const page of [await account(), await receiptForPurchase(), ...await lockedPages(adult)]) {
      expect(page).toContain('data-membership-state="expired"');
      expect(page).toContain("Your last paid period ended on 31 May 2027. We’re waiting for confirmation of your renewal payment.");
      expect(page).toContain("Refund deadline: the end of 17 May 2027 (UK time).");
      expect(page).not.toMatch(/Refund this payment|data-buy-box|href="\/checkout\//);
    }
  });

  it("shows the extended refund deadline on the receipt and closed account window when delivery has no dispatch", async () => {
    const paidAt = "2027-01-05T12:00:00Z";
    const payment = { ...sub().payments[0], contractMade: paidAt, paidAt, dispatchedAt: null, cancelInfoAt: paidAt };
    vi.mocked(accountPurchases).mockResolvedValue([{ ...purchase, paid_at: paidAt }]);
    vi.mocked(memberSubscription).mockResolvedValue(sub({ payments: [payment] }));

    const deadline = "Refund deadline: the end of 18 January 2028 (UK time).";
    expect.soft(await receiptForPurchase()).toContain(deadline);
    vi.setSystemTime(new Date("2028-01-18T23:59:59Z"));
    expect(await account()).toContain("Refund this payment");
    vi.setSystemTime(new Date("2028-01-19T00:00:00Z"));
    const closed = await account();
    expect(closed).not.toContain("Refund this payment");
    expect(closed).toContain(deadline);
  });

  it("keeps the first receipt's deadline independent of a newer renewal, a refund or an unavailable subscription", async () => {
    const first = sub().payments[0];
    const renewal = { ...first, invoice: "in_2", renewal: true, paidAt: "2027-05-31", cancelInfoAt: "2027-05-31" };
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ payments: [renewal, first] }));
    const receipt = await receiptForPurchase();
    expect(receipt).toContain("Refund deadline: the end of 8 June 2027 (UK time).");
    expect(receipt).not.toContain("14 June 2027");
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ payments: [{ ...first, refunded: true }] }))
      .mockResolvedValueOnce(sub({ intentId: "other" })).mockRejectedValueOnce(new Error("unavailable"));
    for (const page of [await receiptForPurchase(), await receiptForPurchase(), await receiptForPurchase()]) {
      expect(page).not.toContain("Refund deadline:");
    }
  });

  it("dates expired household access without borrowing the payer's refund details", async () => {
    const adult = { ...member, viaHousehold: true, accessStartsAt: "2027-04-30T00:00:00Z", hasPaidPurchase: false, isCurrent: false, accessEndsAt: "2027-05-30T23:30:00Z" };
    signIn(adult);
    vi.mocked(accountPurchases).mockResolvedValue([]);
    for (const page of [await account(), ...await lockedPages(adult)]) {
      expect(page).toContain("Your household library access ended on 31 May 2027.");
      expect(page).not.toMatch(/Refund deadline:|Paid:|href="\/checkout\//);
    }
  });

  it("uses the one-off payment window for an expired manual membership", async () => {
    const adult = { ...member, accessEndsAt: "2027-05-31", isCurrent: false };
    signIn(adult);
    for (const page of [await account(), await receiptForPurchase(), ...await lockedPages(adult)]) {
      expect(page).toContain("Your library access ended on 31 May 2027.");
      expect(page).toContain("Refund deadline: the end of 17 May 2027 (UK time).");
      expect(page).not.toContain("/checkout/system");
    }
  });

  it("keeps a later gift purchase out of the expired manual membership's payment and deadline", async () => {
    const adult = { ...member, accessEndsAt: "2027-05-31", isCurrent: false };
    signIn(adult);
    vi.mocked(accountPurchases).mockResolvedValue([
      { ...purchase, id: "gift", tier: "gift", paid_at: "2027-06-01T09:00:00Z" }, purchase,
    ]);
    for (const page of [await receiptForPurchase(), ...await lockedPages(adult)]) {
      expect(page).toContain('data-membership-state="expired"');
      expect(page).toContain("Paid: 1 May 2027");
      expect(page).toContain("Refund deadline: the end of 17 May 2027 (UK time).");
      expect(page).not.toContain("Paid: 1 June 2027");
    }
  });

  it("sends members to their account from pricing, including while they wait and when another adult covers access", async () => {
    for (const user of [member, { ...member, hasPaidPurchase: false, viaHousehold: true, accessStartsAt: "2027-04-30T00:00:00Z", accessEndsAt: "2027-07-01" },
      { ...member, hasPaidPurchase: false, isCurrent: false }]) {
      signIn(user);
      vi.mocked(memberSubscription).mockResolvedValue(sub());
      const pricing = renderToStaticMarkup(await PricingPage());
      expect(pricing).toContain("Go to your account");
      expect(pricing).not.toMatch(/data-buy-box|href="\/checkout\//);
    }
  });

  it("keeps the cancel control when access has expired but the subscription is still live (delayed renewal payment)", () => {
    const adult = { ...member, accessEndsAt: new Date(now).toISOString(), isCurrent: false };
    expect(membershipState(adult, expired)).toMatchObject({ kind: "expired", source: "automatic", control: { value: "cancel" } });
    expect(membershipState(adult, { ...expired, cancelAtPeriodEnd: true }))
      .toMatchObject({ kind: "expired", control: { value: "resume" } });
    expect(membershipState(adult, { ...expired, status: "canceled" }))
      .toMatchObject({ kind: "ended", control: null });
  });

  it.each([
    ["past_due", { status: "past_due", cancelAtPeriodEnd: true }],
    ["ended", { status: "canceled", endedAt: new Date(now).toISOString() }],
    ["expired", expired],
  ] as const)("shows %s consistently when the library is locked", async (kind, change) => {
    const adult = { ...member, accessEndsAt: new Date(now).toISOString(), isCurrent: false };
    signIn(adult);
    vi.mocked(memberSubscription).mockResolvedValue(sub(change));
    expect(membershipState(adult, sub(change)).kind).toBe(kind);
    for (const html of [await account(), await receiptForPurchase()]) {
      expect(html).toContain(`data-membership-state="${kind}"`);
      expect(html).not.toMatch(/when it renews|It renews on/);
    }
    for (const html of [renderToStaticMarkup(await planNotice(adult)), (await memberPages())[1]]) {
      expect(html).toContain(kind === "past_due" ? "Your renewal payment failed." : kind === "expired" ? "We’re waiting for confirmation of your renewal payment." : "Your membership has ended.");
      expect(html).not.toMatch(/stay-current|data-buy-box/);
    }
  });

  it("shows the actual UK end date on both locked screens for a cancelled subscription", async () => {
    const adult = { ...member, accessEndsAt: "2027-05-30T23:30:00Z", isCurrent: false };
    signIn(adult);
    vi.mocked(memberSubscription).mockResolvedValue(sub({ status: "canceled", endedAt: adult.accessEndsAt }));
    for (const html of await lockedPages(adult)) expect(html).toContain("31 May 2027");
  });

  it("shows an ended membership's eligible refund on both locked screens until the UK deadline", async () => {
    vi.setSystemTime(new Date("2027-06-02T13:00:00Z"));
    const adult = { ...member, accessEndsAt: "2027-05-30T23:30:00Z", isCurrent: false };
    signIn(adult);
    vi.mocked(memberSubscription).mockResolvedValue(sub({ status: "canceled", endedAt: adult.accessEndsAt }));
    expect(await account()).toContain("Refund this payment");
    for (const page of await lockedPages(adult)) {
      expect(page).toContain("Access ended on 31 May 2027.");
      expect(page).toContain("Paid: 25 May 2027.");
      expect(page).toContain("Refund deadline: the end of 8 June 2027 (UK time).");
    }
    vi.setSystemTime(new Date("2027-06-08T23:00:00Z"));
    for (const page of await lockedPages(adult)) expect(page).not.toContain("Refund deadline");
  });

  it("dates the last paid invoice after a failed renewal and shows its deadline only while eligible", async () => {
    const adult = { ...member, accessEndsAt: expiresNow, isCurrent: false };
    signIn(adult);
    const first = sub().payments[0];
    const renewal = { ...first, renewal: true, invoice: "in_2", paidAt: "2027-05-30T23:30:00Z", cancelInfoAt: "2027-05-31" };
    vi.mocked(memberSubscription).mockResolvedValue(sub({ status: "past_due", payments: [renewal, first] }));
    for (const html of await lockedPages(adult)) {
      expect(html).toContain("Paid: 31 May 2027.");
      expect(html).toContain("Refund deadline: the end of 14 June 2027 (UK time).");
      expect(html).not.toContain("8 June 2027");
    }
    vi.setSystemTime(new Date("2027-06-14T23:00:00Z"));
    for (const html of await lockedPages(adult)) {
      expect(html).toContain("Paid: 31 May 2027.");
      expect(html).not.toContain("Refund deadline");
    }
  });

  it("dates the refunded payment without offering another refund on either locked screen", async () => {
    const adult = { ...member, hasPaidPurchase: false, isCurrent: false };
    signIn(adult);
    const first = sub().payments[0];
    const renewal = { ...first, invoice: "in_2", renewal: true, paidAt: "2027-05-31", refunded: true };
    vi.mocked(memberSubscription).mockResolvedValue(sub({ payments: [renewal, first] }));
    for (const html of await lockedPages(adult)) {
      expect(html).toContain("Paid: 31 May 2027.");
      expect(html).toContain("data-refund-help");
      expect(html).not.toMatch(/Refund deadline|Refund this payment|25 May 2027/);
    }
  });

  it("a refunded renewal closes the membership before the cancellation webhook, without rewriting the first receipt", async () => {
    const first = sub().payments[0];
    const refunded = sub({ payments: [{ ...first, renewal: true, invoice: "in_2", refunded: true }, first] });
    vi.mocked(memberSubscription).mockResolvedValue(refunded);
    expect(membershipState(member, refunded)).toMatchObject({ kind: "refunded", control: null });
    const receipt = await receiptForPurchase();
    expect(receipt).toContain("Status: Paid");
    for (const html of [await account(), ...await memberPages(), receipt]) {
      expect(html).toContain('data-membership-state="refunded"');
      expect(html).not.toMatch(/when it renews|It renews on|Cancel renewal|Keep my membership|stay-current/);
    }
  });

  it("a covered adult keeps their own closed billing history separate from the household's access", async () => {
    const adult = { ...member, viaHousehold: true, accessStartsAt: "2027-04-30T00:00:00Z", accessEndsAt: "2027-07-01", ownAccessEndsAt: "2027-05-30" };
    const closed = sub({ status: "canceled", endedAt: adult.ownAccessEndsAt });
    signIn(adult);
    vi.mocked(memberSubscription).mockResolvedValue(closed);
    expect(membershipState(adult, closed)).toMatchObject({ kind: "active", source: "covered", control: null });
    const html = await account();
    expect(html).toContain("Another adult in your household");
    expect(html).toContain("Your membership has ended (30 May 2027).");
    const receipt = await receiptForPurchase();
    expect(receipt).toContain('data-membership-state="ended"');
    expect(receipt).not.toMatch(/1 July 2027|Another adult|when it renews/);
  });

  it("shows household cover on both member pages but only the adult's own expired manual term on their receipt", async () => {
    signIn({ ...member, viaHousehold: true, accessStartsAt: "2027-04-30T00:00:00Z", accessEndsAt: "2027-07-01", ownAccessEndsAt: "2027-05-31" });
    for (const page of await memberPages()) {
      expect(page).toContain('data-membership-state="active"');
      expect(page).toContain("Another adult in your household covers your library access until 1 July 2027");
      expect(page).not.toMatch(/31 May 2027|stay-current|Cancel renewal/);
    }
    const receipt = await receiptForPurchase();
    expect(receipt).toContain('data-membership-state="expired"');
    expect(receipt).toContain("Your library access ended on 31 May 2027.");
    expect(receipt).not.toMatch(/1 July 2027|Another adult|when it renews/);
  });

  it("keeps the verified access window when only a manual extension was refunded", async () => {
    signIn({ ...member, accessEndsAt: "2027-06-30" });
    vi.mocked(accountPurchases).mockResolvedValue([{ ...purchase, tier: "stay-current", refunded: true }]);
    const receipt = await receiptForPurchase();
    expect(receipt).toContain("Refund confirmed");
    expect(receipt).toContain("Your library access runs until 30 June 2027.");
    expect(receipt).not.toContain("Your membership has ended");
  });

  it("a manual membership expires at its exact end and only offers renewal in its own window", async () => {
    renewalsOnSale();
    const adult = { ...member, accessEndsAt: new Date(now + 1).toISOString() };
    signIn(adult);
    expect(membershipState(adult, null)).toMatchObject({ kind: "active", source: "manual", canRenew: true, control: null });
    for (const html of [...await memberPages(), await account(), await receiptForPurchase()]) {
      expect(html).toContain('data-membership-state="active"');
      expect(html).not.toMatch(/when it renews|It renews on|Cancel renewal/);
    }
    vi.setSystemTime(now + 1);
    expect(membershipState(adult, null)).toMatchObject({ kind: "expired", source: "manual", canRenew: true });
    expect(await receiptForPurchase()).toContain('data-membership-state="expired"');
    expect((await memberPages())[1]).toContain("/checkout/stay-current");
  });

  it.each([
    ["family-year", "KeepWise Family", 9900, "2028-05-24"],
    ["family-month", "KeepWise Family", 1100, "2027-06-25"],
    ["plus-year", "KeepWise Family Plus", 19900, "2028-05-24"],
  ] as const)("shows the paid and next amounts on the %s receipt", async (plan, name, amount, end) => {
    vi.mocked(accountPurchases).mockResolvedValue([{ ...purchase, amount_pence: amount }]);
    vi.mocked(memberSubscription).mockResolvedValue(sub({ plan, currentPeriodEnd: end,
      payments: [{ ...sub().payments[0], amountPence: amount, periodEnd: end }] }));
    const receipt = await receiptForPurchase();
    expect(receipt).toContain(`${name} · £${amount / 100} GBP`);
    expect(receipt).toContain(`Your next payment is £${amount / 100}.`);
    if (plan === "family-month") expect(receipt).toContain("£11 GBP · monthly");
  });

  it.each([
    { cancelAtPeriodEnd: false, action: "Cancel renewal", other: "Keep my membership" },
    { cancelAtPeriodEnd: true, action: "Keep my membership", other: "Cancel renewal" },
  ])("shows $action consistently, even inside the old checkout renewal window", async ({ cancelAtPeriodEnd, action, other }) => {
    openTestPayments();
    const end = "2027-06-10T23:30:00Z";
    signIn({ ...member, accessEndsAt: end });
    const annual = sub({ plan: "family-year", cancelAtPeriodEnd, currentPeriodEnd: end,
      payments: [{ ...sub().payments[0], periodEnd: end }] });
    vi.mocked(memberSubscription).mockResolvedValue(annual);
    expect(membershipState(member, annual)).toMatchObject({ kind: cancelAtPeriodEnd ? "cancelling" : "active", source: "automatic" });
    for (const html of [await account(), ...await memberPages()]) {
      expect(html).toContain(action);
      if (html.includes('action="/api/account/membership"')) {
        expect(html).toContain(`name="action" value="${cancelAtPeriodEnd ? "resume" : "cancel"}"`);
      } else expect(html).toMatch(new RegExp(`href="/account"[^>]*>${action}</a>`));
      expect(html).not.toContain(other);
      expect(html).not.toContain("/checkout/stay-current");
      expect(html).toContain(cancelAtPeriodEnd ? "It ends on 11 June 2027." :
        `It renews on 11 June 2027 at ${gbpPence(offer.systemPence)} a year`);
      if (cancelAtPeriodEnd) expect(html).not.toContain("It renews on");
    }
    const receipt = await receiptForPurchase();
    expect(receipt).toContain(`data-membership-state="${cancelAtPeriodEnd ? "cancelling" : "active"}"`);
    expect(receipt).toContain("Paid until: 11 June 2027");
    if (cancelAtPeriodEnd) {
      expect(receipt).not.toContain("when it renews");
      expect(receipt).toContain("Your membership will not renew.");
    } else {
      expect(receipt).toContain("when it renews unless you cancel before then");
      expect(receipt).toContain(`Your next payment is ${gbpPence(offer.systemPence)}.`);
    }
  });

  it("identifies the adult covering the household by role without offering billing actions", async () => {
    signIn({ ...member, hasPaidPurchase: false, viaHousehold: true, accessStartsAt: "2027-04-30T00:00:00Z", accessEndsAt: "2027-06-11T12:00:00Z" });
    vi.mocked(accountPurchases).mockResolvedValue([]);
    for (const html of [await account(), ...await memberPages()]) {
      expect(html).toContain("Another adult in your household");
      expect(html).toContain("11 June 2027");
      expect(html).not.toMatch(/Cancel renewal|Keep my membership|End now|Renew the membership|\/api\/account\/membership|\/checkout\/|\/account\/receipt/);
    }
  });

  it("reads the membership a receipt's own purchase began, not only the latest", async () => {
    vi.mocked(memberSubscription).mockImplementation(async (_db, _adult, which) =>
      sub(typeof which === "object" ? {} : { id: "newer", intentId: "newer", payments: [] }));
    expect(await receiptForPurchase()).toContain("Paid until: 18 January 2028");
    expect(vi.mocked(memberSubscription).mock.calls[0][2]).toEqual({ intent: purchase.id });
  });
  it("never prints the estimated end of a subscription purchase that has no invoice on record", async () => {
    vi.mocked(memberSubscription).mockResolvedValue(null);
    vi.mocked(accountPurchases).mockResolvedValue([{ ...purchase, plan: "family-year" }]);
    const receipt = await receiptForPurchase();
    expect(receipt).toContain("Paid-until date: shown once the payment is confirmed");
    expect(receipt).not.toContain("1 May 2028"); expect(await account()).not.toContain("Stored paid-through date");
  });
  it("signs a reader in and brings them back to the same receipt", async () => {
    vi.mocked(getAdultSession).mockResolvedValue({ status: "anonymous" } as never);
    const id = "12345678-1234-4234-8234-123456789abc";
    const visit = (value: string) => ReceiptPage({ searchParams: Promise.resolve({ purchase: value }) });
    await expect(visit(id)).rejects.toMatchObject({ digest: expect.stringContaining(`/sign-in?next=${encodeURIComponent(`/account/receipt?purchase=${id}`)};`) });
    await expect(visit("other&next=x")).rejects.toMatchObject({ digest: expect.stringContaining("/sign-in?next=%2Faccount;") });
  });

  it("keeps another purchase's receipt separate from the current subscription", async () => {
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ intentId: "other" }));
    const receipt = await receiptForPurchase();
    expect(receipt).toContain("Paid until: 1 May 2028");
    expect(receipt).not.toMatch(/when it renews|next payment|It renews on/);
  });

  it("does not describe the first period as renewing when past due, ended or already renewed", async () => {
    for (const change of [{ status: "past_due" }, { status: "canceled" }, { currentPeriodEnd: "2029-01-18T00:00:00Z" }]) {
      vi.mocked(memberSubscription).mockResolvedValueOnce(sub(change));
      const receipt = await receiptForPurchase();
      expect(receipt).toContain("Paid until: 18 January 2028");
      expect(receipt).not.toContain("when it renews");
    }
  });

  it("keeps the legacy checkout only for a confirmed one-off purchase", async () => {
    renewalsOnSale();
    signIn({ ...member, accessEndsAt: "2027-06-11T12:00:00Z" });
    expect((await memberPages())[1]).toContain("/checkout/stay-current");
    vi.mocked(memberSubscription).mockRejectedValue(new Error("unavailable"));
    for (const html of await memberPages()) expect(html).not.toMatch(/stay-current|Keep my membership|Cancel renewal/);
  });

  it("never falls back to a one-off prompt when a session has a subscription but its billing row is missing", async () => {
    const subscriber = { ...member, hasSubscriptionWindow: true, accessStartsAt: "2026-06-11", accessEndsAt: "2027-06-11" };
    signIn(subscriber);
    for (const html of await memberPages()) {
      expect(html).toContain('href="/account"');
      expect(html).not.toMatch(/stay-current|data-membership="one-off"|Cancel renewal|Keep my membership/);
    }
    const lapsed = { ...subscriber, accessEndsAt: expiresNow, isCurrent: false };
    signIn(lapsed);
    for (const html of await lockedPages(lapsed)) {
      expect(html).toContain('href="/account"');
      expect(html).not.toMatch(/stay-current|Renew the membership/);
    }
  });

  it("offers one manual renewal on both member pages from the 30-day boundary", async () => {
    renewalsOnSale();
    const end = now + 30 * 86_400_000;
    signIn({ ...member, accessEndsAt: new Date(end + 1).toISOString() });
    for (const html of await memberPages()) expect(html).not.toContain("/checkout/stay-current");
    vi.setSystemTime(now + 1);
    for (const html of await memberPages()) {
      expect(html.match(/href="\/checkout\/stay-current"/g)).toHaveLength(1);
      expect(html).toContain("Renew the membership");
      expect(html).not.toMatch(/Cancel renewal|Keep my membership/);
    }
  });

  it.each([
    ["2026-12-18", "2027-12-18", "18 December 2027"],
    ["2027-01-08", "2028-01-08", "8 January 2028"],
  ])("shows the verified first renewal and both reminders for a %s start", async (start, end, date) => {
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ status: "trialing", accessStarts: start, currentPeriodEnd: end,
      payments: [{ ...sub().payments[0], paidAt: start, cancelInfoAt: start, periodEnd: end }] }));
    const html = await account();
    expect(html).toContain(`It renews on ${date} at £99 a year unless you cancel.`);
    expect(html).toContain(YEARLY_REMINDER);
  });
  it("states no legal cancellation date while there is no record the details arrived", async () => {
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ payments: [{ ...sub().payments[0], cancelInfoAt: null }] }));
    const html = await account();
    expect(html).not.toContain("Legal cancellation deadline");
    expect(html).toContain("Refund deadline:");
    expect(html).toContain("We have no record yet that you have your cancellation details.");
  });
  it("separates the statutory end from the later payment promise", async () => {
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ payments: [{ ...sub().payments[0],
      contractMade: "2027-05-20T12:00:00Z", dispatchedAt: "2027-05-20T12:01:00Z" }] }));
    const html = await account();
    expect(html).toContain("Legal cancellation deadline");
    expect(html).toContain("the end of 3 June 2027 (UK time)");
    expect(html).toContain("You can cancel and get this payment back in full until");
    expect(html).toContain("the end of 8 June 2027 (UK time)");
  });
  it("shows the monthly charge and UK date when the UTC renewal crosses midnight", async () => {
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ plan: "family-month", currentPeriodEnd: "2027-06-30T23:30:00Z",
      payments: [{ ...sub().payments[0], amountPence: 1100, periodEnd: "2027-06-30T23:30:00Z" }] }));
    const html = await account();
    expect(html).toContain("It renews on 1 July 2027 at £11 a month unless you cancel.");
    expect(html).toContain("If a month is shorter, we use its last day");
  });
  it("never promises the two yearly emails to a monthly member", async () => {
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ plan: "family-month" }));
    const html = await account();
    expect(html).toContain(MONTHLY_REMINDER);
    expect(html).not.toContain("each yearly renewal");
  });
  it("shows the renewal date and price with a one-step cancel, and hides the duplicate one-off card", async () => {
    vi.mocked(accountPurchases).mockResolvedValueOnce([purchase]);
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub());
    const html = await account();
    expect(html).toContain("It renews on 18 January 2028 at £99 a year unless you cancel.");
    expect(html).toContain(">Cancel renewal</button>");
    expect(html).not.toContain('value="end-now"');
    expect(html).not.toContain("Purchase reference: intent");
    expect(html).toContain("You can cancel and get this payment back in full until the end of 8 June 2027 (UK time).");
    expect(html).toContain(">Refund this payment</button>");
  });
  it("names the membership on screen in every form that acts on one", async () => {
    openTestPayments();
    for (const state of [{}, { status: "past_due" }, { cancelAtPeriodEnd: true }]) {
      vi.mocked(memberSubscription).mockResolvedValue(sub(state));
      const forms = (await account()).split('action="/api/account/membership"').slice(1).map(part => part.split("</form>")[0])
        .filter(form => /value="(cancel|resume|end-now|pay)"/.test(form));
      expect(forms.length).toBeGreaterThan(0);
      for (const form of forms) expect(form).toContain('name="membership" value="s"');
    }
  });
  it.each(["unpaid", "paused"])("keeps a %s membership closed, never calls it ended, and lets it be ended", async status => {
    openTestPayments();
    vi.mocked(memberSubscription).mockResolvedValue(sub({ status }));
    const html = await account();
    expect(html).not.toContain("Your membership has ended");
    expect(html).toContain('name="action" value="end-now"');
    // Stripe takes no card and no renewal change for one in this state.
    expect(html).not.toMatch(/value="(pay|cancel|resume)"/);
    expect(html).not.toContain("Cancel renewal");
    // A pause can follow a trial with no card on file, so it never says a payment failed or is owed.
    if (status === "paused") {
      expect(html).not.toMatch(/renewal payment|unpaid renewal|payment goes through/);
      expect(html.includes("Your membership is paused.")).toBe(claimSignedOff("CLM-400-192"));
    } else expect(html).toContain(claimSignedOff("CLM-400-103") ? "You can still end your subscription." : "Your renewal payment failed.");
  });
  it("still lets an adult stop renewal while their account waits to be deleted", async () => {
    openTestPayments(); vi.stubEnv("KEEPWISE_RELEASE", "r1");
    database.now = { rpc: async () => ({ data: { due: "2027-06-20T00:00:00Z", pending: true }, error: null }) };
    vi.mocked(memberSubscription).mockResolvedValue(sub());
    expect(await account()).toContain('name="action" value="cancel"');
    vi.mocked(memberSubscription).mockResolvedValue(sub({ cancelAtPeriodEnd: true }));
    expect(await account()).not.toContain('name="action" value="resume"');
  });
  it("offers End now while a renewal is still being paid for, and not once it was stopped in time", async () => {
    const over = { ...sub().payments[0], paidAt: "2027-05-01T12:00:00Z", periodEnd: "2027-06-01T11:00:00Z" };
    vi.mocked(memberSubscription).mockResolvedValue(sub({ currentPeriodEnd: "2027-07-01T11:00:00Z", payments: [over] }));
    const html = await account();
    expect(html).toContain('name="action" value="end-now"'); expect(html).not.toContain("Your renewal payment failed.");
    vi.mocked(memberSubscription).mockResolvedValue(sub({ cancelAtPeriodEnd: true, currentPeriodEnd: over.periodEnd, payments: [over] }));
    expect(await account()).not.toContain('value="end-now"');
  });
  it.each([false, true])("offers End now after a failed renewal, including when cancellation is scheduled (%s)", async (cancelAtPeriodEnd) => {
    expect(membershipState(member, sub({ status: "past_due", cancelAtPeriodEnd, payments: [] })))
      .toMatchObject({ kind: "past_due", control: { value: cancelAtPeriodEnd ? "resume" : "cancel" } });
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ status: "past_due", cancelAtPeriodEnd }));
    // With payments closed there is nothing to pay with, and ending or cancelling stays open.
    const closed = await account();
    expect(closed).not.toContain('value="pay"'); expect(closed).toContain('value="end-now"');
    expect(closed.includes("You can’t make a payment on this page right now.")).toBe(claimSignedOff("CLM-400-081"));
    openTestPayments();
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ status: "past_due", cancelAtPeriodEnd }));
    const html = await account();
    expect(html).toContain("Your renewal payment failed.");
    expect(html).toContain('name="action" value="end-now"');
    expect(html).toContain(">End now</button>");
    // Paying with another card comes first. It only promises later use of that card while the membership still renews.
    expect(html.indexOf('value="pay"')).toBeGreaterThan(-1);
    expect(html.indexOf('value="pay"')).toBeLessThan(html.indexOf('value="end-now"'));
    expect(html.includes("We then use that card for your later renewals.")).toBe(!cancelAtPeriodEnd);
    expect(html).toContain(cancelAtPeriodEnd ? ">Keep my membership</button>" : ">Cancel renewal</button>");
    vi.mocked(memberSubscription).mockResolvedValue(sub({ status: "past_due", cancelAtPeriodEnd }));
    for (const page of await memberPages()) {
      expect(page).toContain("Your renewal payment failed.");
      expect(page).toContain('<a href="/account">See your options</a>');
      expect(page).not.toMatch(/It renews on|stay-current/);
    }
    expect(html).toContain("end your membership straight away and cancel the unpaid renewal.");
    expect(html).not.toContain("Nothing more will be taken");
    expect(html).toContain("We may still take the payment already due.");
    expect(html).not.toContain("Nothing more is charged.");
    expect(html).not.toContain("It renews on");
    expect(html).not.toContain("each yearly renewal");
  });
  it.each(["past-refund", "plus-refund"])("%s is called requested only when this adult's own request for that payment is on record", async result => {
    const line = result === "past-refund" ? "We have requested your refund. Refunds usually take" : "We have requested your Family Plus refund.";
    const done = [{ action: "refund", completed_at: "2027-06-01T12:00:00Z" }];
    const eq = vi.fn();
    const show = async (answer: { data: unknown; error: unknown }, query: Record<string, string> = { invoice: "in_up" }, sub_ = sub({ upgradeInvoice: "in_up" })) => {
      const rows = { eq: (...args: unknown[]) => { eq(...args); return rows; }, then: (resolve: (value: unknown) => void) => resolve(answer) };
      database.now = { from: () => ({ select: () => rows }), rpc: async () => ({ data: null, error: null }) };
      vi.mocked(memberSubscription).mockResolvedValueOnce(sub_);
      const html = renderToStaticMarkup(await AccountPage({ searchParams: Promise.resolve({ result, ...query }) }));
      expect(html.includes("data-unconfirmed")).toBe(!html.includes(line));
      return html.includes(line);
    };
    // The earlier-membership line still waits for approval.
    expect(await show({ data: done, error: null })).toBe(result === "plus-refund" || claimSignedOff("CLM-400-006"));
    expect(eq.mock.calls).toEqual([["user_id", member.id], ["invoice_id", "in_up"]]);
    expect(await show({ data: done, error: null }, {})).toBe(false);
    for (const data of [[], [{ ...done[0], completed_at: null }], [{ ...done[0], action: "cancel" }]]) expect(await show({ data, error: null })).toBe(false);
    expect(await show({ data: null, error: { message: "offline" } })).toBe(false);
    if (result === "plus-refund") expect(await show({ data: done, error: null }, { invoice: "in_1" })).toBe(false);
  });
  it("says an upgrade payment is being checked only while a recent request is on record, and shows no unapproved words", async () => {
    const line = "We are checking your upgrade payment.";
    const show = async (sub_: Partial<MemberSubscription>, requested_at: string | null, result = "upgrading") => {
      const rows = { eq: () => rows, maybeSingle: async () => ({ data: requested_at && { requested_at }, error: null }) };
      database.now = { from: () => ({ select: () => rows }), rpc: async () => ({ data: null, error: null }) };
      vi.mocked(memberSubscription).mockResolvedValueOnce(sub(sub_));
      return renderToStaticMarkup(await AccountPage({ searchParams: Promise.resolve({ result }) }));
    };
    expect(await show({ upgradeRequest: 7 }, "2027-06-01T11:50:00Z")).toContain(line);
    for (const [request, at] of [[null, "2027-06-01T11:50:00Z"], [7, "2027-06-01T10:59:00Z"], [7, null]] as const) {
      const html = await show({ upgradeRequest: request }, at);
      expect(html).not.toContain(line); expect(html).toContain("data-unconfirmed");
    }
    const done = await show({ upgradeRequest: 7, upgradeInvoice: "in_up" }, "2027-06-01T11:50:00Z");
    expect(done).not.toContain(line); expect(done).not.toContain("data-unconfirmed");
    const held = await show({}, null, "pay-held");
    expect(held.includes("We could not open the payment page.")).toBe(claimSignedOff("CLM-400-067"));
    expect(held.includes("data-unconfirmed")).toBe(!claimSignedOff("CLM-400-067"));
    expect(held.includes("Need help? Email <a")).toBe(!claimSignedOff("CLM-400-067") && !claimSignedOff("CLM-400-014"));
  });
  it("does not confirm an end just because the URL says so", async () => {
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub());
    const html = renderToStaticMarkup(await AccountPage({ searchParams: Promise.resolve({ result: "ended" }) }));
    expect(html).toContain("data-unconfirmed");
    // While the words wait for approval, the support address still shows.
    expect(html.includes("this message doesn’t confirm that we received your request.")).toBe(claimSignedOff("CLM-400-014"));
    expect(html.split("data-unconfirmed")[1].split("</p>")[0]).toContain('href="mailto:');
    expect(html).not.toContain("Nothing more will be taken");
  });
  it("after cancelling, offers undo and no cancel; after 14 days there is no refund button", async () => {
    openTestPayments();
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ cancelAtPeriodEnd: true,
      payments: [{ ...sub().payments[0], paidAt: "2027-05-01T12:00:00Z", cancelInfoAt: "2027-05-01T12:01:00Z" }] }));
    const html = await account();
    expect(html).toContain("It ends on 18 January 2028.");
    expect(html).not.toContain("each yearly renewal");
    expect(html).toContain(">Keep my membership</button>");
    expect(html).not.toContain(">Cancel renewal</button>");
    expect(html).not.toContain(">Refund this payment</button>");
  });
  it("a renewal shows its last day to cancel, not the midnight after it", async () => {
    // Paid 11:30pm UK time on 30 May, so cooling-off runs 31 May to 13 June.
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ payments: [{ invoice: "in_r", paymentId: "pi_r", amountPence: 9900,
      renewal: true, paidAt: "2027-05-30T22:30:00Z", periodEnd: "2028-05-30T00:00:00Z", refunded: false, cancelInfoAt: "2027-05-30T22:31:00Z" }] }));
    const html = await account();
    // The 14th day, 13 June 2027, is a Sunday: it runs to the end of Monday 14 June.
    expect(html).toContain("You can cancel and get this payment back in full until the end of 14 June 2027 (UK time).");
  });
  it("links the first receipt, and offers to finish a refund whose ending happened in time", async () => {
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ status: "canceled", endedAt: "2027-05-07T10:00:00Z",
      payments: [{ ...sub().payments[0], paidAt: "2027-05-01T12:00:00Z", cancelInfoAt: "2027-05-01T12:01:00Z" }] }));
    const html = await account();
    expect(html).toContain('href="/account/receipt?purchase=intent"');
    expect(html).toContain(">Finish my refund</button>");
  });
  it("an ended membership offers nothing to change", async () => {
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ status: "canceled", endedAt: "2027-05-30T10:00:00Z",
      payments: [{ ...sub().payments[0], refunded: true }] }));
    const html = await account();
    expect(html).toContain("Your membership has ended");
    expect(html).not.toContain("<form action=\"/api/account/membership\"");
  });
});
