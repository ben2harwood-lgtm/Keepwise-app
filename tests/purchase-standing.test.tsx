/** KW-A9: what a signed-in adult is told about their purchase, and when no checkout is offered. Fakes only, no network. */
import { stubSender } from "./helpers/sender-env";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { SupabaseClient } from "@supabase/supabase-js";

// Pages read an empty database here: no earlier checkout is open.
vi.mock("../lib/db", async () => { const { emptyDb } = await import("./helpers/empty-db"); return { getDb: () => emptyDb() }; });
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("../lib/legal", async importOriginal => ({ ...(await importOriginal<typeof import("../lib/legal")>()), canSell: () => true }));
vi.mock("../lib/auth/session", () => ({ getAdultSession: vi.fn(async () => ({ status: "authenticated", user: { id: "adult" } })) }));
vi.mock("../lib/billing/standing", async importOriginal => {
  const real = await importOriginal<typeof import("../lib/billing/standing")>();
  return { ...real, purchaseDetails: vi.fn(real.purchaseDetails) };
});
const signed = vi.hoisted(() => ({ yes: true, only: null as string[] | null }));
vi.mock("../lib/trust/claims", async original => ({ ...await original<typeof import("../lib/trust/claims")>(), claimSignedOff: (id: string) => signed.only ? signed.only.includes(id) : signed.yes }));
import { purchaseDetails, purchaseStanding, renewalUnderway, STANDING_WORDS, standingWords } from "../lib/billing/standing";
import { LibraryLockedView } from "../components/LibraryLocked";
import { salesShown } from "../lib/release";
import CheckoutPage from "../app/checkout/[tier]/page";
import { planNotice, RefundedHelp } from "../components/StandingNote";
import { FirstPhonePlanView } from "../components/FirstPhonePlan";
import { assemblePlan } from "../lib/first-phone/assemble";
import { publicFacts } from "../lib/first-phone/plan";

const INTENT = "12345678-1234-4234-8234-123456789abc";
const adult = { id: "adult-1", email: "adult@example.test", hasPaidPurchase: false, isCurrent: false, isAdmin: false };
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/\s+/g, " ");

function configure() {
  vi.stubEnv("BILLING_MODE", "test"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
  stubSender();
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_" + "f".repeat(40)); vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_fixture");
}
function fakes(rows: Record<string, unknown>[], session: Record<string, unknown> = {}, payment: Record<string, unknown> = {}, invoice: Record<string, unknown> = {}) {
  const eq2 = vi.fn(async () => ({ data: rows, error: null }));
  const db = { from: vi.fn(() => ({ select: vi.fn(() => ({ eq: vi.fn(() => ({ eq: eq2, data: [], error: null })) })) })) } as unknown as SupabaseClient;
  const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    expect(init?.method).toBe("GET"); expect(init?.body).toBeUndefined();
    if (String(input).includes("/invoices/")) return Response.json({ object: "invoice", id: "in_fixture", livemode: false, status: "open",
      billing_reason: "subscription_create", currency: "gbp", amount_due: 9900, amount_paid: 0,
      parent: { type: "subscription_details", subscription_details: { subscription: "sub_fixture" } },
      payments: { object: "list", has_more: false, data: [{ status: "open", payment: { type: "payment_intent", payment_intent: "pi_fixture" } }] }, ...invoice });
    return String(input).includes("/payment_intents/")
      ? Response.json({ object: "payment_intent", id: "pi_fixture", livemode: false, status: "processing", currency: "gbp", amount: 9900, amount_received: 0, ...payment })
      : Response.json({ object: "checkout.session", id: "cs_test_fixture", livemode: false, client_reference_id: INTENT,
        status: "complete", payment_status: "unpaid", payment_intent: "pi_fixture", ...session });
  });
  return { db, fetcher };
}
const bound = { id: INTENT, session_id: "cs_test_fixture", refunded: false, retired_at: null, paid_at: null };
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

