/** KW-A8D: membership expiry and renewal, behind MEMBERSHIP_ACCESS_DAYS. Fakes only, no network, no provider. */
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("../lib/legal", async importOriginal => ({ ...(await importOriginal<typeof import("../lib/legal")>()), canSell: () => true }));
const signedIn = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("../lib/auth/session", async importOriginal => ({
  ...(await importOriginal<typeof import("../lib/auth/session")>()),
  getAdultSession: vi.fn(async () => ({ status: "authenticated", expiresAt: Date.now() / 1000 + 600, user: signedIn.user })),
}));
import { resolveAdultSession, type SessionIo, type PurchaseAccessRow, type RenewalAccessRow } from "../lib/auth/session";
import { hasLibraryAccess, hasCurrentEntitlement, ownEndsAt, type AccessUser } from "../lib/access";
import { accessOpen, endDateWords, membershipAccessDays, membershipEndsAt, renewalOpen } from "../lib/membership";
import { databaseCheckoutIo, prepareCheckout, type CheckoutIo } from "../lib/checkout";
import { stripePriceId } from "../lib/billing/fulfilment";
import { purchaseStanding } from "../lib/billing/standing";
import { shouldServe } from "../lib/launch";
import { LibraryLocked, LibraryLockedView } from "../components/LibraryLocked";
import * as database from "../lib/db";
import CheckoutPage from "../app/checkout/[tier]/page";

const DAY = 86_400_000;
const NOW = Date.parse("2027-06-01T12:00:00.000Z");
const ago = (days: number) => new Date(NOW - days * DAY).toISOString();
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/\s+/g, " ");
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); vi.clearAllMocks(); });

/** The real session reader with fake rows: one paid base purchase and any renewals. */
async function adultWith(purchasedAt: string, renewals: RenewalAccessRow[] = []): Promise<AccessUser> {
  const purchases: PurchaseAccessRow[] = [{ user_id: "a1", tier: "system", status: "paid", updates_until: "2099-01-01", purchased_at: purchasedAt }];
  return sessionWith({ purchases, subscriptions: [], renewals });
}

async function sessionWith(rows: Awaited<ReturnType<SessionIo["accessRows"]>>): Promise<AccessUser> {
  const io: SessionIo = {
    verify: async () => ({ id: "subject", email: "adult@example.test" }),
    findAdult: async () => ({ id: "a1", auth_subject: "subject", email: "adult@example.test", is_admin: false }) as never,
    accessRows: async () => rows,
  };
  const token = ["e30", Buffer.from(JSON.stringify({ exp: Math.floor(NOW / 1000) + 600 })).toString("base64url"), "sig"].join(".");
  const session = await resolveAdultSession(token, io, NOW);
  if (session.status !== "authenticated") throw new Error(`session ${session.status}`);
  return session.user;
}

