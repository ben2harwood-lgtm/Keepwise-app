import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { SiteHeader } from "../components/SiteHeader";
import { companyDisclosure } from "./helpers/company";
import { configureTestSales } from "./setup/legal-sales";
// Describes the legal pages as they will be once the sharing pull request lifts the hold (lib/sync/held.ts).
vi.mock("../lib/sync/held", () => ({ sharingHeld: () => false }));

const verified = vi.hoisted(() => ({ value: true }));
const account = vi.hoisted(() => ({ session: vi.fn(), purchases: vi.fn(), subscriptions: vi.fn() }));
vi.mock("../lib/auth/session", () => ({ getAdultSession: account.session }));
vi.mock("../lib/db", () => ({ getDb: () => ({ from: (table: string) => ({ select: () => ({ eq: async (column: string, id: string) => {
  return table === "billing_subscriptions" ? account.subscriptions(column, id) : { data: null, error: { message: "unavailable" } };
} }) }) }) }));
vi.mock("../lib/billing/account", () => ({ accountPurchases: account.purchases }));
vi.mock("../lib/privacy-verification", async (original) => {
  const actual = await original<typeof import("../lib/privacy-verification")>();
  const full = {
    ...actual.PRIVACY_VERIFICATION, checkedOn: "2026-12-12", checkedBy: "fixture",
    accountsCheckedOn: "2026-12-12", accountsCheckedBy: "fixture", paymentsCheckedOn: "2026-12-12", paymentsCheckedBy: "fixture",
    agreements: { cloudflare: "private evidence", supportInbox: "private evidence", stripe: "private evidence", databaseAndSignIn: "private evidence", emailSender: "private evidence" },
    cloudflareLogsOff: "dashboard", cloudflareExtrasOff: "private evidence", cloudflareRetentionTerms: "private evidence", cloudflareRetentionDays: 14,
    supportEmailRetention: "private evidence", emailSenderRetentionDays: 30, databaseRetentionDays: 7,
    transfers: { cloudflare: "United States under the UK Extension to the EU-US Data Privacy Framework.", supportInbox: "UK Addendum for the inbox.",
      stripe: "UK Addendum", databaseAndSignIn: "UK Addendum", emailSender: "UK Addendum for the mail provider" },
    accountRetention: "monthly job", paymentRecordRetention: "yearly purge",
  };
  return { ...actual, get PRIVACY_VERIFICATION() { return verified.value ? full : actual.PRIVACY_VERIFICATION; } };
});

vi.mock("react", async (original) => ({
  ...await original<typeof import("react")>(),
  useEffect: (effect: () => void) => effect(),
}));

const text = (html: string) => html.replace(/<[^>]*>/g, " ")
  .replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
beforeEach(() => {
  account.session.mockReset().mockResolvedValue({ status: "absent", user: null });
  account.purchases.mockReset().mockResolvedValue([]);
  account.subscriptions.mockReset().mockReturnValue({ data: [], error: null });
});
const fixture = () => {
  for (const key of ["KEEPWISE_RELEASE", "KEEPWISE_PREVIEW", "KEEPWISE_STUDY", "LAUNCH_ALL", "SYNC_PAUSED",
    "RETENTION_ERASE", "SUPPORT_EMAIL"]) vi.stubEnv(key, "");
  configureTestSales();
  vi.stubEnv("NEXT_PUBLIC_HOSTING_PROVIDER", "Cloudflare");
  vi.stubEnv("NEXT_PUBLIC_DATA_PROVIDER", "Supabase");
  vi.stubEnv("NEXT_PUBLIC_EMAIL_SENDER", "Resend");
  verified.value = true;
  vi.stubEnv("NEXT_PUBLIC_BRAND_NAME", "Fixture Brand");
};
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules(); });

async function notices() {
  const { default: Terms } = await import("../app/terms/page");
  const { default: Privacy } = await import("../app/privacy/page");
  return { terms: renderToStaticMarkup(await Terms()), privacy: renderToStaticMarkup(await Privacy()) };
}

// Snapshot the legal copy paragraph by paragraph, independently of shared navigation and styling.
const paragraphs = (html: string) => {
  const main = html.split("<main>")[1].split("</main>")[0];
  return [...main.matchAll(/<(h[12]|p|li)\b[^>]*>(.*?)<\/\1>/gs)].map(match => text(match[2]));
};

