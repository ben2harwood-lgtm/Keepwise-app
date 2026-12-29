// During the quiet opening nothing may offer a purchase: every buying route is closed (lib/holding.ts).
import React from "react";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { configureTestSales } from "./setup/legal-sales";

const request = vi.hoisted(() => ({ host: "keepwise.uk" as string | null, agent: "Safari", session: vi.fn(), purchase: vi.fn(), own: vi.fn(), standing: "none" }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ ...(request.host ? { host: request.host } : {}), "user-agent": request.agent }), cookies: async () => ({ get: () => undefined, getAll: () => [] }),
}));
vi.mock("../lib/auth/session", () => ({ getAdultSession: request.session }));
vi.mock("../lib/db", () => ({ getDb: () => ({}) }));
vi.mock("../lib/billing/account", () => ({ accountPurchases: async () => [] }));
vi.mock("../lib/billing/founding", async original => ({ ...await original<typeof import("../lib/billing/founding")>(), foundingEnds: async () => null }));
vi.mock("../lib/billing/standing", async original => ({
  ...await original<typeof import("../lib/billing/standing")>(), readOwnMembership: request.own,
  lockedMembership: async () => ({ standing: "none" }), purchaseDetails: async () => ({ standing: request.standing }),
}));
vi.mock("../lib/notices/waiting", () => ({ confirmationWaitingFor: async () => null, latestPurchaseCopyFor: request.purchase }));

import { LibraryLocked } from "../components/LibraryLocked";
import { renewalNotice } from "../components/RenewalNotice";
import { isLaunchPath } from "../lib/launch";
import { salesOpen } from "../lib/sales-open";
import { claimSignedOff } from "../lib/trust/claims";
import EmailsPage from "../app/library/emails/page";
import PlanPage from "../app/plan/page";
import { SUBSCRIPTION_BILLING_READY } from "../lib/account-release.mjs";
import { correctionsHeld } from "../lib/opening-holds";

// These tests are about the setting and the release. tests/opening-holds.test.ts covers corrections that still wait.
vi.mock("../lib/opening-holds", async original => ({ ...(await original<object>()), correctionsHeld: () => [], codeWordWaits: () => false, helpWaits: () => false }));

const user = { id: "adult", email: "adult@example.test", hasPaidPurchase: false, isCurrent: false, isAdmin: false };
const BUY = /href="\/(pricing|checkout|gift)|value="resume"|Keep my membership/;

beforeEach(() => {
  for (const key of ["KEEPWISE_PREVIEW", "KEEPWISE_STUDY", "LAUNCH_ALL", "SUPPORT_EMAIL", "APP_URL"]) vi.stubEnv(key, "");
  configureTestSales();
  vi.stubEnv("KEEPWISE_RELEASE", "r1"); vi.stubEnv("KEEPWISE_HOLDING", ""); vi.stubEnv("KEEPWISE_READY", "1");
  request.host = "keepwise.uk"; request.agent = "Safari";
  request.session.mockReset().mockResolvedValue({ status: "authenticated", user, expiresAt: Date.now() / 1000 + 600 });
  request.purchase.mockReset().mockResolvedValue(null);
  request.own.mockReset(); request.standing = "none";
});
afterEach(() => vi.unstubAllEnvs());

describe("whether anything may be offered", () => {
  it.each([
    ["the setting is missing", "keepwise.uk", "", false], ["the setting is mistyped", "keepwise.uk", "of", false],
    ["the page is forced on", "localhost:3000", "1", false], ["the site is open", "keepwise.test", "off", true],
    // Live buying opens in code once subscription billing is ready and no correction holds the opening (lib/opening-holds).
    ["live buying is still shut in code", "keepwise.uk", "off", SUBSCRIPTION_BILLING_READY && correctionsHeld().length === 0],
    ["it is a test build", "localhost:3000", "", true],
  ])("when %s", async (_, host, setting, open) => {
    request.host = host; vi.stubEnv("KEEPWISE_HOLDING", setting); vi.stubEnv("APP_URL", host === "localhost:3000" ? "" : `https://${host}`);
    expect(await salesOpen()).toBe(open);
  });
  it("stays closed for a request with no host on the live Worker", async () => {
    request.host = null;
    vi.stubEnv("APP_URL", "https://keepwise.uk");
    expect(await salesOpen()).toBe(false);
  });
  it("never opens sales a release has closed", async () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0m"); vi.stubEnv("KEEPWISE_HOLDING", "off");
    expect(await salesOpen()).toBe(false);
  });
});