describe("KW-A9 purchase standing (server side, read-only)", () => {
  it("member and nobody need no lookup", async () => {
    const { db, fetcher } = fakes([bound]);
    expect(await purchaseStanding({ ...adult, hasPaidPurchase: true }, db, fetcher)).toBe("member");
    expect(await purchaseStanding(null, db, fetcher)).toBe("none");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("a refunded purchase reads as refunded", async () => {
    configure(); const { db, fetcher } = fakes([{ ...bound, refunded: true }]);
    expect(await purchaseStanding(adult, db, fetcher)).toBe("refunded");
  });
  it("a delayed payment still processing reads as pending, in any browser", async () => {
    configure(); const { db, fetcher } = fakes([bound]);
    expect(await purchaseStanding(adult, db, fetcher)).toBe("pending");
  });
  it("paid at the provider but the notice not yet stored reads as confirming", async () => {
    configure(); const { db, fetcher } = fakes([bound], { payment_status: "paid" });
    expect(await purchaseStanding(adult, db, fetcher)).toBe("confirming");
  });
  it("a paid binding survives a provider outage before the invoice sets paid_at", async () => {
    configure();
    const subscription = { id: "s", intent_id: bound.id, user_id: adult.id, plan: "family-year", status: "incomplete",
      provider_subscription: "sub_first", access_starts: "2027-05-25", current_period_end: "2028-05-25" };
    const db = { from: (table: string) => ({ select: () => ({ eq: () => table === "billing_intents"
      ? { eq: () => ({ data: [bound] }) }
      : { data: table === "billing_subscriptions" ? [subscription] : [] } }) }) } as unknown as SupabaseClient;
    const offline = vi.fn(async () => { throw Error("offline"); });
    expect(await purchaseStanding(adult, db, offline)).toBe("waiting");
    expect(offline).not.toHaveBeenCalled();
  });
  it.each([
    ["an open checkout", { status: "open", payment_intent: null }, {}],
    ["a cancelled payment", {}, { status: "canceled" }],
  ])("%s reads as none, so checkout stays offered", async (_label, session, payment) => {
    configure(); const { db, fetcher } = fakes([bound], session, payment);
    expect(await purchaseStanding(adult, db, fetcher)).toBe("none");
  });
  // Checkout itself refuses a second session here, so no page may offer one or say nothing was charged.
  it("a failed payment that Stripe could still take is not called unpaid", async () => {
    configure(); const { db, fetcher } = fakes([bound], {}, { status: "requires_payment_method" });
    expect(await purchaseStanding(adult, db, fetcher)).toBe("unavailable");
  });
  // Stripe leaves payment_intent empty on a subscription checkout. The payment hangs off its first invoice.
  const subscribed = { mode: "subscription", payment_intent: null, subscription: "sub_fixture", invoice: "in_fixture" };
  it.each([
    ["still processing", "pending", {}, {}],
    ["paid a moment later", "confirming", {}, { status: "paid" }],
    ["failed", "unavailable", { status: "requires_payment_method" }, {}],
    ["cleared", "none", {}, { status: "void" }],
    ["cleared after some money arrived", "unavailable", {}, { status: "void", amount_paid: 100 }],
    ["not the first one", "unavailable", {}, { status: "void", billing_reason: "subscription_cycle" }],
    ["waiting for something we do not know", "unavailable", { status: "requires_action" }, {}],
    ["for another subscription", "unavailable", {}, { parent: { type: "subscription_details", subscription_details: { subscription: "sub_other" } } }],
  ])("a subscription checkout whose first bill is %s reads as %s", async (_label, standing, payment, invoice) => {
    configure(); const { db, fetcher } = fakes([bound], subscribed, payment, invoice);
    expect(await purchaseStanding(adult, db, fetcher)).toBe(standing);
  });
  it("a subscription checkout with no invoice to look at is not called unpaid", async () => {
    configure(); const { db, fetcher } = fakes([bound], { ...subscribed, invoice: null });
    expect(await purchaseStanding(adult, db, fetcher)).toBe("unavailable");
  });
  it.each([
    ["another adult's checkout", { client_reference_id: "other" }],
    ["a live object in test mode", { livemode: true }],
  ])("%s proves nothing, so no checkout is offered", async (_label, session) => {
    configure(); const { db, fetcher } = fakes([bound], session);
    expect(await purchaseStanding(adult, db, fetcher)).toBe("unavailable");
  });
  it("a failed read of our own records is not called unpaid", async () => {
    configure();
    const failed = (table: string) => ({ from: (name: string) => ({ select: () => ({ eq: () => name === "billing_intents"
      ? { eq: async () => name === table ? { data: null, error: {} } : { data: [], error: null } }
      : Promise.resolve(name === table ? { data: null, error: {} } : { data: [], error: null }) }) }) }) as unknown as SupabaseClient;
    for (const table of ["billing_subscriptions", "billing_intents"]) expect(await purchaseStanding(adult, failed(table)), table).toBe("unavailable");
    expect(await purchaseStanding(adult, failed("nothing"))).toBe("none");
  });
  it("no page offers a purchase while the payment can't be checked, and the words wait for approval", async () => {
    const WORDS = "We can’t check your payment just now. Please don’t pay again. Reload your account in a few minutes.";
    try {
      for (const only of [[], ["CLM-400-100"]]) {
        signed.only = only;
        configure(); vi.mocked(purchaseDetails).mockResolvedValueOnce({ standing: "unavailable" });
        for (const html of [
          renderToStaticMarkup(await CheckoutPage({ params: Promise.resolve({ tier: "system" }) })),
          renderToStaticMarkup(<LibraryLockedView sales email="adult@example.test" standing="unavailable" />),
          renderToStaticMarkup(await planNotice(adult, async () => "unavailable") as React.ReactElement),
        ]) {
          expect(html).toContain('href="/account"');
          expect(html).not.toMatch(/data-buy-box|action="\/api\/billing|href="\/checkout|no membership yet/);
          expect(text(html).includes(WORDS)).toBe(only.length === 1);
        }
      }
    } finally { signed.only = null; }
  });
  it("no bound checkout or a retired one read as none; no payment settings, no database or a provider error as unavailable", async () => {
    let { db, fetcher } = fakes([bound]);
    expect(await purchaseStanding(adult, db, fetcher)).toBe("unavailable"); // sent to pay, and Stripe can't be asked
    expect(await purchaseStanding(adult, null)).toBe("unavailable");
    configure();
    ({ db, fetcher } = fakes([{ ...bound, session_id: null }, { ...bound, retired_at: "2026-11-01T00:00:00Z" }]));
    expect(await purchaseStanding(adult, db, fetcher)).toBe("none");
    expect(fetcher).not.toHaveBeenCalled();
    ({ db } = fakes([bound]));
    expect(await purchaseStanding(adult, db, vi.fn(async () => { throw Error("offline"); }))).toBe("unavailable");
  });
});

describe("a one-off renewal already under way (roll-43 Q05 J01-1)", () => {
  const over = { ...adult, hasPaidPurchase: true, accessEndsAt: "2026-06-01T00:00:00Z" };
  it.each([
    ["paid", { payment_status: "paid" }, {}, "confirming"],
    ["processing", {}, {}, "pending"],
    ["failed but still open to payment", {}, { status: "requires_payment_method" }, "unavailable"],
  ] as const)("offers no second renewal while the first is %s", async (_, session, payment, standing) => {
    configure(); const { db, fetcher } = fakes([bound], session, payment);
    expect(await renewalUnderway(db, over, fetcher)).toBe(standing);
    const found = await purchaseDetails(over, db, fetcher);
    expect(found.standing).toBe(standing);
    expect(found.state?.kind).toBe(standing === "unavailable" ? "expired" : undefined);
  });
  it("offers it when nothing is open, and not when that can't be read", async () => {
    configure(); const { db, fetcher } = fakes([]);
    expect(await purchaseStanding(over, db, fetcher)).toBe("ended");
    expect(await renewalUnderway(null, over)).toBe("unavailable");
  });
});

describe("KW-A9 locked library: pending and confirming are told apart, with no buy button", () => {
  it("pending says when the library opens and offers no checkout", () => {
    const html = renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email="adult@example.test" standing="pending" />);
    expect(text(html)).toContain("The library opens once the payment has gone through and your confirmation has reached you.");
    expect(text(html)).not.toContain("reload in a moment");
    expect(html).not.toContain("data-buy-box"); expect(html).not.toContain('href="/checkout/');
  });
  it("confirming says reload in a moment and offers no checkout", () => {
    for (const returned of [true, false]) {
      const html = renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email="adult@example.test" standing="confirming" returned={returned} />);
      expect(text(html)).toContain(STANDING_WORDS.confirming);
      expect(html).toContain("We are confirming your payment.</h1>");
      expect(html).not.toContain("Members only");
      expect(html).not.toContain("data-buy-box");
    }
    expect(STANDING_WORDS.pending).not.toBe(STANDING_WORDS.confirming);
  });
  it("a return link alone claims no payment, warns against paying twice and shows no buy box", () => {
    const html = renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email="adult@example.test" returned />);
    expect(html).toContain("We haven’t confirmed a payment for this account.</h1>");
    expect(text(html)).toContain("If you have just paid, wait a moment and reload this page. Please don’t pay again.");
    expect(text(html)).not.toContain("We are confirming");
    expect(html).not.toContain("data-buy-box"); expect(html).not.toContain('href="/checkout/');
  });
  it("shows no new line until it is signed off, whatever the address says", () => {
    signed.yes = false;
    try {
      const NEW = ["We haven’t confirmed", "If you have just paid", "If you left without paying", "We are confirming your payment.</h1>", "We are confirming your membership.</h1>"];
      const view = (sales: boolean, over: object) => renderToStaticMarkup(<LibraryLockedView sales={sales} email="adult@example.test" {...over} />);
      for (const sales of [true, false]) for (const over of [{ returned: true }, { standing: "confirming" }, { standing: "waiting" }]) {
        const page = view(sales, over);
        for (const line of NEW) expect(page).not.toContain(line);
        expect(page).toContain("This is part of the household membership.</h1>");
      }
      // A return proves no payment. Until the words are approved it says neither that there is one nor that there isn't,
      // and offers no purchase.
      for (const sales of [true, false]) for (const standing of ["none", "closed", "ended"] as const) {
        const page = view(sales, { returned: true, standing, rejoin: true, endsAt: "2026-12-01T00:00:00Z" });
        expect(page).toContain('href="/account"');
        expect(page).not.toMatch(/We are confirming|no need to pay again|no membership yet|Nothing is being charged|data-buy-box|href="\/(checkout|pricing)/);
      }
    } finally { signed.yes = true; }
  });
  it.each([["003 alone", ["CLM-400-003"]], ["003 missing", ["CLM-400-007", "CLM-400-008", "CLM-400-009"]], ["009 missing", ["CLM-400-003", "CLM-400-007", "CLM-400-008"]]])(
    "shows none of the four linked lines when only some are signed off: %s", (_, only) => {
      signed.only = only;
      try {
        for (const sales of [true, false]) for (const over of [{ returned: true }, { standing: "confirming" as const }, { standing: "pending" as const }]) {
          const page = renderToStaticMarkup(<LibraryLockedView sales={sales} email="adult@example.test" {...over} />);
          for (const line of ["We haven’t confirmed", "If you have just paid", "If you left without paying", "We are confirming your payment.</h1>"]) expect(page).not.toContain(line);
        }
      } finally { signed.only = null; }
    });
  it("refunded offers no checkout; a signed-out visitor never sees a standing", () => {
    expect(renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email="adult@example.test" standing="refunded" />)).not.toContain("data-buy-box");
    const visitor = renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email={null} standing="pending" />);
    expect(visitor).toContain("data-buy-box"); expect(text(visitor)).not.toContain(STANDING_WORDS.pending);
  });
});