describe("KW-A8D the access period setting", () => {
  it("reads only a whole number of days; anything else means unset", () => {
    expect(membershipAccessDays(undefined)).toBeNull();
    for (const bad of ["", "0", "-5", "365.5", "abc", "12 months", "10000", "0365"]) expect(membershipAccessDays(bad), bad).toBeNull();
    expect(membershipAccessDays("365")).toBe(365);
    expect(membershipAccessDays("1")).toBe(1);
  });

  it("setting off: access never ends, however old the purchase, and nothing changes on the user", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    const user = await adultWith(ago(3650));
    expect(user).not.toHaveProperty("accessEndsAt");
    expect(hasLibraryAccess(user)).toBe(true);
    expect(hasCurrentEntitlement(user)).toBe(true);
    expect(membershipEndsAt([ago(3650)], null)).toBeNull();
    expect(renewalOpen(null, NOW)).toBe(false);
    expect(await purchaseStanding(user, null)).toBe("member");
  });

  it("setting on: access ends that many days after payment", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] }); vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "365");
    const recent = await adultWith(ago(10));
    expect(recent.accessEndsAt).toBe(new Date(NOW + 355 * DAY).toISOString());
    expect(hasLibraryAccess(recent)).toBe(true);
    const old = await adultWith(ago(400));
    expect(old.accessEndsAt).toBe(new Date(NOW - 35 * DAY).toISOString());
    expect(old.hasPaidPurchase).toBe(true); // still a past member: offered renewal, not a first purchase
    expect(hasLibraryAccess(old)).toBe(false);
    expect(hasCurrentEntitlement(old)).toBe(false);
    expect(old.isCurrent).toBe(false);
    expect(await purchaseStanding(old, null)).toBe("ended");
    // An unreadable payment time never grants open-ended access while the setting is on.
    expect(membershipEndsAt([null], 365)).toBe(new Date(0).toISOString());
  });

  it("renewing before the end runs on from the end", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] }); vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "365");
    // Base paid 350 days ago (ends in 15 days); renewed today, before the end.
    const user = await adultWith(ago(350), [{ user_id: "a1", paid_at: ago(0), refunded: false }]);
    expect(user.accessEndsAt).toBe(new Date(NOW + 15 * DAY + 365 * DAY).toISOString());
    expect(membershipEndsAt([ago(350), ago(0)], 365)).toBe(user.accessEndsAt);
  });

  it("renewing after the end runs from the day of payment", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] }); vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "365");
    const user = await adultWith(ago(500), [{ user_id: "a1", paid_at: ago(0), refunded: false }]);
    expect(user.accessEndsAt).toBe(new Date(NOW + 365 * DAY).toISOString());
    expect(hasLibraryAccess(user)).toBe(true);
  });

  it("a refunded renewal, an unpaid one or another adult's adds no time", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] }); vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "365");
    const user = await adultWith(ago(400), [
      { user_id: "a1", paid_at: ago(1), refunded: true }, { user_id: "a1", paid_at: null, refunded: false },
      { user_id: "someone-else", paid_at: ago(1), refunded: false }]);
    expect(hasLibraryAccess(user)).toBe(false);
  });

  it("renewal opens 30 days before the end and stays open after it", () => {
    const end = (days: number) => new Date(NOW + days * DAY).toISOString();
    expect(renewalOpen(end(31), NOW)).toBe(false);
    expect(renewalOpen(end(30), NOW)).toBe(true);
    expect(renewalOpen(end(-100), NOW)).toBe(true);
    expect(accessOpen(end(1), NOW)).toBe(true);
    expect(accessOpen(end(-1), NOW)).toBe(false);
    expect(accessOpen(undefined, NOW)).toBe(true);
    expect(endDateWords("2027-11-15T10:00:00.000Z")).toBe("15 November 2027");
  });
});

const nearEnd = { access_starts: ago(360), access_ends: ago(-5) };
const coveredAfterExpiry = { membership: { access_starts: ago(370), access_ends: ago(5) }, household: nearEnd };

