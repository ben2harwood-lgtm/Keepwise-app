/** Payments open only where every part agrees: the set-up address, the address asked for, the seller and the sender. */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubSender } from "./helpers/sender-env";

const f = vi.hoisted(() => ({ host: null as string | null, approved: false, ready: false, seller: true, details: vi.fn(), session: vi.fn(), choices: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(f.host ? { host: f.host } : {}) }));
vi.mock("../lib/legal", async original => ({ ...await original<typeof import("../lib/legal")>(), canSell: () => f.seller }));
vi.mock("../lib/account-release.mjs", async original => ({ ...await original<typeof import("../lib/account-release.mjs")>(),
  get SUBSCRIPTION_BILLING_READY() { return f.ready; } }));
vi.mock("../lib/trust/claims", async original => ({ ...await original<typeof import("../lib/trust/claims")>(),
  claimSignedOff: (id: string) => id.startsWith("CLM-400-") ? f.approved : true }));
vi.mock("../lib/auth/session", () => ({ getAdultSession: f.session }));
vi.mock("../lib/db", () => ({ getDb: () => ({ from: () => ({ select: (column: string) => ({ eq: () => ({ maybeSingle: () => f.choices(column) }) }) }),
  rpc: async () => ({ error: null }) }) }));
vi.mock("../lib/billing/standing", async original => ({ ...await original<typeof import("../lib/billing/standing")>(), purchaseDetails: f.details }));
vi.mock("../components/SiteHeader", () => ({ SiteHeader: () => null }));
vi.mock("../components/SiteFooter", () => ({ SiteFooter: () => null }));
import CheckoutPage from "../app/checkout/[tier]/page";
import UnsubscribePage from "../app/emails/unsubscribe/page";
import { POST as unsubscribe } from "../app/api/notices/unsubscribe/route";
import { POST as buy } from "../app/api/billing/checkout/route";
import { POST as manage } from "../app/api/account/membership/route";
import { paymentsAvailable } from "../lib/billing/available";
import { unsubscribeQuery, type OptInKind } from "../lib/notices/tokens";
import { buyerTag, checkoutOpenNow, startNowWording } from "../lib/checkout";

// These tests are about sales. tests/opening-holds.test.ts covers corrections that still wait.
vi.mock("../lib/opening-holds", async original => ({ ...(await original<object>()), correctionsHeld: () => [], codeWordWaits: () => false, helpWaits: () => false }));

const CLOSED = "Checkout is closed. We plan to offer membership, but you cannot buy it here yet.";
const post = (route: typeof buy, path: string, body: Record<string, string>, host?: string) => route(new Request(`https://keepwise.test${path}`, {
  method: "POST", body: new URLSearchParams(body), headers: { origin: process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "https://keepwise.test", ...(host && { host }) } }));