describe("until the pending payment words are approved", () => {
  const RECEIVED = "Payment received. Your membership is waiting for confirmation.";
  it.each([["confirming", RECEIVED], ["pending", null]] as const)("%s shows an approved true line or none, and no purchase", async (standing, line) => {
    signed.only = ["CLM-043"]; configure(); vi.stubEnv("STRIPE_PRICE_MEMBERSHIP", "price_more");
    try {
      const pages = [
        renderToStaticMarkup(<LibraryLockedView sales email="adult@example.test" standing={standing} returned />),
        renderToStaticMarkup(<>{await planNotice(adult, async () => standing)}</>),
      ];
      for (const tier of ["system", "stay-current"]) {
        vi.mocked(purchaseDetails).mockResolvedValueOnce({ standing });
        pages.push(renderToStaticMarkup(await CheckoutPage({ params: Promise.resolve({ tier }) })));
      }
      for (const page of pages) {
        expect(text(page)).not.toContain(STANDING_WORDS[standing]);
        expect(text(page)).not.toMatch(/We are confirming your payment|still being processed|no need to pay again/);
        expect(text(page).includes(RECEIVED)).toBe(line !== null);
        expect(page).not.toContain("data-buy-box"); expect(page).not.toMatch(/href="\/checkout\/|action="\/api\/billing\/checkout"/);
      }
    } finally { signed.only = null; }
  });
});

describe("KW-A9 checkout page: no second checkout, and refusals land on plain words with a way back", () => {
  it.each(["member", "refunded", "pending", "confirming"] as const)("%s: plain words, no continue button, a way back", async standing => {
    configure(); vi.mocked(purchaseDetails).mockResolvedValueOnce({ standing });
    const html = renderToStaticMarkup(await CheckoutPage({ params: Promise.resolve({ tier: "system" }) }));
    expect(text(html)).toContain(STANDING_WORDS[standing]);
    expect(html).not.toContain('action="/api/billing/checkout"');
    expect(html).toContain(standing === "member" ? 'href="/library/first-phone"' : 'href="/library"');
    expect(html).toContain('href="/"');
  });
  it("a renewal still being taken is not called ended", async () => {
    const message = "Your last paid period ended on 2 June 2027. We’re waiting for confirmation of your renewal payment.";
    configure(); vi.mocked(purchaseDetails).mockResolvedValueOnce({ standing: "closed", state: { kind: "expired", source: "automatic", control: null, message } });
    const html = renderToStaticMarkup(await CheckoutPage({ params: Promise.resolve({ tier: "system" }) }));
    expect(text(html)).toContain(message);
    expect(text(html)).not.toContain(STANDING_WORDS.closed);
    expect(html).not.toContain('action="/api/billing/checkout"');
  });
  it("a refused start says nothing was charged, keeps the continue button and the way back", async () => {
    configure();
    const html = renderToStaticMarkup(await CheckoutPage({ params: Promise.resolve({ tier: "system" }), searchParams: Promise.resolve({ refused: "1" }) }));
    expect(text(html)).toContain("We could not start checkout just now. Nothing was charged.");
    expect(html).toContain('action="/api/billing/checkout"'); expect(html).toContain('href="/pricing"');
  });
});

describe("a returning buyer whose new payment is not known (roll-43 Q05 J01-11)", () => {
  it.each(["closed", "ended"] as const)("%s never denies the earlier confirmed payment", standing => {
    const LINKED = ["CLM-400-003", "CLM-400-007", "CLM-400-008", "CLM-400-009"];
    try {
      for (const [only, heading] of [[LINKED, "This is part of the household membership."], [[...LINKED, "CLM-400-191"], "We haven’t confirmed a new payment for this account."]] as const) {
        signed.only = [...only];
        const html = renderToStaticMarkup(<LibraryLockedView sales email="adult@example.test" standing={standing} returned />);
        expect(html).toContain(`${heading}</h1>`); expect(html).not.toContain("We haven’t confirmed a payment for this account.");
      }
    } finally { signed.only = null; }
  });
});

describe("an ended membership while nothing can be bought (Astra R75 J01-3)", () => {
  it("is not told it can start again, and is once sales open", () => {
    expect(standingWords({ standing: "ended" }, false)).toBe("Your membership has ended.");
    expect(standingWords({ standing: "ended" }, true)).toBe(STANDING_WORDS.ended);
  });
});

describe("KW-STAGE-END: /plan, refunded next step and closed-sale wording", () => {
  const visitorPlan = assemblePlan(publicFacts, { ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: [] }, "2026-11-15");
  it.each(["refunded", "pending", "confirming"] as const)("N1: /plan for a %s adult shows the checkout page's words and no buy link", async standing => {
    const notice = await planNotice(adult, async () => standing);
    const html = renderToStaticMarkup(<FirstPhonePlanView sales plan={visitorPlan} isMember={false} notice={notice} />);
    expect(text(html)).toContain(STANDING_WORDS[standing]);
    expect(html).not.toContain("data-buy-box"); expect(html).not.toContain('href="/checkout/');
    const accountLink = html.match(/<a[^>]+href="([^"]+)"[^>]*>Go to your account<\/a>/);
    expect(accountLink?.[1]).toBe("/account");
  });
  it("N1: /plan keeps the buy box for a visitor or an adult with nothing under way, and asks nothing for a member", async () => {
    const lookup = vi.fn(async () => "none" as const);
    expect(await planNotice(null, lookup)).toBeNull();
    expect(await planNotice(adult, lookup)).toBeNull();
    expect(await planNotice({ ...adult, hasPaidPurchase: true }, lookup)).toBeNull();
    expect(renderToStaticMarkup(<FirstPhonePlanView sales plan={visitorPlan} isMember={false} notice={null} />)).toContain("data-buy-box");
  });
  it("N2: a refunded adult is given the support contact when it is set, and a plain line when it is not", () => {
    const set = renderToStaticMarkup(<RefundedHelp email="help@example.test" />);
    expect(set).toContain('href="mailto:help@example.test"'); expect(text(set)).toContain("To ask about it, email help@example.test");
    const unset = renderToStaticMarkup(<RefundedHelp email="to be confirmed" />);
    expect(unset).not.toContain("mailto:"); expect(unset).toContain('href="/terms"');
    expect(text(unset)).toContain("To ask about it, use the contact details in our terms");
  });
  it("N2: the locked library and the checkout page give a refunded adult that next step; other standings do not get it", async () => {
    expect(renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email="adult@example.test" standing="refunded" />)).toContain("data-refund-help");
    expect(renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email="adult@example.test" standing="pending" />)).not.toContain("data-refund-help");
    configure(); vi.mocked(purchaseDetails).mockResolvedValueOnce({ standing: "refunded" });
    expect(renderToStaticMarkup(await CheckoutPage({ params: Promise.resolve({ tier: "system" }) }))).toContain("data-refund-help");
    expect(renderToStaticMarkup(await planNotice(adult, async () => "refunded") as React.ReactElement)).toContain("data-refund-help");
  });
  it("N3: a refusal while checkout is not open does not say to try again in a few minutes", async () => {
    const html = renderToStaticMarkup(await CheckoutPage({ params: Promise.resolve({ tier: "system" }), searchParams: Promise.resolve({ refused: "1" }) })); // no payment settings
    expect(text(html)).toContain("Checkout is closed. We plan to offer membership, but you cannot buy it here yet.");
    expect(text(html)).not.toContain("Nothing was charged"); // Anyone can open this address, and the page has not looked at their payments.
    expect(text(html)).not.toContain("try again in a few minutes");
    expect(html).not.toContain('action="/api/billing/checkout"');
  });
});