describe.each([["closed", "", false], ["open", "off", true]])("with sales built in and the site %s", (_, setting, open) => {
  // Live buying is shut in code, so the open site here is a rehearsal's.
  beforeEach(() => { vi.stubEnv("KEEPWISE_HOLDING", setting); if (open) { request.host = "keepwise.test"; vi.stubEnv("APP_URL", "https://keepwise.test"); } });
  it("the locked library offers a purchase or an invitation code", async () => {
    const html = renderToStaticMarkup(await LibraryLocked({}));
    expect(BUY.test(html)).toBe(open);
    expect(html.includes('href="/founding"')).toBe(!open);
  });
  it("a stopped renewal can be restarted, or not", async () => {
    if (open) { request.host = "keepwise.test"; vi.stubEnv("APP_URL", "https://keepwise.test"); } // Test keys never sell on the live address.
    vi.resetModules(); // The seller's details are read when the file loads.
    const { renewalNotice } = await import("../components/RenewalNotice");
    request.own.mockResolvedValue({ sub: {}, state: { kind: "cancelling", source: "automatic", message: "It ends soon.", control: { value: "resume", label: "Keep my membership" } } });
    expect(renderToStaticMarkup(await renewalNotice(user)).includes("Keep my membership")).toBe(open);
    // The same check as the POST behind the button: no payments here, no link.
    request.host = "keepwise.uk";
    expect(renderToStaticMarkup(await renewalNotice(user))).not.toContain("Keep my membership");
  });
  it("an old subscription window links the account once: never again under the dashboard's own link", async () => {
    request.own.mockResolvedValue({ sub: null, state: { kind: "unpaid" } });
    const window = { ...user, hasSubscriptionWindow: true };
    expect(renderToStaticMarkup(await renewalNotice(window))).toContain("Go to your account");
    expect(await renewalNotice(window, { accountLinked: true })).toBeNull();
  });
  it("a failed renewal can always be ended", async () => {
    request.own.mockResolvedValue({ sub: {}, state: { kind: "past_due", source: "automatic", message: "Your renewal payment failed.", control: { value: "resume", label: "Keep my membership" } } });
    expect(renderToStaticMarkup(await renewalNotice(user))).toContain('<a href="/account">See your options</a>');
  });
  it("a gift near its end can be followed by a purchase, or not", async () => {
    request.own.mockResolvedValue({ sub: null, state: { kind: "unpaid" } });
    const html = renderToStaticMarkup(await renewalNotice({ ...user, viaGift: true, accessEndsAt: new Date(Date.now() + 86_400_000).toISOString() }));
    expect(html).toContain("Your gift covers library access");
    expect(BUY.test(html)).toBe(open);
  });
  it("the plan page follows it", async () => {
    const page = JSON.stringify(await PlanPage(), (key, value) => key === "_owner" ? undefined : value);
    expect(page).toContain(`"sales":${open}`);
  });
  it("your emails lists purchase emails when buying is open, and always for a buyer", async () => {
    const render = async () => renderToStaticMarkup(await EmailsPage({}));
    expect((await render()).includes("Monthly memberships only.")).toBe(open);
    request.purchase.mockResolvedValue({ invoice: "in_1" });
    const buyer = await render();
    expect(buyer).toContain("Monthly memberships only.");
    expect(buyer.includes("A confirmation of your household membership purchase")).toBe(claimSignedOff("CLM-400-017"));
    expect(buyer.includes("A refund request can be acknowledged before the money is returned.")).toBe(claimSignedOff("CLM-400-018"));
    expect(buyer).not.toContain("Buying is closed here");
  });
  it("your emails never tells a buyer there are no purchase emails, even if the confirmation can't be read", async () => {
    request.session.mockResolvedValue({ status: "authenticated", user: { ...user, hasPaidPurchase: true }, expiresAt: Date.now() / 1000 + 600 });
    const html = renderToStaticMarkup(await EmailsPage({}));
    expect(html).toContain("Monthly memberships only.");
    expect(html).not.toContain("Buying is closed here");
  });
  it("the terms and privacy notice say membership is on sale only when it is", async () => {
    request.session.mockResolvedValue({ status: "absent", user: null });
    if (open) { request.host = "keepwise.test"; vi.stubEnv("APP_URL", "https://keepwise.test"); } // Test keys never sell on the live address.
    vi.resetModules(); // The seller's details are read when the file loads.
    const { noticeDetails } = await import("../lib/legal");
    const { default: TermsPage } = await import("../app/terms/page");
    expect((await noticeDetails()).membership).toBe(open);
    const terms = renderToStaticMarkup(await TermsPage());
    expect(terms.includes("Membership at a glance")).toBe(open);
    expect(terms.includes("Checkout is closed.")).toBe(!open);
  });
});