describe("legal notices by release", () => {
  it("isolates the sales quote so store readers keep the renewal notice", async () => {
    fixture();
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    const { terms } = await notices();
    const { planPrices } = await import("../lib/offer");
    expect(terms).toContain(`<span data-kw-buy="true">${planPrices()}</span>`);
    expect(terms).toMatch(/<\/span>[^<]*If we ever change the renewal price/);
  });

  it.each(["r0", "r1"])("renders the %s notices without unconfirmed provider arrangements", async release => {
    fixture();
    verified.value = false;
    vi.stubEnv("KEEPWISE_RELEASE", release);
    vi.stubEnv("PLUS_ON_SALE", "1");
    vi.stubEnv("SUPPORT_EMAIL", "  notices@fixture.example  ");
    vi.stubEnv("NEXT_PUBLIC_HOSTING_PROVIDER", "Fixture Hosting");
    vi.stubEnv("NEXT_PUBLIC_DATA_PROVIDER", "Supabase");
    vi.stubEnv("NEXT_PUBLIC_EMAIL_SENDER", "Resend");
    const { terms, privacy } = await notices();
    for (const html of [terms, privacy]) {
      expect(html).toContain("notices@fixture.example");
      expect(html).not.toMatch(/support@fixture|Stripe|Cloudflare|Fixture Hosting|Supabase|Resend|adequacy|United States|six years|log exports|request logs/i);
      expect(html).not.toMatch(/Nothing on .* is for a child to use|family course|certificate|Mark session finished/);
    }
    expect(privacy).toContain('id="children"');
    if (release === "r0") {
      expect(terms + privacy).not.toMatch(/£|membership|checkout|refund|renewal|purchase|sign-in code|your account|household-sharing|href="\/(account|pricing|library)/i);
      expect(terms).toContain("we take no payments");
      expect(privacy).toContain("Clear my answers from this device");
      expect(privacy).toContain("callback card");
    } else {
      const { planPrices } = await import("../lib/offer");
      expect(terms).toContain(planPrices());
      expect(terms).toContain('id="cancellation-form"');
      expect(privacy).toContain("Your purchase and membership");
    }
    expect({ terms: paragraphs(terms), privacy: paragraphs(privacy) }).toMatchSnapshot();
  });

  it("states only checked R0 hosting facts and discloses support handling and qualified rights", async () => {
    fixture();
    vi.stubEnv("KEEPWISE_RELEASE", "r0");
    const { privacy } = await notices();
    // UK GDPR article 13 asks for the period and the safeguards, so a checked notice states both.
    expect(privacy).toContain("up to 14 days");
    expect(privacy).toContain("United States under the UK Extension");
    expect(privacy).not.toMatch(/request logs|log exports/i);
    expect(privacy).not.toContain("private evidence");
    const support = privacy.split("If you contact us")[1].split("</section>")[0];
    expect(support).toContain("We use your email address and message to answer your question and deal with any follow-up or complaint. Please leave out children’s personal details.");
    expect(privacy).toContain("<h2>Your right to object");
    expect(privacy).toContain("automatically");
    expect(privacy).toContain("consent or a contract");
    expect(privacy).toContain("Keep my answers on this device");
  });

  it.each(["r0", "r1"])("suppresses Cloudflare evidence on a different host in %s", async release => {
    fixture();
    vi.stubEnv("KEEPWISE_RELEASE", release);
    vi.stubEnv("NEXT_PUBLIC_HOSTING_PROVIDER", "Other Host");
    const { privacy } = await notices();
    expect((await import("../lib/legal")).privacyNoticeReady()).toBe(false);
    expect(privacy).not.toMatch(/Other Host|Cloudflare|request logs|log exports|UK Extension|UK Addendum for the mail provider/i);
    expect(privacy).toContain("Draft");
    expect(privacy).toContain("not yet confirmed");
  });

  it.each([
    ["BILLING_MODE", "off"], ["STRIPE_PRICE_SYSTEM", ""], ["STRIPE_WEBHOOK_SECRET", ""],
    ["NOTICES_SENDER", ""], ["RESEND_WEBHOOK_SECRET", ""], ["NOTICES_SENDER", "outbox"],
    ["BILLING_MODE", "live"],
  ])("keeps accounts but withholds sales when %s is %s", async (key, value) => {
    fixture();
    vi.stubEnv(key, value);
    if (value === "live") vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture");
    const { terms, privacy } = await notices();
    expect(terms).toContain("Checkout is closed");
    expect(terms).toContain('<p id="cancelling">Checkout is closed.');
    expect(privacy).toContain("so you can sign in");
    expect(terms + privacy).not.toMatch(/renewal reminders|renews automatically|cancellation-form|Your purchase and membership|Stripe|six years|£79/i);
  });

  it.each([
    ["paying member", { hasPaidPurchase: true }, []],
    ["household member", { viaHousehold: true, isCurrent: true }, []],
    ["buyer awaiting access", { hasPaidPurchase: false }, [{ paid_at: "2026-11-01", refunded: false }]],
    ["former buyer", { hasPaidPurchase: false }, [{ paid_at: "2026-11-01", refunded: true }]],
  ] as const)("keeps the terms and payment disclosures for a %s with checkout closed", async (_, access, purchases) => {
    fixture();
    vi.stubEnv("BILLING_MODE", "off");
    account.session.mockResolvedValue({ status: "authenticated", user: { id: "adult", ...access } });
    account.purchases.mockResolvedValue(purchases);
    const { terms, privacy } = await notices();
    expect(terms).toContain('id="cancellation-form"');
    expect(terms).toContain("Cancelling and refunds");
    expect(terms).not.toContain("We plan to offer membership");
    expect(privacy).toContain("Your purchase and membership");
    expect(privacy).toContain("Payment records:");
    expect(privacy).toContain("Stripe");
  });

  // completeSubscriptionCheckout() verifies the payment and binds the subscription. The first invoice fills in paid_at later.
  const binding = { id: "row", user_id: "adult", intent_id: "p1", provider_subscription: "sub_1", plan: "family-year",
    checkout_plan: "family-year", upgrade_invoice: null, status: "active", cancel_at_period_end: false, access_starts: "2026-12-01T12:00:00Z",
    current_period_end: "2027-12-01T12:00:00Z", ended_at: null, created_at: "2026-12-01T12:00:00Z" };
  it.each(["incomplete", "active"])("keeps the terms and payment disclosures for a paid buyer awaiting the first invoice (%s)", async status => {
    fixture();
    vi.stubEnv("BILLING_MODE", "off");
    account.session.mockResolvedValue({ status: "authenticated", user: { id: "adult", hasPaidPurchase: false } });
    account.purchases.mockResolvedValue([{ id: "p1", session_id: "cs_test_first", paid_at: null, refunded: false }]);
    account.subscriptions.mockReturnValue({ data: [{ ...binding, status }], error: null });
    const { terms, privacy } = await notices();
    expect(account.subscriptions).toHaveBeenCalledWith("user_id", "adult");
    expect(terms).toContain('id="cancellation-form"');
    expect(terms).toContain("Cancelling and refunds");
    expect(privacy).toContain("Your purchase and membership");
    expect(privacy).toContain("Payment records:");
  });

  it.each([
    ["another adult's binding", { data: [{ ...binding, user_id: "someone-else" }], error: null }],
    ["a failed read", { data: null, error: { message: "offline" } }],
  ])("does not treat %s as this adult's membership", async (_, result) => {
    fixture();
    vi.stubEnv("BILLING_MODE", "off");
    account.session.mockResolvedValue({ status: "authenticated", user: { id: "adult", hasPaidPurchase: false } });
    account.purchases.mockResolvedValue([{ id: "p1", session_id: "cs_test_first", paid_at: null, refunded: false }]);
    account.subscriptions.mockReturnValue(result);
    const { terms, privacy } = await notices();
    expect(terms).toContain("Checkout is closed");
    expect(terms + privacy).not.toMatch(/cancellation-form|Your purchase and membership|Stripe/);
  });

  it.each([null, "cs_test_unpaid"])("keeps an unfinished checkout (%s) out of closed-sale notices", async session_id => {
    fixture();
    vi.stubEnv("BILLING_MODE", "off");
    account.session.mockResolvedValue({ status: "authenticated", user: { id: "adult", hasPaidPurchase: false } });
    account.purchases.mockResolvedValue([{ session_id, paid_at: null, refunded: false }]);
    const { terms, privacy } = await notices();
    expect(terms).toContain("Checkout is closed");
    expect(terms + privacy).not.toMatch(/renews automatically|cancellation-form|Your purchase and membership|Stripe/);
  });

  it("keeps closed sales wording for an account without a purchase record", async () => {
    fixture();
    vi.stubEnv("BILLING_MODE", "off");
    account.session.mockResolvedValue({ status: "authenticated", user: { id: "adult", hasPaidPurchase: false } });
    const { terms, privacy } = await notices();
    expect(terms).toContain("Checkout is closed");
    expect(terms + privacy).not.toMatch(/cancellation-form|Your purchase and membership|Stripe/);
  });

  it.each([false, true])("says there is nothing to cancel only while nobody can have paid (live buying built: %s)", async ready => {
    fixture();
    vi.stubEnv("BILLING_MODE", "off");
    vi.doMock("../lib/checkout", async original => ({ ...await original<typeof import("../lib/checkout")>(), SUBSCRIPTION_BILLING_READY: ready }));
    try {
      const { terms } = await notices();
      expect(terms).toContain("Checkout is closed");
      expect(terms.includes("there is nothing to cancel or refund")).toBe(!ready);
      // One anchor either way: the "Checkout is closed" line carries it (gift email), so price pages can link here.
      expect(terms.match(/id="cancelling"/g)?.length ?? 0).toBe(1);
    } finally { vi.doUnmock("../lib/checkout"); }
  });

  it("keeps the year-end checkout pause separate from existing members' notices", async () => {
    fixture();
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-12-31T23:30:00Z"));
      const { terms, privacy } = await notices();
      expect(terms).toContain("Checkout is closed");
      expect(privacy).not.toContain("Your purchase and membership");
      account.session.mockResolvedValue({ status: "authenticated", user: { id: "adult", hasPaidPurchase: true } });
      const member = await notices();
      expect(member.terms).toContain('id="cancellation-form"');
      expect(member.privacy).toContain("Your purchase and membership");
      expect(account.purchases).not.toHaveBeenCalled();
      account.session.mockResolvedValue({ status: "absent", user: null });
      vi.setSystemTime(new Date("2027-01-01T00:00:00Z"));
      expect((await notices()).terms).toContain('id="cancellation-form"');
    } finally {
      vi.useRealTimers();
    }
  });

  it("offers inherited access only while sharing is live", async () => {
    fixture();
    vi.stubEnv("SYNC_PAUSED", "1");
    expect((await notices()).terms).toContain("only the adult who holds the membership can use it to sign in to the library");
    vi.stubEnv("LAUNCH_ALL", "1"); vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "notice");
    const { terms } = await notices();
    expect(terms).toContain("approved adults in your household");
    expect(terms).not.toContain("only the adult who holds the membership can use it to sign in to the library");
  });

  it("uses the real address when the override is a placeholder and explains account and notice records", async () => {
    fixture();
    vi.stubEnv("SUPPORT_EMAIL", "  Help@EXAMPLE.COM ");
    const { terms, privacy } = await notices();
    for (const html of [terms, privacy]) {
      expect(html).toContain("support@fixture.example");
      expect(html).not.toMatch(/example.com/i);
    }
    expect(terms).toContain("only the adult who holds the membership can use it to sign in to the library");
    for (const phrase of ["check-in", "scam radar", "reports of sending, delivery or failure", "cancellation deadline", "receipt cookie", "one hour"]) {
      expect(privacy).toContain(phrase);
    }
  });

  it("keeps R0 free even with study, all routes and completed provider checks", async () => {
    fixture();
    vi.stubEnv("KEEPWISE_RELEASE", " R0 ");
    vi.stubEnv("LAUNCH_ALL", "1");
    vi.stubEnv("KEEPWISE_STUDY", "1");
    const { terms, privacy } = await notices();
    expect(terms + privacy).not.toMatch(/family course|membership|Stripe|sign-in code|renewal|certificate|household-sharing|our database/i);
    expect(account.session).not.toHaveBeenCalled();
    expect(privacy).toContain("Cloudflare");
    expect(privacy).toContain('id="children"');
  });

  it.each(["r0", "r1"])("omits missing or placeholder contact addresses on %s", async release => {
    fixture();
    vi.stubEnv("KEEPWISE_RELEASE", release);
    vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", "hello@example.com");
    for (const value of [undefined, "   ", "hello@example.com"]) {
      vi.stubEnv("SUPPORT_EMAIL", value);
      const { terms, privacy } = await notices();
      expect(terms + privacy).not.toMatch(/@|email to be confirmed|Contact: to be confirmed|mailto:/i);
    }
    vi.stubEnv("SUPPORT_EMAIL", "help@fixture.example");
    const { terms, privacy } = await notices();
    expect(terms).toContain("help@fixture.example");
    expect(privacy).toContain("help@fixture.example");
    expect((await import("../lib/legal")).canSell()).toBe(false);
  });
});