const checkout = async (query: Record<string, string> = {}, tier = "system") =>
  renderToStaticMarkup(await CheckoutPage({ params: Promise.resolve({ tier }), searchParams: Promise.resolve(query) }));

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse("2026-12-28T12:00:00Z"), toFake: ["Date"] });
  f.host = "keepwise.test"; f.approved = false; f.ready = false;
  f.details.mockReset().mockResolvedValue({ standing: "none" });
  f.choices.mockReset().mockResolvedValue({ data: null, error: null });
  f.session.mockReset().mockImplementation(async () => ({ status: "authenticated", signedInAt: Math.floor(Date.now() / 1000), user: { id: "adult", email: "a@example.test" } }));
  for (const [key, value] of Object.entries({ APP_URL: "https://keepwise.test", BILLING_MODE: "test", STRIPE_SECRET_KEY: "sk_test_fixture",
    STRIPE_PRICE_SYSTEM: "price_year", STRIPE_WEBHOOK_SECRET: `whsec_${"f".repeat(40)}`, NOTICES_TOKEN_SECRET: "t".repeat(40) })) vi.stubEnv(key, value);
  stubSender();
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("no outside calls"); }));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("test keys", () => {
  it.each<[string, Record<string, string | undefined>, string | null]>([
    ["only the public setting names the live site", { APP_URL: undefined, NEXT_PUBLIC_APP_URL: "https://keepwise.uk" }, null],
    ["the live site is asked for on another set-up address", {}, "keepwise.uk"],
    ["the live site is asked for with a port and a final dot", {}, "KeepWise.uk.:443"],
    ["the www address is asked for", {}, "www.keepwise.uk"],
    ["the address is unknown", { APP_URL: "", NEXT_PUBLIC_APP_URL: "https://keepwise.test" }, "keepwise.test"],
    ["the address is not a plain origin", { APP_URL: "https://keepwise.test/shop" }, "keepwise.test"],
    ["there is no price to sell at", { STRIPE_PRICE_SYSTEM: "" }, "keepwise.test"],
    ["the sender is missing", { NOTICES_SENDER: "" }, "keepwise.test"],
  ])("take nothing when %s", async (_, env, host) => {
    for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
    f.host = host;
    expect(paymentsAvailable(host)).toBeNull();
    const html = await checkout();
    expect(html).toContain(CLOSED); expect(html).not.toContain("<form");
    const bought = await post(buy, "/api/billing/checkout", { tier: "system", plan: "family-year", interval: "year", start_now: startNowWording().version, buyer: buyerTag("system", { id: "adult", email: "a@example.test", hasPaidPurchase: false, isCurrent: false, isAdmin: false }) }, host ?? undefined);
    expect([403, 303]).toContain(bought.status);
    if (bought.status === 303) expect(bought.headers.get("location")).toBe("/checkout/system?refused=1");
    for (const action of ["pay", "upgrade", "resume"]) expect([403, 404]).toContain((await post(manage, "/api/account/membership", { action }, host ?? undefined)).status);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("work on another address, and always say no real money is taken", async () => {
    expect(paymentsAvailable("keepwise.test")).not.toBeNull();
    expect(await checkout()).toContain('action="/api/billing/checkout"');
    f.details.mockResolvedValue({ standing: "pending" });
    expect(await checkout()).toContain("Test mode. No real money is taken.");
    f.approved = true;
    expect(await checkout()).toContain("Test checkout. No real money has been taken.");
  });
});

describe("pay, resume and upgrade share one rule in every release", () => {
  const cases = ["r0", "r0m", "r1"].flatMap(release => [true, false].flatMap(holding => [true, false].flatMap(ready =>
    ["live", "test"].map(mode => [release, holding, ready, mode] as const))));
  it.each(cases)("%s, holding page %s, billing ready %s, %s keys", async (release, holding, ready, mode) => {
    vi.stubEnv("KEEPWISE_RELEASE", release); vi.stubEnv("KEEPWISE_HOLDING", holding ? "1" : "off"); vi.stubEnv("KEEPWISE_READY", "1"); vi.stubEnv("BILLING_MODE", mode);
    if (mode === "live") for (const [key, value] of Object.entries({ APP_URL: "https://keepwise.uk", STRIPE_SECRET_KEY: "sk_live_fixture" })) vi.stubEnv(key, value);
    f.ready = ready; f.host = mode === "live" ? "keepwise.uk" : "keepwise.test";
    // Real money also waits for the wording the law asks for in our emails.
    if (mode === "live") expect(paymentsAvailable(f.host)).toBeNull();
    f.approved = true;
    const open = release === "r1" && !holding && (mode === "test" || ready);
    expect(!!paymentsAvailable(f.host)).toBe(open);
    const send = async (action: string) => (await post(manage, "/api/account/membership", { action, quote: "q", start_now: "1" }, f.host!)).status;
    for (const action of ["pay", "resume", "upgrade"]) expect((await send(action)) !== 404, action).toBe(open);
    // Leaving never depends on sales being open.
    expect(await send("cancel")).not.toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("what checkout says", () => {
  it.each([false, true])("while closed (new words approved: %s)", async approved => {
    vi.stubEnv("BILLING_MODE", "off"); f.approved = approved;
    const html = await checkout({ refused: "1" });
    expect(html).toContain(CLOSED);
    expect(html.includes("No payment was taken through this page.")).toBe(approved);
    expect(html.includes("The library will open when we record delivery of your confirmation email, or when you confirm that you have saved your copy.")).toBe(approved);
    expect(html.includes("It will renew automatically at £99 a year unless you cancel.")).toBe(approved);
    expect(html.includes("to ask for a full refund of that payment.")).toBe(approved);
    expect(html.includes("You can ask for a full refund within 14 days of each payment.")).toBe(!approved);
    expect(html).not.toMatch(/It starts the day you pay|Nothing was charged|Get a full refund within/);
  });
  it("shows no price or plan detail while the seller's own details are missing (Astra R75 J01-4)", async () => {
    vi.stubEnv("BILLING_MODE", "off"); f.approved = true;
    try {
      f.seller = false;
      for (const tier of ["system", "stay-current"] as const) {
        const html = await checkout({}, tier);
        expect(html).toContain(CLOSED); expect(html).toContain('href="/start"');
        expect(html).not.toMatch(/£|renew automatically|extends your household|Choose your membership/);
      }
    } finally { f.seller = true; }
    expect(await checkout({})).toMatch(/£99/);
  });
  it.each([[30, false], [365, true]])("a one-off renewal gives its real length (%s days)", async (days, year) => {
    vi.stubEnv("BILLING_MODE", "off"); vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", String(days));
    expect((await checkout({}, "stay-current")).includes("One more year")).toBe(year);
    f.approved = true;
    expect(await checkout({}, "stay-current")).toContain(`extends your household membership by ${days} days. It does not renew automatically.`);
  });
  it.each(["", "start", "changed", "1"])("the year-end pause comes first, from 11.15pm exactly (refused=%s)", async refused => {
    vi.setSystemTime(new Date("2026-12-31T23:14:59.999Z")); expect(checkoutOpenNow()).toBe(true);
    vi.setSystemTime(new Date("2026-12-31T23:15:00Z")); expect(checkoutOpenNow()).toBe(false);
    f.approved = true;
    const html = await checkout(refused ? { refused } : {});
    expect(html).toContain("Checkout is paused. Please come back after midnight UK time. Nothing has been charged.");
    expect(html).not.toMatch(/<form|Today: you pay|tick the box/);
  });
});

describe("the unsubscribe page", () => {
  const user = "11111111-2222-4333-8444-555555555555";
  const link = (kind: OptInKind) => Object.fromEntries(new URLSearchParams(unsubscribeQuery(user, kind)!));
  const page = async (query: Record<string, string>) => renderToStaticMarkup(await UnsubscribePage({ searchParams: Promise.resolve(query) }));
  const UNSURE = "We couldn’t confirm whether these emails have stopped. Please check your email choices.";

  it.each(["checkin", "radar", "recheck"] as const)("says done only while the saved choice is off (%s)", async kind => {
    const sent = await post(unsubscribe, "/api/notices/unsubscribe", { from: "page", ...link(kind) });
    const back = Object.fromEntries(new URL(sent.headers.get("location")!, "https://keepwise.test").searchParams);
    expect(await page(back)).toContain("Done. You won’t get");
    expect(f.choices).toHaveBeenLastCalledWith(`${kind}_since`);
    // Turned on again, or unreadable: the same address no longer says so, and the button is back.
    for (const answer of [{ data: { [`${kind}_since`]: "2026-12-01T00:00:00Z" }, error: null }, { data: null, error: {} }]) {
      f.choices.mockResolvedValue(answer);
      for (f.approved of [false, true]) {
        const html = await page(back);
        expect(html).not.toContain("Done."); expect(html).toContain("<form");
        expect(html.includes(UNSURE)).toBe(f.approved);
      }
    }
  });
  it("never says done for a bare or altered address", async () => {
    for (const query of [{ state: "done-checkin" }, { state: "done" }, { state: "done", ...link("radar"), k: "checkin" }] as Record<string, string>[]) {
      f.approved = false; expect(await page(query)).not.toContain("Done."); expect(await page(query)).toContain("This link doesn’t work.");
      f.approved = true; expect(await page(query)).toContain(UNSURE);
    }
    expect(f.choices).not.toHaveBeenCalled();
  });
  it("adds the membership line only once it is approved", async () => {
    expect(await page(link("checkin"))).not.toContain("renew");
    f.approved = true;
    expect(await page(link("checkin"))).toContain("If you have a membership that renews automatically, this won’t cancel it or stop its renewal emails.");
  });
});