it.each(["pending", "unavailable"])("a gift household whose own purchase is %s is not offered a second one (Astra roll-80 Q03 J01-1)", async standing => {
  vi.stubEnv("KEEPWISE_HOLDING", "off"); request.host = "keepwise.test"; vi.stubEnv("APP_URL", "https://keepwise.test");
  request.own.mockResolvedValue({ sub: null, state: { kind: "unpaid" } });
  const gift = async () => renderToStaticMarkup(await renewalNotice({ ...user, viaGift: true, accessEndsAt: new Date(Date.now() + 86_400_000).toISOString() }));
  expect(await gift()).toMatch(BUY);
  request.standing = standing;
  expect(await gift()).toContain("Your gift covers library access");
  expect(await gift()).not.toMatch(BUY);
});

it("the store apps are never sent an offer, or a word about buying, while buying is open on the website (Astra roll-46 Q04)", async () => {
  vi.stubEnv("KEEPWISE_HOLDING", "off"); request.host = "keepwise.test"; vi.stubEnv("APP_URL", "https://keepwise.test");
  request.own.mockResolvedValue({ sub: null, state: { kind: "unpaid" } });
  const soon = new Date(Date.now() + 86_400_000).toISOString();
  const pages = async () => [
    renderToStaticMarkup(await LibraryLocked({})),
    renderToStaticMarkup(await renewalNotice({ ...user, viaGift: true, accessEndsAt: soon })),
    JSON.stringify(await PlanPage(), (key, value) => key === "_owner" ? undefined : value),
  ];
  const [locked, gift, plan] = await pages();
  expect(locked).toMatch(BUY); expect(gift).toMatch(BUY); expect(plan).toContain('"sales":true');
  for (const agent of ["KeepWiseApp/1 (ios)", "KeepWiseApp/1 (android)"]) {
    request.agent = agent;
    const [locked, gift, plan] = await pages();
    expect(locked).toContain("999");
    expect(locked).toContain("Signed in as adult@example.test");
    expect(locked).not.toMatch(/data-kw-buy|data-buy=|href="\/(pricing|checkout|gift|founding)|bought/);
    expect(gift).toContain("Your gift covers library access");
    expect(gift).not.toMatch(BUY);
    expect(plan).toContain('"sales":false');
  }
});

/**
 * Built in advance, so they can't see the host. While KEEPWISE_RELEASE is r1 behind the holding page they still show a
 * buying link, which leads nowhere. docs/launch/CLOUDFLARE_HOSTING.md keeps the release at r0m until opening day.
 * Never add a page here that is rendered per request.
 */
const BUILT_IN_ADVANCE = ["app/checklist/page.tsx", "app/how-it-works/page.tsx", "app/page.tsx", "app/sample/page.tsx",
  "app/trust/page.tsx", "app/trust/report/page.tsx", "app/what-you-get/page.tsx"];
/** Shown on those pages too. The header's "Pricing" link is the same known gap, on every page. */
const SHARED = ["components/SiteHeader.tsx", "components/TrustNotes.tsx", "components/free-tools/WhatNext.tsx"];
/** Only on buying routes, which middleware closes to everyone (isSalesPath). */
const BUYING_ONLY = ["lib/plus-interest.ts"];
/** The helpers themselves, and code that refuses a purchase rather than offering one. */
const RULES = ["lib/release.ts", "lib/sales-open.ts", "lib/account-release.mjs", "middleware.ts", "lib/billing/available.ts", "lib/apple-iap/review.ts"];

/** Not on the launch list, so never served in a release. */
const NOT_SERVED = ["app/concierge/page.tsx"];
/** Kept, but no page shows it (app/start/page.tsx). */
const UNUSED = "components/StartSafetyCheck.tsx";

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  const path = join(dir, entry.name);
  return entry.isDirectory() ? files(path) : /\.(tsx?|mjs)$/.test(entry.name) && !/\.(test|generated)\./.test(entry.name) ? [path] : [];
});
const source = [...["app", "components", "lib", "features"].flatMap(files), "middleware.ts"]
  .map(path => ({ path, code: readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "") }));