describe("KW-A8D renewal checkout", () => {
  const member = { id: "a1", email: "adult@example.test", hasPaidPurchase: true, isCurrent: true, isAdmin: false };
  function io(user: AccessUser): CheckoutIo {
    return { adult: vi.fn(async () => user),
      createIntent: vi.fn(async (_id, tier) => ({ id: "intent", tier, plan: tier === "system" ? "family-year" as const : null, amountPence: 9900, currency: "GBP" as const, priceId: "price_system", sessionId: null, createdAt: new Date().toISOString() })),
      createSession: vi.fn(async (intent) => ({ id: "cs_test_fixture", url: "https://checkout.stripe.com/c/pay/cs_test_fixture", intentId: intent.id, tier: intent.tier, amountPence: intent.amountPence, currency: intent.currency })),
      bindSession: vi.fn(async () => {}), noteStartNow: vi.fn(async () => {}),
    };
  }
  const gift = { ...nearEnd, via_gift: true };
  it.each([
    ["an annual subscription", { membership: nearEnd }],
    ["a subscription outlasted by a gift", { membership: { ...gift, subscription_ends: ago(-2) } }],
    ["a lapsed subscription under household cover", coveredAfterExpiry],
  ] as const)("refuses a manual payment for %s before creating an intent", async (_, windows) => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "365");
    const store = io(await sessionWith({ purchases: [], subscriptions: [], ...windows }));
    await expect(prepareCheckout("stay-current", store)).rejects.toThrow("checkout_denied");
    expect(store.createIntent).not.toHaveBeenCalled();
  });

  it("lets a gift-only recipient start a first purchase five days before expiry, without offering manual renewal", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "365");
    const user = await sessionWith({ purchases: [], subscriptions: [], membership: gift });
    expect(hasLibraryAccess(user)).toBe(true);
    expect(hasCurrentEntitlement(user)).toBe(true);
    expect(await purchaseStanding(user, null)).toBe("none");
    expect(user.hasPaidPurchase).toBe(false);
    expect(ownEndsAt(user)).toBeNull();
    const store = io(user);
    await expect(prepareCheckout("stay-current", store)).rejects.toThrow("checkout_denied");
    expect(store.createIntent).not.toHaveBeenCalled();
    await expect(prepareCheckout("system", store)).resolves.toContain("https://checkout.stripe.com/");
    expect(store.createIntent).toHaveBeenCalledWith(user.id, "system", "family-year");
  });

  it("still blocks a duplicate purchase when a gift outlasts the paid subscription", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    const membership = { ...gift, subscription_ends: ago(-2) };
    const user = await sessionWith({ purchases: [], subscriptions: [], membership });
    expect(await purchaseStanding(user, null)).toBe("member");
    const store = io(user);
    await expect(prepareCheckout("system", store)).rejects.toThrow("checkout_denied");
    expect(store.createIntent).not.toHaveBeenCalled();
    expect(user.accessEndsAt).toBe(gift.access_ends);
    expect(ownEndsAt(user)).toBe(membership.subscription_ends);
  });

  it("with the setting on, renewal is refused while the end is more than 30 days away, and offered within 30 days or after", async () => {
    vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "365");
    const far = io({ ...member, accessEndsAt: new Date(Date.now() + 60 * DAY).toISOString() });
    await expect(prepareCheckout("stay-current", far)).rejects.toThrow("checkout_denied");
    expect(far.createIntent).not.toHaveBeenCalled();
    for (const days of [20, -20]) {
      const near = io({ ...member, accessEndsAt: new Date(Date.now() + days * DAY).toISOString() });
      expect(await prepareCheckout("stay-current", near)).toContain("https://checkout.stripe.com/");
    }
    // A first purchase is still refused to a past member, and renewal to someone who never paid.
    await expect(prepareCheckout("system", io({ ...member, accessEndsAt: new Date(Date.now() - DAY).toISOString() }))).rejects.toThrow("checkout_denied");
    await expect(prepareCheckout("stay-current", io({ ...member, hasPaidPurchase: false, accessEndsAt: null }))).rejects.toThrow("checkout_denied");
    // Household access: renewal reads the adult's OWN end date, never the household's later one.
    const covered = io({ ...member, viaHousehold: true, accessEndsAt: new Date(Date.now() + 200 * DAY).toISOString(),
      ownAccessEndsAt: new Date(Date.now() - 10 * DAY).toISOString() });
    expect(await prepareCheckout("stay-current", covered)).toContain("https://checkout.stripe.com/");
    const ownFar = io({ ...member, viaHousehold: true, accessEndsAt: new Date(Date.now() + 5 * DAY).toISOString(),
      ownAccessEndsAt: new Date(Date.now() + 90 * DAY).toISOString() });
    await expect(prepareCheckout("stay-current", ownFar)).rejects.toThrow("checkout_denied");
  });

  it("with the setting on, the renewal intent comes from kwa8d_create_renewal at the membership price", async () => {
    vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "365"); vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_system");
    expect(stripePriceId("stay-current")).toBe("price_system");
    vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "");
    expect(stripePriceId("stay-current")).toBeNull(); // setting off: unchanged, the dormant renewal price only
    vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "365");
    const row = { id: "12345678-1234-4234-8234-123456789abc", user_id: "a1", auth_subject: "subject", tier: "stay-current", amount_pence: 9900,
      currency: "GBP", price_id: "price_system", session_id: null, created_at: new Date().toISOString(), refunded: false, provider_context: null };
    const rpc = vi.fn(async (name: string) => {
      if (name === "kws_note_start_now") return { data: { noted: true }, error: null };
      return { data: name === "kwa8d_create_renewal" ? row : null, error: null };
    });
    const db = { rpc, from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { auth_subject: "subject" }, error: null }) }) }) }) } as unknown as SupabaseClient;
    const user = { ...member, accessEndsAt: new Date(Date.now() + 10 * DAY).toISOString() };
    const createSession: CheckoutIo["createSession"] = async (intent) => ({ id: "cs_test_fixture", url: "https://checkout.stripe.com/c/pay/cs_test_fixture",
      intentId: intent.id, tier: intent.tier, amountPence: intent.amountPence, currency: intent.currency });
    await prepareCheckout("stay-current", databaseCheckoutIo(db, user, createSession, "price_system"));
    expect(rpc).toHaveBeenCalledWith("kwa8d_create_renewal", { context_digest: null, subject: "subject", provider_price: "price_system", amount: 9900 });
    expect(rpc).toHaveBeenCalledWith("kw005_bind_session", { intent: row.id, provider_session: "cs_test_fixture" });
  });

  it("the renewal checkout page is served only while the setting is on", () => {
    expect(shouldServe("/checkout/stay-current", undefined)).toBe(false);
    expect(shouldServe("/checkout/stay-current", undefined, false)).toBe(false);
    expect(shouldServe("/checkout/stay-current", undefined, true)).toBe(true);
    expect(shouldServe("/checkout/stay-current/", undefined, true)).toBe(true);
    expect(shouldServe("/checkout/other", undefined, true)).toBe(false);
  });
});