describe("launch legal settings and copy", () => {
  it("uses the configured KeepWise inbox for brand and seller contact", async () => {
    fixture();
    const settings = parseEnv(readFileSync(".env.example", "utf8"));
    vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", settings.NEXT_PUBLIC_SUPPORT_EMAIL);
    vi.resetModules();
    const { brand } = await import("../lib/brand");
    const { legal, canSell } = await import("../lib/legal");
    expect(brand.supportEmail).toBe("hello@keepwise.uk");
    expect(legal.supportEmail).toBe(brand.supportEmail);
    expect(canSell()).toBe(true);
  });

  it("fails closed for missing seller details and unset, placeholder or padded support emails", async () => {
    for (const setting of ["NEXT_PUBLIC_LEGAL_NAME", "NEXT_PUBLIC_COMPANY_NUMBER", "NEXT_PUBLIC_REGISTERED_OFFICE",
      "NEXT_PUBLIC_LEGAL_ADDRESS", "NEXT_PUBLIC_SUPPORT_EMAIL"]) {
      fixture(); vi.stubEnv(setting, " ");
      const { legalReady, canSell } = await import("../lib/legal");
      expect(legalReady()).toBe(false); expect(canSell()).toBe(false);
      for (const path of ["../app/terms/page", "../app/privacy/page"]) {
        const Page = (await import(path)).default;
        const html = renderToStaticMarkup(await Page());
        expect(html).toContain("not yet in force.");
        expect(html).toContain("to be confirmed");
      }
    }
    for (const email of [undefined, "hello@example.com", " hello@example.com ", " hello@keepwise.uk "]) {
      fixture(); vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", email);
      const { legalReady, canSell } = await import("../lib/legal");
      expect(legalReady()).toBe(false); expect(canSell()).toBe(false);
    }
  });

  it.each(["", "1"])("explains the billing calendar, and calls Plus available only when it is on sale (PLUS_ON_SALE=%s)", async (plus) => {
    fixture(); vi.stubEnv("PLUS_ON_SALE", plus);
    const { terms } = await notices();
    expect(text(terms).includes("Family Plus is available yearly only.")).toBe(plus === "1");
    expect(text(terms)).toContain("If a month is shorter, we use its last day");
    expect(text(terms)).toContain("UK clocks change");
  });

  it("keeps pending gift terms off the public page while checkout is closed", async () => {
    fixture();
    const Terms = (await import("../app/terms/page")).default;
    const html = text(renderToStaticMarkup(await Terms()));
    expect(html).not.toContain("Gift membership.");
    expect(html).not.toContain("Gift refunds.");
  });

  it("tells a Founding Family what is kept once invitations have opened, and after they stop", async () => {
    fixture();
    const { default: PrivacyPage } = await import("../app/privacy/page");
    expect(renderToStaticMarkup(await PrivacyPage())).not.toContain("Founding Family");
    for (const state of ["1", "closed"]) {
    vi.stubEnv("FOUNDING_FAMILIES", state);
    const open = text(renderToStaticMarkup(await PrivacyPage()));
    for (const line of ["we also email you for feedback", "any purchase details and any free-year record", "If you join as a Founding Family.", "we record that your account used one", "Replying is optional",
      "We only quote you with your consent", "We delete your feedback 24 months after your free year ends"]) expect(open).toContain(line);
    }
  });

  it("renders the drafted sections with fixture settings and price substituted", async ({ onTestFinished }) => {
    fixture();
    // Render the entire draft, including both gated gift paragraphs.
    vi.doMock("../lib/checkout", async () => ({
      ...await vi.importActual<typeof import("../lib/checkout")>("../lib/checkout"),
      SUBSCRIPTION_BILLING_READY: true,
    }));
    onTestFinished(() => vi.doUnmock("../lib/checkout"));
    vi.stubEnv("PLUS_ON_SALE", "1");
    vi.stubEnv("KEEPWISE_STUDY", "1"); // The full draft includes the study-only family course.
    vi.stubEnv("NEXT_PUBLIC_DATA_PROVIDER", "Supabase");
    vi.stubEnv("NEXT_PUBLIC_EMAIL_SENDER", "Resend");
    const { legalReady, canSell } = await import("../lib/legal");
    expect(legalReady()).toBe(true); expect(canSell()).toBe(true);
    const { gbpPence, expectedPence } = await import("../lib/pricing");
    const draft = readFileSync("docs/launch/KW-D2_TERMS_PRIVACY_REFUND_DRAFT.md", "utf8");
    for (const [path, start, end] of [
      ["../app/terms/page", "## Terms, in plain English", "## Privacy notice"],
      ["../app/privacy/page", "## Privacy notice, in plain English", "## Before this is published"],
    ]) {
      const Page = (await import(path)).default;
      const html = renderToStaticMarkup(await Page());
      expect(html).not.toContain("not yet in force.");
      expect(text(html)).toContain(companyDisclosure);
      let expected = draft.split(start)[1].split(end)[0]
        .replace(/\[TO CONFIRM AT BUILD:.*?\]/s, "").replace(/ \[Confirm.*?\]/gs, "")
        .split("**").join("").replace(/^-/gm, "");
      for (const [key, value] of Object.entries({
        // The drafts name the product Keepwise since 14 Nov (7786e97); the page still reads brand.name.
        "[NAME]": "Fixture Brand", "Keepwise": "Fixture Brand", "[LEGAL NAME]": "Fixture Seller Ltd", "[ADDRESS]": "1 Example Street, Test Town",
        "[COMPANY NUMBER]": "TEST0001", "[REGISTERED IN]": "Scotland", "[REGISTERED OFFICE]": "2 Example Lane, Test City",
        "[EMAIL]": "support@fixture.example", "[ICO NUMBER]": "FIXTURE-ICO", "[VAT LINE]": "Fixture VAT wording",
        "[HOSTING PROVIDER]": "Cloudflare", "[DATABASE AND SIGN-IN PROVIDER]": "Supabase",
        "[ACCOUNT TRANSFER]": "UK Addendum", "[EMAIL TRANSFER]": "UK Addendum for the mail provider", "[PAYMENT TRANSFER]": "UK Addendum",
        "[EMAIL SENDER]": "Resend", "[HOSTING DAYS]": "14", "[EMAIL DAYS]": "30", "[DATABASE DAYS]": "7", "[INBOX TRANSFER]": "UK Addendum for the inbox.",
        "[HOSTING TRANSFER]": "United States under the UK Extension to the EU-US Data Privacy Framework.", "£99": gbpPence(expectedPence("family-year")), "£11": gbpPence(expectedPence("family-month")), "£199": gbpPence(expectedPence("plus-year")),
      })) expected = expected.split(key).join(value);
      expect(text(html)).toContain(expected.replace(/\s+/g, " ").trim());
    }
  });

  it("defaults to England and Wales and Cloudflare, stays in draft while the other companies are unnamed, and omits optional VAT without blocking readiness", async () => {
    fixture();
    vi.stubEnv("NEXT_PUBLIC_REGISTERED_IN", undefined);
    for (const key of ["NEXT_PUBLIC_VAT_LINE", "NEXT_PUBLIC_HOSTING_PROVIDER", "NEXT_PUBLIC_DATA_PROVIDER", "NEXT_PUBLIC_EMAIL_SENDER"]) vi.stubEnv(key, "");
    const { legal, canSell } = await import("../lib/legal");
    expect(canSell()).toBe(true); expect(legal.vatLine).toBe("");
    const Page = (await import("../app/privacy/page")).default;
    const html = text(renderToStaticMarkup(await Page()));
    expect(html).toContain("registered in England and Wales under company number TEST0001");
    expect(html).not.toContain("VAT");
    expect(html).toContain("not yet in force");
    for (const name of ["our database and sign-in provider", "our email sender"]) expect(html).not.toContain(name);
    expect(html).not.toMatch(/visits|counted|TO CONFIRM|\[Confirm/);
  });

  it("has a section written for children, linkable at #children, that matches what the course and guides do", async () => {
    fixture();
    vi.stubEnv("KEEPWISE_STUDY", "1");
    const Page = (await import("../app/privacy/page")).default;
    const html = renderToStaticMarkup(await Page());
    expect(html).toContain('id="children"');
    const kids = text(html.split('id="children"')[1].split("</section>")[0]);
    for (const phrase of ["without an account", "We don't save them or send them anywhere", "Forget progress on this device",
      "Cloudflare", "same rights over your information", "Childline for free on 0800 1111"]) expect(kids).toContain(phrase);
    expect(text(html)).not.toContain("is for adults. We do not knowingly collect");
    expect(kids).toContain("You can leave the certificate blank"); expect(kids).not.toMatch(/never ask for/);
  });

  it("keeps the notice in draft, and marks retention and transfers provisional, until the provider checks are done", async () => {
    fixture(); verified.value = false;
    const Page = (await import("../app/privacy/page")).default;
    const html = text(renderToStaticMarkup(await Page()));
    expect(html).toContain("Draft. This notice is not yet in force.");
    expect(html).toContain("provisional until we have checked them with each provider");
    expect(html.match(/Provisional until checked:/g)).toHaveLength(2);
    verified.value = true; vi.resetModules();
    const checked = text(renderToStaticMarkup(await (await import("../app/privacy/page")).default()));
    expect(checked).not.toMatch(/Draft\.|[Pp]rovisional/);
  });

  it("keeps the privacy notice in draft while the ICO number alone is missing", async () => {
    fixture(); verified.value = true; vi.stubEnv("NEXT_PUBLIC_ICO_NUMBER", "");
    const html = text(renderToStaticMarkup(await (await import("../app/privacy/page")).default()));
    expect(html).toContain("Draft. This notice is not yet in force."); expect(html).not.toMatch(/[Pp]rovisional/);
  });

  async function checkout() {
    // Keep the seller checks independent of the New Year's Eve checkout pause.
    vi.useFakeTimers({ now: Date.parse("2026-12-13T12:00:00Z"), toFake: ["Date"] });
    vi.stubEnv("NODE_ENV", "production");
    account.session.mockResolvedValue({ status: "authenticated", user: { id: "adult", email: "adult@example.test" } });
    const Page = (await import("../app/checkout/[tier]/page")).default;
    return renderToStaticMarkup(await Page({ params: Promise.resolve({ tier: "system" }) }));
  }

  it.each(["NEXT_PUBLIC_LEGAL_NAME", "NEXT_PUBLIC_COMPANY_NUMBER", "NEXT_PUBLIC_REGISTERED_OFFICE"])(
    "hides the payment form even with test credentials when %s is missing", async setting => {
      fixture(); vi.stubEnv(setting, "");
      expect(await checkout()).not.toContain("<form");
    });

  it("shows the company details before the checkout form", async () => {
    fixture();
    const html = await checkout();
    expect(html).toContain('action="/api/billing/checkout"');
    expect(text(html.split("<form")[0])).toContain(`Seller: ${companyDisclosure}`);
  });
});

it("renders one native phone menu containing every shared launch link", () => {
  const html = renderToStaticMarkup(<SiteHeader />);
  const menu = html.match(/<details.*?<\/details>/s)?.[0] ?? "";
  expect(menu).toContain("<summary>Menu</summary>");
  for (const label of ["Home", "Pricing", "Library", "Free checklist", "Your account", "Emergency", "Start your check"]) expect(menu).toContain(`>${label}</a>`);
  expect(html.match(/<nav /g)).toHaveLength(1);
});

it("analytics touches no storage, network or third-party script when the event route is off", async () => {
  vi.stubEnv("NEXT_PUBLIC_PLAUSIBLE_DOMAIN", "fixture.example");
  const storage = { getItem: vi.fn(), setItem: vi.fn() };
  const fetch = vi.fn();
  vi.stubGlobal("sessionStorage", storage); vi.stubGlobal("fetch", fetch);
  const { isLaunchPath } = await import("../lib/launch");
  expect(isLaunchPath("/api/events")).toBe(false);
  const { Analytics } = await import("../components/Analytics");
  expect(Analytics()).toBeNull();
  expect(storage.getItem).not.toHaveBeenCalled(); expect(storage.setItem).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
});


it("keeps build notes off the public pages and lists the launch conditions the wording depends on", async () => {
  const Terms = (await import("../app/terms/page")).default;
  const Privacy = (await import("../app/privacy/page")).default;
  for (const html of [await Terms(), await Privacy()].map(page => text(renderToStaticMarkup(page)))) {
    expect(html).not.toMatch(/local candidate|rehearsal|not automated/i);
  }
  const draft = readFileSync("docs/launch/KW-D2_TERMS_PRIVACY_REFUND_DRAFT.md", "utf8");
  expect(draft).toContain("MEMBERSHIP_ACCESS_DAYS=365");
  expect(draft).toContain("(`/account/delete`) is not on the launch list");
});

it("holds the two deletion disclosures pending approval and renders the registered wording on approval", async ({ onTestFinished }) => {
  fixture();
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  const { claims } = await import("../content/claims/register.json");
  const ids = ["CLM-1000", "CLM-1001"];
  const copy = claims.filter(c => ids.includes(c.id));
  expect(copy).toHaveLength(2);
  const current = text((await notices()).privacy);
  for (const c of copy) expect(current.includes(c.wording)).toBe(c.status === "approved");
  vi.resetModules();
  const slim = (await import("../lib/trust/claims-slim.generated.json")).claims;
  vi.doMock("../lib/trust/claims-slim.generated.json", () => ({
    claims: slim.map(c => ids.includes(c.id) ? { ...c, status: "approved" } : c),
  }));
  onTestFinished(() => vi.doUnmock("../lib/trust/claims-slim.generated.json"));
  const approved = text((await notices()).privacy);
  for (const c of copy) expect(approved).toContain(c.wording);
});

describe("what the practice review asked the notice to say", () => {
  it("tells children we can see visits too, and says what happens to an address nobody signed in with", async () => {
    fixture();
    const { privacy } = await notices(), page = text(privacy);
    expect(page).toContain("We can look at a list of visits, which can show these addresses, for up to 14 days. It does not show us your name.");
    expect(page).toContain("If you ask for a sign-in code but never use it, we still hold the email address you typed. To have it deleted, email ");
    expect(page).toContain("We plan to delete these automatically after 24 months, but that is not running yet.");
    vi.stubEnv("RETENTION_JOB_SECRET", "x".repeat(32));
    vi.stubEnv("RETENTION_ERASE", "1");
    expect(text((await notices()).privacy)).toContain("If you don’t, it is deleted automatically after 24 months.");
    vi.stubEnv("KEEPWISE_RELEASE", "r0");
    expect(text((await notices()).privacy)).not.toContain("sign-in code");
  });

  it("stays in draft while a data agreement or a part's own date is missing", async () => {
    fixture();
    vi.resetModules();
    const { PRIVACY_VERIFICATION: record } = await import("../lib/privacy-verification");
    const [agreements, day] = [record.agreements, record.accountsCheckedOn];
    try {
      record.agreements = { ...agreements, supportInbox: null };
      vi.stubEnv("KEEPWISE_RELEASE", "r0");
      expect((await notices()).privacy).toContain("Draft privacy notice");
      Object.assign(record, { agreements, accountsCheckedOn: null });
      expect((await notices()).privacy).not.toContain("Draft");
      vi.stubEnv("KEEPWISE_RELEASE", "r0m");
      expect((await notices()).privacy).toContain("not yet in force");
    } finally { Object.assign(record, { agreements, accountsCheckedOn: day }); }
  });
});

describe("companies nobody has checked", () => {
  it("opens the free site's notice on its own checks, and keeps sign-in in draft until its checks are done", async () => {
    fixture();
    vi.resetModules();
    const { PRIVACY_VERIFICATION: record } = await import("../lib/privacy-verification");
    const later = { transfers: { ...record.transfers }, emailSenderRetentionDays: record.emailSenderRetentionDays,
      databaseRetentionDays: record.databaseRetentionDays, accountRetention: record.accountRetention, paymentRecordRetention: record.paymentRecordRetention };
    try {
      Object.assign(record, { emailSenderRetentionDays: null, databaseRetentionDays: null, accountRetention: null, paymentRecordRetention: null,
        transfers: { ...record.transfers, databaseAndSignIn: null, emailSender: null, stripe: null } });
      expect((await notices()).privacy).toContain("not yet in force");
      vi.stubEnv("KEEPWISE_RELEASE", "r0");
      expect((await notices()).privacy).not.toContain("Draft");
    } finally { Object.assign(record, later); }
  });

  it.each(["NEXT_PUBLIC_DATA_PROVIDER", "NEXT_PUBLIC_EMAIL_SENDER"])("keeps the sign-in notice in draft and unnamed when %s is another company or missing", async key => {
    for (const value of ["Other Company", ""]) {
      fixture();
      vi.stubEnv(key, value);
      vi.resetModules();
      const { privacy } = await notices();
      expect(privacy).toContain("not yet in force");
      expect(privacy).not.toMatch(/Other Company|our email sender|our database and sign-in provider/);
      // The free site's notice names neither, so it isn't held.
      vi.stubEnv("KEEPWISE_RELEASE", "r0");
      expect((await notices()).privacy).not.toContain("Draft privacy notice");
    }
  });
});

describe("what the notice says about complaints and messages", () => {
  it.each(["r0", "r1"])("tells people they can complain to us and to the ICO on %s", async release => {
    fixture();
    vi.stubEnv("KEEPWISE_RELEASE", release);
    const { privacy } = await notices();
    expect(privacy).toContain("you can complain to us");
    expect(privacy).toContain("within 30 days");
    expect(privacy).toContain("https://ico.org.uk/make-a-complaint/");
    expect(privacy).toContain("Zoho runs our inbox for us. UK Addendum for the inbox.");
  });
});