describe("no page can decide on sales without the holding check", () => {
  it("uses the release alone only where the page is built in advance", () => {
    const found = source.filter(({ code }) => /\b(salesShown|isMembersNoCheckout)\b/.test(code)).map(({ path }) => path).sort();
    expect(found, "Use salesOpen() from lib/sales-open.ts").toEqual([...BUILT_IN_ADVANCE, ...SHARED, ...BUYING_ONLY, ...RULES].sort());
    for (const path of BUILT_IN_ADVANCE) {
      expect(source.find(file => file.path === path)!.code, path).not.toMatch(/force-dynamic|next\/headers|getAdultSession|getCurrentUser/);
    }
  });
  it("links to a buying page only from files that ask first, or are themselves closed", () => {
    const link = /["'`]\/(pricing|checkout|gift)\b(?!\/\[)|\bRENEWAL_PATH\b|\bbuyHref\b/;
    const linking = source.filter(({ path, code }) => /^(app|components|features)\//.test(path) && path.endsWith(".tsx") &&
      !/^app\/(pricing|checkout|gift)\//.test(path) && link.test(code));
    for (const path of NOT_SERVED) expect(isLaunchPath(path.replace(/^app|\/page\.tsx$/g, ""))).toBe(false);
    expect(source.filter(({ code }) => new RegExp(`from "[^"]*${UNUSED.replace(/^.*\/|\.tsx$/g, "")}"`).test(code))).toEqual([]);
    // Only for an adult who already holds a gift. That page keeps its refund open when sales are closed, and sells nothing then.
    const held = "app/account/delete/page.tsx";
    expect(source.find(({ path }) => path === held)!.code.replace(/href="\/gift"/g, "")).not.toMatch(link);
    for (const { path, code } of linking) if (![...NOT_SERVED, UNUSED, held].includes(path)) expect(code, path).toMatch(/\bsalesOpen\(|\bsalesShown\(|\bsales: boolean\b/);
  });
  it("asks on every request, never when the site is built", () => {
    const pages = source.filter(({ path, code }) => path.startsWith("app/") && /\b(salesOpen|noticeDetails|renewalNotice|LibraryLocked)\b/.test(code));
    expect(pages.length).toBeGreaterThan(5);
    const dynamic = (path: string): boolean => {
      const code = source.find(file => file.path === path)?.code ?? "";
      const folder = path.replace(/\/[^/]+$/, "");
      return code.includes('export const dynamic = "force-dynamic"') || (folder.includes("/") && dynamic(`${path.endsWith("page.tsx") ? folder : folder.replace(/\/[^/]+$/, "")}/layout.tsx`));
    };
    for (const { path } of pages) expect(dynamic(path), path).toBe(true);
  });
});