describe("r0m locked library after the grant leaves the access window", () => {
  afterEach(() => { vi.restoreAllMocks(); });

  async function lockedPage(grant: { ends_at: string; revoked_at: string | null } | null) {
    vi.stubEnv("KEEPWISE_RELEASE", "r0m");
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    const user = await sessionWith({ purchases: [], subscriptions: [], membership: null });
    expect(hasLibraryAccess(user)).toBe(false);
    signedIn.user = user;
    const db = {
      from(table: string) {
        const query = {
          data: [], error: null, select: () => query,
          eq: (key: string, value: string) => table === "kw_founding_grants"
            ? { maybeSingle: async () => ({ data: key === "recipient_id" && value === user.id ? grant : null, error: null }) }
            : query,
        };
        return query;
      },
    };
    vi.spyOn(database, "getDb").mockReturnValue(db as unknown as SupabaseClient);
    return renderToStaticMarkup(await LibraryLocked());
  }

  it.each([
    { ends_at: ago(1), revoked_at: null },
    { ends_at: ago(-30), revoked_at: ago(1) },
  ])("shows the actual end of a redeemed grant without another invitation or payment offer (%o)", async grant => {
    const html = await lockedPage(grant);
    expect(text(html)).toContain("Your free year has ended.");
    expect(text(html)).toContain("It ended on 31 May 2027.");
    expect(text(html)).not.toMatch(/no membership yet|one payment|renew the membership/i);
    expect(html).not.toMatch(/\/founding|\/checkout|data-buy-box/);
  });

  it("still offers a code to an adult who has never redeemed one", async () => {
    const html = await lockedPage(null);
    expect(html).toContain('href="/founding"');
    expect(text(html)).not.toContain("Your free year has ended.");
  });
});

describe("KW-A8D page words", () => {
  function configure() {
    vi.stubEnv("BILLING_MODE", "test"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_" + "f".repeat(40)); vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_fixture");
  }
  const member = { id: "a1", email: "adult@example.test", hasPaidPurchase: true, isCurrent: true, isAdmin: false };
  const banned = /\b(safe|protected|verified|certified|guarantee|hurry|last chance|only \d+ days|days left|countdown)\b/i;

  it.each([
    ["stay-current", "an annual subscriber near renewal", { membership: nearEnd }],
    ["stay-current", "a covered adult", { household: nearEnd }],
    ["stay-current", "a covered adult with a lapsed subscription", coveredAfterExpiry],
    ["system", "a covered adult with a lapsed subscription", coveredAfterExpiry],
  ] as const)("/checkout/%s sends %s to their account instead of manual renewal", async (tier, _, windows) => {
    configure(); vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "365");
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    signedIn.user = await sessionWith({ purchases: [], subscriptions: [], ...windows });
    await expect(CheckoutPage({ params: Promise.resolve({ tier }) }))
      .rejects.toMatchObject({ digest: expect.stringContaining(";/account;") });
  });

  it("shows only the system checkout form for a gift-only recipient near expiry", async () => {
    configure(); vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "365");
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    signedIn.user = await sessionWith({ purchases: [], subscriptions: [],
      membership: { access_starts: ago(360), access_ends: ago(-5), via_gift: true } });
    const page = async (tier: string) => renderToStaticMarkup(await CheckoutPage({ params: Promise.resolve({ tier }) }));
    expect(await page("system")).toContain('name="tier" value="system"');
    expect(await page("stay-current")).not.toContain("<form");
  });

  it("an ended membership is told plainly, with the end date and a renewal link, and no buy box", () => {
    const html = renderToStaticMarkup(<LibraryLockedView email="adult@example.test" standing="ended" endsAt="2027-05-01T12:00:00.000Z" />);
    expect(text(html)).toContain("This account's membership has ended.");
    expect(text(html)).toContain("It ended on 1 May 2027.");
    expect(html).toContain('href="/checkout/stay-current"');
    expect(html).not.toContain("data-buy-box");
    expect(text(html)).not.toMatch(banned);
  });

  it("setting off: the renewal page offers nothing and shows no date", async () => {
    configure(); signedIn.user = member;
    const unset = renderToStaticMarkup(await CheckoutPage({ params: Promise.resolve({ tier: "stay-current" }) }));
    expect(text(unset)).toContain("Checkout is unavailable"); // no renewal price without the setting, as before
    vi.stubEnv("STRIPE_PRICE_MEMBERSHIP", "price_renewal"); // even with the dormant July renewal price set
    const priced = renderToStaticMarkup(await CheckoutPage({ params: Promise.resolve({ tier: "stay-current" }) }));
    expect(text(priced)).toContain("This membership does not end, so there is nothing to renew.");
    for (const html of [unset, priced]) {
      expect(html).not.toContain("<form");
      expect(text(html)).not.toMatch(/runs until|ended on/);
    }
  });

  it("setting on: the renewal page shows the end date, then offers checkout only within 30 days", async () => {
    configure(); vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "365");
    const end = new Date(Date.now() + 90 * DAY).toISOString();
    signedIn.user = { ...member, accessEndsAt: end };
    const closed = text(renderToStaticMarkup(await CheckoutPage({ params: Promise.resolve({ tier: "stay-current" }) })));
    expect(closed).toContain(`Your membership runs until ${endDateWords(end)}. Renewal opens 30 days before that date.`);
    const near = new Date(Date.now() + 10 * DAY).toISOString();
    signedIn.user = { ...member, accessEndsAt: near };
    const html = renderToStaticMarkup(await CheckoutPage({ params: Promise.resolve({ tier: "stay-current" }) }));
    expect(html).toContain('name="tier" value="stay-current"');
    expect(text(html)).toContain(`Your membership runs until ${endDateWords(near)}. The new period starts on that date.`);
    expect(text(html)).toContain("One more year of the same household membership.");
    for (const page of [closed, text(html)]) expect(page).not.toMatch(banned);
  });

  it("a past member who opens the first-purchase checkout is sent to renewal, not told there is nothing to pay", async () => {
    configure(); vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "365");
    signedIn.user = { ...member, accessEndsAt: new Date(Date.now() - DAY).toISOString() };
    const html = renderToStaticMarkup(await CheckoutPage({ params: Promise.resolve({ tier: "system" }) }));
    expect(text(html)).toContain("This account's membership has ended.");
    expect(html).toContain('href="/checkout/stay-current"');
    expect(html).not.toContain("<form");
  });
});
