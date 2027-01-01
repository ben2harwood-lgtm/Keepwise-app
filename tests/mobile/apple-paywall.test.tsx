// A7-1: the iPhone purchase screen, its flag, its pending wording, the transaction stub, and the store guard.
import { readFileSync } from "node:fs";
import vm from "node:vm";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { claims } from "@/content/claims/register.json";
import { APPLE_PRODUCT_IDS, APPLE_TRANSACTION_PATH, accountToken, appleIapEnabled, isIosStoreApp } from "@/lib/apple-iap/config";
import { APPLE_START_PATH, APPLE_SUBSCRIPTIONS_URL } from "@/lib/apple-iap/paths";
import { APPLE_PAYWALL_COPY, APPLE_PAYWALL_GATED_COPY, applePaywallCopy, applePaywallGatedCopy, type ApplePaywallCopy } from "@/lib/apple-iap/copy";
import { STORE_APP_BLOCKED, isStoreAppBlockedPath } from "@/lib/store-app";
import { serve as middleware } from "../../middleware";
import { waitingUntouchedOrApproved } from "../helpers/switch-state";

const page = vi.hoisted(() => ({
  states: [] as unknown[], at: 0, cleanup: [] as (() => void)[], ua: "", session: { status: "absent", user: null } as unknown,
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "user-agent": page.ua }) }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NEXT_NOT_FOUND"); } }));
vi.mock("@/lib/auth/session", () => ({ getAdultSession: async () => page.session }));
// Run mount effects during render and show their state on the next render.
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: (initial: unknown) => {
    const at = page.at++;
    if (!(at in page.states)) page.states[at] = typeof initial === "function" ? initial() : initial;
    return [page.states[at], (value: unknown) => { page.states[at] = typeof value === "function" ? value(page.states[at]) : value; }];
  },
  useEffect: (effect: () => void | (() => void)) => {
    const cleanup = effect();
    if (cleanup) page.cleanup.push(cleanup);
  },
}));

const IOS = "Mozilla/5.0 (iPhone) Mobile KeepWiseApp/1 (ios)";
const ANDROID = "Mozilla/5.0 (Linux; Android 14) Mobile KeepWiseApp/1 (android)";
const WEB = "Mozilla/5.0 (iPhone) Mobile Safari";
const ACCOUNT = "0b0c6f3e-6a4b-4c1e-9f7a-2d3e4f5a6b7c";
const copy = Object.fromEntries(Object.entries(APPLE_PAYWALL_COPY).map(([k, v]) => [k, v.wording])) as ApplePaywallCopy;
// The gated lines as they are today (pending Ben: shown nowhere), and as they would be once approved.
const GATED_OFF = Object.fromEntries(Object.keys(APPLE_PAYWALL_GATED_COPY).map(k => [k, null])) as Record<keyof typeof APPLE_PAYWALL_GATED_COPY, string | null>;
/** Every line approved (by name and date), or still waiting: the two states these tests check. */
const PAYWALL_SIGNED = Object.values(APPLE_PAYWALL_COPY).every(({ id }) => claims.find((c) => c.id === id)?.status === "approved");
// Family Plus isn't on sale, so its placeholder keeps waiting when every other line has been approved.
const holdsPlaceNow = (wording: string) => wording.startsWith("PLACEHOLDER, NOT FOR RELEASE: ");
const GATED_SIGNED = Object.values(APPLE_PAYWALL_GATED_COPY).filter(({ wording }) => !holdsPlaceNow(wording)).every(({ id }) => claims.find((c) => c.id === id)?.status === "approved");
const GATED_ON = Object.fromEntries(Object.entries(APPLE_PAYWALL_GATED_COPY).map(([k, v]) => [k, v.wording])) as Record<keyof typeof APPLE_PAYWALL_GATED_COPY, string>;
const PRODUCTS = [
  { id: "uk.keepwise.family.yearly", displayName: "Family yearly", displayPrice: "£12.34 test", monthlyPrice: "£1.03 test", periodUnit: "year", periodValue: 1 },
  { id: "uk.keepwise.family.monthly", displayName: "Family monthly", displayPrice: "£5.67 test", periodUnit: "month", periodValue: 1 },
  { id: "uk.keepwise.familyplus.yearly", displayName: "Weekly", displayPrice: "£1.00", periodUnit: "week", periodValue: 1 },
];

function plugin() {
  return {
    products: vi.fn(async () => ({ products: PRODUCTS })),
    purchase: vi.fn(async (): Promise<{ status: string; signedTransaction?: string; sheetOpened?: boolean }> =>
      ({ status: "purchased-verified", signedTransaction: "jws.signed.tx" })),
    restore: vi.fn(async (): Promise<{ signedTransactions: string[]; unverified?: number }> => ({ signedTransactions: ["jws.restored"] })),
    unfinished: vi.fn(async (): Promise<{ signedTransactions: string[]; unverified: number; waiting?: { productId: string; account: string }[] }> =>
      ({ signedTransactions: [], unverified: 0 })),
    finish: vi.fn(async (_options: { signedTransaction: string }) => ({ finished: true })),
    manageSubscriptions: vi.fn(async () => {}),
    addListener: vi.fn(async (..._args: unknown[]): Promise<{ remove(): Promise<void> | void }> => ({ remove: async () => {} })),
  };
}

function stubDevice(userAgent: string, store: object | null) {
  const listeners = new Map<string, () => void>();
  const stored = new Map<string, string>();
  const window = {
    sessionStorage: { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => { stored.set(k, v); },
      removeItem: (k: string) => { stored.delete(k); } },
    Capacitor: { Plugins: store ? { AppleStore: store } : {} },
    location: { assign: vi.fn() },
    addEventListener: vi.fn((event: string, listener: () => void) => { listeners.set(event, listener); }),
    removeEventListener: vi.fn((event: string, _listener?: () => void) => { listeners.delete(event); }),
    fire: (event: string) => listeners.get(event)?.(),
  };
  vi.stubGlobal("navigator", { userAgent });
  vi.stubGlobal("window", window);
  return window;
}

async function render(node: React.ReactElement) {
  page.at = 0;
  renderToStaticMarkup(node); // mount
  await new Promise(resolve => setTimeout(resolve, 0));
  page.at = 0;
  return renderToStaticMarkup(node);
}

async function paywallPage() {
  const { default: Page } = await import("@/app/app/membership/page");
  return renderToStaticMarkup(await Page());
}

afterEach(() => {
  for (const cleanup of page.cleanup.splice(0)) cleanup();
  vi.useRealTimers();
  page.states = [];
  page.ua = "";
  page.session = { status: "absent", user: null };
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("is off unless KEEPWISE_APPLE_IAP=1, and stays off in study, LAUNCH_ALL and R0 builds", () => {
  vi.stubEnv("KEEPWISE_PREVIEW", "1");
  vi.stubEnv("KEEPWISE_APPLE_IAP", "");
  expect(appleIapEnabled()).toBe(false);
  vi.stubEnv("KEEPWISE_APPLE_IAP", "1");
  expect(appleIapEnabled()).toBe(true);
  vi.stubEnv("LAUNCH_ALL", "1");
  expect(appleIapEnabled()).toBe(false);
  vi.stubEnv("LAUNCH_ALL", "");
  vi.stubEnv("KEEPWISE_STUDY", "1");
  expect(appleIapEnabled()).toBe(false);
  vi.stubEnv("KEEPWISE_STUDY", "");
  for (const release of ["r0", "R0", " r0 "]) {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    expect(appleIapEnabled(), release).toBe(false);
  }
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  expect(appleIapEnabled()).toBe(true);
});

it("never on outside the preview site until Ben's switch in the code, whatever else is set", () => {
  vi.stubEnv("KEEPWISE_APPLE_IAP", "1");
  for (const release of ["", "r1"]) {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    vi.stubEnv("KEEPWISE_PREVIEW", "");
    expect(appleIapEnabled()).toBe(false);
    vi.stubEnv("KEEPWISE_PREVIEW", "1");
    expect(appleIapEnabled()).toBe(true);
  }
  expect(readFileSync("lib/apple-iap/config.ts", "utf8")).toMatch(/APPLE_SALES_READY \|\| isPreviewSite/);
});

it("knows the iPhone app only, and takes only a UUID account id as appAccountToken", () => {
  expect(isIosStoreApp(IOS)).toBe(true);
  for (const ua of [ANDROID, WEB, "", null]) expect(isIosStoreApp(ua)).toBe(false);
  expect(accountToken(ACCOUNT.toUpperCase())).toBe(ACCOUNT);
  for (const id of ["", "42", "user@example.com", null, undefined]) expect(accountToken(id)).toBeNull();
});

it("uses TODO-BEN placeholder product ids, matching the StoreKit test file, with test-only prices", () => {
  expect(readFileSync("lib/apple-iap/config.ts", "utf8")).toContain("TODO-BEN");
  const storekit = JSON.parse(readFileSync("mobile/ios/App/App/Products.storekit", "utf8"));
  const subs = storekit.subscriptionGroups.flatMap((g: { subscriptions: object[] }) => g.subscriptions);
  expect(storekit.subscriptionGroups).toHaveLength(1);
  expect(subs.map((s: { productID: string }) => s.productID).sort()).toEqual([...APPLE_PRODUCT_IDS].sort());
  for (const sub of subs) {
    expect(sub.referenceName).toMatch(/^TEST-ONLY /);
    expect(sub.introductoryOffer).toBeNull();
  }
  // No price is written into the screen or its config: StoreKit's displayPrice only.
  for (const file of ["components/apple/ApplePaywall.tsx", "components/apple/transactions.ts",
    "components/apple/AppleTransactionSync.tsx", "lib/apple-iap/config.ts", "lib/apple-iap/copy.ts", "app/app/membership/page.tsx"]) {
    expect(readFileSync(file, "utf8"), file).not.toMatch(/£|\bpence\b|from "[^"]*pricing"/);
  }
});

it("registers every line as pending and shows the screen's wording on the preview only until Ben approves", () => {
  for (const { id, wording } of Object.values(APPLE_PAYWALL_COPY)) {
    expect(id).toMatch(/^CLM-393-\d{3}$/);
    const entry = claims.filter(c => c.id === id);
    expect(entry).toHaveLength(1);
    expect(entry[0]).toMatchObject({ wording, status: PAYWALL_SIGNED ? "approved" : "pending-ben", sources: ["lib/apple-iap/copy.ts"] });
    expect(waitingUntouchedOrApproved(entry[0] as never), id).toBe(true);
  }
  vi.stubEnv("KEEPWISE_PREVIEW", "");
  // Waiting: only the preview shows it. Approved, every line by name and date: the live screen shows all of it.
  if (!PAYWALL_SIGNED) expect(applePaywallCopy()).toBeNull();
  else expect(applePaywallCopy()).toEqual(copy);
  vi.stubEnv("KEEPWISE_PREVIEW", "1");
  expect(applePaywallCopy()).toEqual(copy);
});

it("serves the screen only in the iPhone app with the flag on, never on Android, the web, or a live build with pending wording", async () => {
  vi.stubEnv("KEEPWISE_PREVIEW", "1");
  for (const [flag, ua] of [["", IOS], ["1", ANDROID], ["1", WEB]]) {
    vi.stubEnv("KEEPWISE_APPLE_IAP", flag);
    page.ua = ua;
    await expect(paywallPage()).rejects.toThrow("NEXT_NOT_FOUND");
  }
  vi.stubEnv("KEEPWISE_APPLE_IAP", "1");
  page.ua = IOS;
  stubDevice(IOS, null);
  const html = await paywallPage();
  // It asks StoreKit only for what the website sells too: no Family Plus until that is on sale.
  const ids = (tree: React.ReactNode) => flat(tree).find(e => "productIds" in e.props)?.props as { productIds?: string[] } | undefined;
  const { default: Page } = await import("@/app/app/membership/page");
  expect(ids(await Page())?.productIds).toEqual(["uk.keepwise.family.monthly", "uk.keepwise.family.yearly"]);
  vi.stubEnv("PLUS_ON_SALE", "1");
  expect(ids(await Page())?.productIds).toEqual(APPLE_PRODUCT_IDS);
  vi.stubEnv("PLUS_ON_SALE", "0");
  expect(html).toContain(copy.restore);
  expect(html).toContain(copy.manage);
  expect(html).toContain(copy.terms);
  expect(html).toContain('href="/terms"');
  expect(html).toContain('href="/privacy"');
  vi.stubEnv("KEEPWISE_PREVIEW", "");
  await expect(paywallPage()).rejects.toThrow("NEXT_NOT_FOUND");
});

it("middleware answers the screen only for the iPhone app with the flag on, uncached, and keeps the release gates", () => {
  const request = (ua: string) => middleware(new NextRequest("https://keepwise.uk/app/membership", { headers: { "user-agent": ua } }));
  vi.stubEnv("KEEPWISE_PREVIEW", "1");
  for (const ua of [IOS, ANDROID, WEB]) expect(request(ua).status).toBe(404);
  vi.stubEnv("KEEPWISE_APPLE_IAP", "1");
  expect(request(IOS).status).toBe(200);
  expect(request(IOS).headers.get("cache-control")).toBe("no-store");
  expect(request(IOS).headers.get("vary")).toContain("User-Agent");
  expect(request(IOS).headers.get("x-robots-tag")).toContain("noindex");
  for (const ua of [ANDROID, WEB]) expect(request(ua).status).toBe(404);
  // R0 (free site only) and the hold (no preview) both switch it off.
  vi.stubEnv("KEEPWISE_RELEASE", "r0");
  expect(request(IOS).status).toBe(404);
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("KEEPWISE_PREVIEW", "");
  // Outside the preview, before Ben's code switch for selling in the app, the in-app switch alone opens nothing. Apple's keys do, for
  // Restore and Manage: somebody may have paid before sales were switched off (roll-106 Q07 J01-1).
  expect(request(IOS).status).toBe(404);
  vi.stubEnv("KEEPWISE_APPLE_IAP", "");
  vi.stubEnv("APPLE_IAP_ENVIRONMENT", "Production");
  expect(request(IOS).status).toBe(200);
  for (const ua of [ANDROID, WEB]) expect(request(ua).status).toBe(404);
});

it.each([true, false])("roll-85 Q02 J01-1, roll-106 Q07 J01-1: no sales switch stops Restore and payment recovery (APPLE_SALES_READY %s)", async ready => {
  vi.resetModules();
  vi.doMock("@/lib/account-release.mjs", async original => ({ ...await original<typeof import("@/lib/account-release.mjs")>(), APPLE_SALES_READY: ready }));
  try {
    const { appleRecoveryOn } = await import("@/lib/apple-iap/review");
    vi.stubEnv("KEEPWISE_PREVIEW", "");
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    vi.stubEnv("KEEPWISE_APPLE_IAP", "1");
    expect(appleRecoveryOn()).toBe(ready);
    vi.stubEnv("KEEPWISE_APPLE_IAP", "");
    vi.stubEnv("APPLE_IAP_ENVIRONMENT", "");
    expect(appleRecoveryOn()).toBe(false);
    vi.stubEnv("APPLE_IAP_ENVIRONMENT", "Production");
    expect(appleRecoveryOn()).toBe(true);
    vi.stubEnv("KEEPWISE_RELEASE", "r0");
    expect(appleRecoveryOn()).toBe(false);
  } finally { vi.doUnmock("@/lib/account-release.mjs"); vi.resetModules(); }
});

it("with the flag on outside preview (after the hold), the screen opens in the iPhone app alone, by its own switches", async () => {
  vi.doMock("@/lib/apple-iap/config", async original => ({
    ...await original<typeof import("@/lib/apple-iap/config")>(), appleIapEnabled: () => true,
  }));
  vi.resetModules();
  const { serve: gated } = await import("../../middleware");
  const { isLaunchPath } = await import("@/lib/launch");
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("KEEPWISE_READY", "1"); // An unchecked build shows nobody but urgent help there (tests/opening-holds.test.ts).
  expect(isLaunchPath("/app/membership")).toBe(false); // Not a page of the website.
  const status = () => gated(new NextRequest("https://keepwise.uk/app/membership", { headers: { "user-agent": IOS, host: "keepwise.uk" } })).status;
  // The site is held closed, but selling in the app has been switched on, so somebody may have paid: the screen is served
  // for Restore and Manage, and the page offers no plans (roll-85 Q02 J01-1).
  expect(status()).toBe(200);
  vi.stubEnv("KEEPWISE_RELEASE", "r0m"); // Checkout held closed: the same, Restore and Manage only.
  expect(gated(new NextRequest("https://keepwise.uk/app/membership", { headers: { "user-agent": IOS } })).status).toBe(200);
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  expect(gated(new NextRequest("https://keepwise.uk/app/membership/x", { headers: { "user-agent": IOS } })).status).toBe(404);
  for (const ua of [ANDROID, WEB]) expect(gated(new NextRequest("https://keepwise.uk/app/membership", { headers: { "user-agent": ua } })).status).toBe(404);
  expect(gated(new NextRequest("https://keepwise.uk/app/membership", { headers: { "user-agent": IOS } })).status).toBe(200);
  vi.doUnmock("@/lib/apple-iap/config");
});

it("shows StoreKit's price and period, and buys only with the account id as appAccountToken", async () => {
  const { ApplePaywall } = await import("@/components/apple/ApplePaywall");
  const store = plugin();
  const fetch = vi.fn(async () => new Response(null, { status: 501 }));
  vi.stubGlobal("fetch", fetch);
  stubDevice(IOS, store);
  const html = await render(<ApplePaywall copy={copy} gated={GATED_OFF} productIds={APPLE_PRODUCT_IDS} signedIn accountHash={HASH} />);
  expect(store.products).toHaveBeenCalledWith({ ids: APPLE_PRODUCT_IDS });
  expect(html).toContain("£12.34 test");
  expect(html).toContain("£5.67 test");
  expect(html).not.toContain("Weekly"); // Only one-month and one-year plans.
  expect(html.indexOf("Family monthly")).toBeLessThan(html.indexOf("Family yearly")); // Config order.
  expect(html).toContain(copy.yearly);
  expect(html).toContain(copy.monthly);
  expect(html).toContain(copy.restore);
  expect(html).toContain(copy.manage);
  expect(html).not.toContain(copy.signIn);
  // No marker the store guard hides, so the screen is not stripped in the app.
  expect(html).not.toMatch(/data-kw-buy|data-buy|data-kw-store-price/);

  const { sendTransaction } = await import("@/components/apple/ApplePaywall");
  expect(await sendTransaction("jws.signed.tx")).toEqual({ kind: "retry" }); // The A7-1 stub's 501 records nothing.
  expect(fetch).toHaveBeenCalledWith(APPLE_TRANSACTION_PATH, expect.objectContaining({
    method: "POST", body: JSON.stringify({ signedTransaction: "jws.signed.tx", restore: false }),
  }));
  const source = readFileSync("components/apple/ApplePaywall.tsx", "utf8");
  expect(source).toMatch(/store\.purchase\(\{ productId, appAccountToken: start\.accountToken, account: start\.account,\s*\.\.\.\(start\.testShopOnly \? \{ testShopOnly: true \} : \{\}\) \}\)/);
  expect(source).toMatch(/^  async function buy\(product: StoreProduct\) \{[^{}]*\n    if \(!store \|\| !owner \|\| !signedIn \|\| busy \|\| owner\.sheet \|\| unresolved\(owner\)\) return;/m);
  expect(source).toMatch(/^  async function restore\(\) \{[^{}]*\n    if \(!store \|\| !owner \|\| !signedIn \|\| busy \|\| owner\.restoring \|\| owner\.sheet\) return;/m);
  // Finished only through the plugin's finish(), after a recorded answer for the signed-in account's hash.
  expect(readFileSync("components/apple/transactions.ts", "utf8").match(/store\.finish\(/g)).toHaveLength(1);
  expect(source).not.toMatch(/\.finish\(/);
  expect(source).not.toMatch(/\.finish\(/);
});

it("asks the person to sign in first and shows no buy button without an account", async () => {
  const { ApplePaywall } = await import("@/components/apple/ApplePaywall");
  const store = plugin();
  stubDevice(IOS, store);
  const html = await render(<ApplePaywall copy={copy} gated={GATED_OFF} productIds={APPLE_PRODUCT_IDS} signedIn={false} accountHash={null} />);
  expect(html).toContain(copy.signIn);
  expect(html).toContain("/sign-in?next=%2Fapp%2Fmembership");
  expect(html).not.toContain(`>${copy.subscribe}<`);
  expect(store.purchase).not.toHaveBeenCalled();
});

it("makes no StoreKit call on Android or in a browser", async () => {
  const { ApplePaywall, appleStore } = await import("@/components/apple/ApplePaywall");
  for (const ua of [ANDROID, WEB]) {
    page.states = [];
    const store = plugin();
    stubDevice(ua, store);
    expect(appleStore()).toBeNull();
    const html = await render(<ApplePaywall copy={copy} gated={GATED_OFF} productIds={APPLE_PRODUCT_IDS} signedIn accountHash={HASH} />);
    expect(html).toContain(copy.unavailable);
    expect(store.products).not.toHaveBeenCalled();
    expect(store.addListener).not.toHaveBeenCalled();
  }
});

it("the transaction route is closed until our server is set up with Apple's keys", async () => {
  const { POST } = await import("@/app/api/billing/apple/transaction/route");
  vi.stubEnv("KEEPWISE_APPLE_IAP", "1"); vi.stubEnv("KEEPWISE_PREVIEW", "1");
  expect((await POST(new Request("https://keepwise.uk" + APPLE_TRANSACTION_PATH, { method: "POST", headers: { "user-agent": IOS } }))).status).toBe(404);
});

it("middleware lets only the iPhone app POST to exactly the two Apple routes", () => {
  const send = (path: string, ua: string, method = "POST") =>
    middleware(new NextRequest("https://keepwise.uk" + path, { method, headers: { "user-agent": ua } })).status;
  vi.stubEnv("KEEPWISE_PREVIEW", "1");
  expect(send(APPLE_TRANSACTION_PATH, IOS)).toBe(200); // Flag off: people who have paid stay members. The route itself is 404 without Apple's keys.
  vi.stubEnv("KEEPWISE_APPLE_IAP", "1");
  expect(send(APPLE_TRANSACTION_PATH, IOS)).toBe(200);
  expect(send(APPLE_START_PATH, IOS)).toBe(200);
  for (const method of ["GET", "PUT"]) expect(send(APPLE_START_PATH, IOS, method), method).toBe(404);
  expect(send(APPLE_START_PATH, ANDROID)).toBe(404);
  const allowed = middleware(new NextRequest("https://keepwise.uk" + APPLE_TRANSACTION_PATH, { method: "POST", headers: { "user-agent": IOS } }));
  expect(allowed.headers.get("cache-control")).toBe("no-store");
  for (const method of ["GET", "HEAD", "PUT", "DELETE"]) expect(send(APPLE_TRANSACTION_PATH, IOS, method), method).toBe(404);
  expect(send(APPLE_TRANSACTION_PATH, ANDROID)).toBe(404);
  for (const path of [APPLE_TRANSACTION_PATH + "/", APPLE_TRANSACTION_PATH + "/x", "/api/billing/apple", "/api/billing/checkout",
    "/api/billing/gift", "/api/billing/apple/start/", "/api/billing/apple/other", "/checkout", "/pricing", "/gift"]) expect(send(path, IOS), path).toBe(404);
});

it("leaves the four web-buying guard layers unchanged", () => {
  // 1. The website's blocked routes (lib/store-app.ts), still refused to the app by middleware, flag on or off.
  expect([...STORE_APP_BLOCKED]).toEqual(["/pricing", "/gift", "/checkout", "/api/billing"]);
  expect(isStoreAppBlockedPath(APPLE_TRANSACTION_PATH)).toBe(true);
  vi.stubEnv("KEEPWISE_APPLE_IAP", "1");
  for (const path of ["/pricing", "/checkout", APPLE_TRANSACTION_PATH]) {
    expect(middleware(new NextRequest("https://keepwise.uk" + path, { headers: { "user-agent": IOS } })).status).toBe(404);
  }
  // 2 and 3. The iPhone and Android apps' native URL blocks.
  expect(readFileSync("mobile/ios/App/App/KeepWiseBridge.swift", "utf8"))
    .toContain('static let blockedPaths = ["/checkout", "/pricing", "/gift", "/api/billing"]');
  expect(readFileSync("mobile/android/app/src/main/java/uk/keepwise/app/StoreRules.java", "utf8")).toMatch(/api\/billing/);
  // 4. The injected store guard still hides buy markers and membership prices.
  const guard = require("../../mobile/www/store-guard.js") as { CSS: string; PRICE: RegExp };
  expect(guard.CSS).toContain("[data-kw-buy]");
  expect(guard.PRICE.test("£9.99 a month")).toBe(true);
});

// A tiny DOM for the rendered markup, enough for the real store guard (mobile/www/store-guard.js).
type Node = { nodeType: number; nodeValue?: string; tagName?: string; parentElement: El | null; textContent?: string };
type El = Node & { childNodes: Node[]; attrs: Map<string, string>; hasAttribute(k: string): boolean;
  toggleAttribute(k: string, on: boolean): void; closest(selector: string): El | null };
function parse(html: string): El {
  const make = (tagName: string, attrs: Map<string, string>, parent: El | null): El => ({
    nodeType: 1, tagName, attrs, childNodes: [], parentElement: parent,
    hasAttribute(k) { return this.attrs.has(k); },
    toggleAttribute(k, on) { if (on) this.attrs.set(k, ""); else this.attrs.delete(k); },
    closest(selector) {
      // Attribute selectors and lists of them, as the guard uses; a class selector matches a class attribute word.
      const parts = selector.split(",").map(part => part.trim());
      const matches = (el: El) => parts.some(part => part.startsWith(".")
        ? (el.attrs.get("class") ?? "").split(/\s+/).includes(part.slice(1)) : el.attrs.has(part.match(/^\[([\w-]+)\]$/)![1]));
      for (let at: El | null = this; at; at = at.parentElement) if (matches(at)) return at;
      return null;
    },
    get textContent() { return this.childNodes.map(c => c.nodeType === 3 ? c.nodeValue : (c as El).textContent).join(""); },
  });
  const root = make("BODY", new Map(), null);
  let at = root;
  for (const [, close, tag, rawAttrs, text] of html.matchAll(/<(\/?)(\w+)([^>]*)>|([^<]+)/g)) {
    if (text !== undefined) {
      at.childNodes.push({ nodeType: 3, nodeValue: text.replace(/&amp;/g, "&").replace(/&#x27;/g, "'"), parentElement: at });
    } else if (close) at = at.parentElement!;
    else {
      const attrs = new Map([...rawAttrs.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(([, k, v]) => [k, v ?? ""]));
      const child = make(tag.toUpperCase(), attrs, at);
      at.childNodes.push(child);
      if (!rawAttrs.trim().endsWith("/")) at = child;
    }
  }
  return root;
}

/** appleIAP: whether the app registered the StoreKit plugin (KWAppleIAP on), as Capacitor lists it for the page. */
function guarded(html: string, pathname: string, userAgent: string, appleIAP = true) {
  const body = parse(html);
  const all = (node: Node): Node[] => [node, ...((node as El).childNodes ?? []).flatMap(all)];
  const document = {
    body, documentElement: { classList: { contains: () => true, add() {} } }, getElementById: () => ({}),
    createTreeWalker(root: El, show: number) {
      const nodes = root.childNodes.flatMap(all).filter(node => show & (1 << (node.nodeType - 1)));
      return { nextNode: () => nodes.shift() };
    },
  };
  const Capacitor = { PluginHeaders: [{ name: "StoreRules" }, ...(appleIAP ? [{ name: "AppleStore" }] : [])] };
  const window = { navigator: { userAgent }, history: { pushState() {}, replaceState() {} }, addEventListener() {}, Capacitor };
  vm.runInNewContext(readFileSync("mobile/www/store-guard.js", "utf8"), {
    window, location: { pathname }, document, MutationObserver: class { observe() {} },
  });
  const hidden = (text: string) => all(body).some(node => node.nodeType === 1 && (node as El).attrs.has("data-kw-store-price") &&
    ((node as El).textContent ?? "").includes(text));
  return { hidden };
}

it("the real store guard keeps StoreKit's price visible only on the iPhone purchase screen", async () => {
  const { ApplePaywall } = await import("@/components/apple/ApplePaywall");
  const store = plugin();
  store.products.mockResolvedValue({ products: [
    { id: "uk.keepwise.family.yearly", displayName: "Family yearly", displayPrice: "£79.99 a year", periodUnit: "year", periodValue: 1 },
  ] });
  stubDevice(IOS, store);
  const html = await render(<ApplePaywall copy={copy} gated={GATED_OFF} productIds={APPLE_PRODUCT_IDS} signedIn accountHash={HASH} />);
  expect(html).toMatch(/<p id="[^"]+" class="kw-apple-price">£79\.99 a year<\/p>/);
  expect(html).toContain("data-kw-apple-paywall");
  expect(guarded(html, "/app/membership", IOS).hidden("£79.99 a year")).toBe(false);
  // A build with KWAppleIAP off has no StoreKit plugin, so the price stays hidden even there.
  expect(guarded(html, "/app/membership", IOS, false).hidden("£79.99 a year")).toBe(true);
  for (const path of ["/app/membership/", "/app/membershipx", "/terms", "/account", "/pricing"]) {
    expect(guarded(html, path, IOS).hidden("£79.99 a year"), path).toBe(true);
  }
  for (const ua of [ANDROID, WEB, "Mozilla/5.0 (ios)"]) expect(guarded(html, "/app/membership", ua).hidden("£79.99 a year"), ua).toBe(true);
  // Outside the screen's root, the same page and app still hide a membership price. Since Q03 J01-7 (merged with
  // the Apple subscriptions) the guard hides prices only inside something commercial, so the moved price sits in one.
  const outside = html.replace("data-kw-apple-paywall=\"\"", "data-kw-commercial=\"\"");
  expect(guarded(outside, "/app/membership", IOS).hidden("£79.99 a year")).toBe(true);
});

// roll-46 J01-1, J01-2, J01-3 (slots), J01-5 (client half), J01-6, J01-7, J01-9, J01-10, against membership's contract.
// The component is called as a plain function (hooks are mocked above), so its buttons' handlers can be pressed.
type Elem = React.ReactElement<{ children?: React.ReactNode; onClick?: () => void; disabled?: boolean }>;
const flat = (node: React.ReactNode): Elem[] => Array.isArray(node) ? node.flatMap(flat)
  : React.isValidElement(node) ? [node as Elem, ...flat((node as Elem).props.children)] : [];
const text = (node: React.ReactNode): string => Array.isArray(node) ? node.map(text).join("")
  : React.isValidElement(node) ? text((node as Elem).props.children) : typeof node === "string" ? node : "";
const settle = async () => { for (let i = 0; i < 6; i++) await new Promise(resolve => setImmediate(resolve)); };
const HASH = "0123456789abcdef";
const TOKEN = "6f1d2c3b-4a59-4e68-9d7c-8b6a5f4e3d2c";
type Reply = { status: number; body?: unknown };
const reply = ({ status, body = {} }: Reply) => ({ status, ok: status >= 200 && status < 300, json: async () => body });
const STARTED: Reply = { status: 200, body: { accountToken: TOKEN, account: HASH } };
const RECORDED: Reply = { status: 200, body: { recorded: true, access: "open", until: "2027-12-28", account: HASH } };
const OUTSTANDING: Reply = { status: 503, body: { error: "later" } };

/** A fake server for the two routes. Each answer can be changed during a test. */
function server(start: Reply = STARTED, transaction: Reply = RECORDED) {
  const answers = { start, transaction };
  const fetch = vi.fn(async (path: string, _init?: RequestInit) =>
    reply(path === APPLE_START_PATH ? answers.start : path === APPLE_TRANSACTION_PATH ? answers.transaction : { status: 404 }));
  vi.stubGlobal("fetch", fetch);
  const sent = () => fetch.mock.calls.filter(([path]) => path === APPLE_TRANSACTION_PATH)
    .map(([, init]) => JSON.parse(String(init?.body)) as { signedTransaction: string; restore: boolean });
  return { fetch, answers, sent };
}

// The preview site shows the buy buttons with the J01-2 and J01-3 slots still empty; live builds need them filled.
const STATUS = 1; // The screen's second piece of state.
let label0 = 0; // Each held purchase its own, because a delivery still retrying is shared.
async function screen(store: ReturnType<typeof plugin>, { signedIn = true, gated = GATED_OFF as object, accountHash = null as string | null,
  preview = true, reviewer = false } = {}) {
  vi.stubEnv("KEEPWISE_PREVIEW", preview ? "1" : "");
  const { ApplePaywall } = await import("@/components/apple/ApplePaywall");
  const props = { copy, gated: gated as typeof GATED_OFF, productIds: APPLE_PRODUCT_IDS, signedIn, accountHash, reviewer };
  page.at = 0;
  ApplePaywall(props); // mount
  await settle();
  return () => {
    page.at = 0;
    const tree = ApplePaywall(props);
    return { html: renderToStaticMarkup(tree), button: (label: string) => flat(tree).find(e => e.type === "button" && text(e) === label) };
  };
}

async function buyFirst(view: Awaited<ReturnType<typeof screen>>) {
  view().button(copy.subscribe)!.props.onClick!();
  await settle();
  return view();
}

it("J01-5: asks the server before Apple's sheet, buys with its token, finishes only once recorded for this account", async () => {
  const store = plugin();
  const window = stubDevice(IOS, store);
  const { fetch, sent } = server();
  const view = await screen(store);
  await buyFirst(view);
  expect(fetch.mock.calls[0][0]).toBe(APPLE_START_PATH);
  expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({ productId: "uk.keepwise.family.monthly", attempt: expect.stringMatching(/^[0-9a-f-]{36}$/), account: null });
  expect(store.purchase).toHaveBeenCalledWith({ productId: "uk.keepwise.family.monthly", appAccountToken: TOKEN, account: HASH });
  expect(sent()).toEqual([{ signedTransaction: "jws.signed.tx", restore: false, account: HASH }]);
  expect(store.finish).toHaveBeenCalledWith({ signedTransaction: "jws.signed.tx" });
  expect(window.location.assign).toHaveBeenCalledWith("/account");
});

it("sends the app's signed record with the start request only for Apple's reviewer, and buys without it when there is none", async () => {
  const body = (fetch: ReturnType<typeof server>["fetch"]) => JSON.parse(String(fetch.mock.calls[0][1]?.body));
  type WithRecord = ReturnType<typeof plugin> & { appTransaction?: () => Promise<{ appTransaction?: string }> };
  // Given: the record goes with the product, as the app really sends it.
  let store: WithRecord = plugin();
  store.appTransaction = vi.fn(async () => ({ appTransaction: "app.signed.record" }));
  stubDevice(IOS, store);
  let fake = server();
  await buyFirst(await screen(store, { reviewer: true }));
  expect(body(fake.fetch)).toEqual({ productId: "uk.keepwise.family.monthly", attempt: expect.stringMatching(/^[0-9a-f-]{36}$/), account: null, appTransaction: "app.signed.record" });
  expect(store.purchase).toHaveBeenCalledTimes(1);
  // A family's own purchase never sends it, as the privacy notice says (CLM-1227-047; roll-102 Q07 W1.1).
  page.states = [];
  store = plugin(); store.appTransaction = vi.fn(async () => ({ appTransaction: "app.signed.record" }));
  stubDevice(IOS, store); fake = server();
  await buyFirst(await screen(store));
  expect(body(fake.fetch)).toEqual({ productId: "uk.keepwise.family.monthly", attempt: expect.stringMatching(/^[0-9a-f-]{36}$/), account: null });
  expect(store.appTransaction).not.toHaveBeenCalled();
  // Not given (none, empty, refused, an older app without the method): left out, and the purchase goes ahead.
  const answers: (undefined | (() => Promise<{ appTransaction?: string }>))[] = [async () => ({}), async () => ({ appTransaction: "" }),
    async () => { throw new Error("Unavailable"); }, undefined];
  for (const answer of answers) {
    page.states = [];
    store = plugin();
    if (answer) store.appTransaction = vi.fn(answer);
    stubDevice(IOS, store);
    fake = server();
    await buyFirst(await screen(store, { reviewer: true }));
    expect(body(fake.fetch), String(answer)).toEqual({ productId: "uk.keepwise.family.monthly", attempt: expect.stringMatching(/^[0-9a-f-]{36}$/), account: null });
    expect(store.purchase, String(answer)).toHaveBeenCalledWith({ productId: "uk.keepwise.family.monthly", appAccountToken: TOKEN, account: HASH });
  }
  // StoreKit never answers: the request goes without it after a short wait.
  const { startPurchase, APP_RECORD_WAIT_MS } = await import("@/components/apple/transactions");
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  store = plugin();
  store.appTransaction = vi.fn(() => new Promise<never>(() => undefined));
  fake = server();
  const started = startPurchase("uk.keepwise.family.monthly", TOKEN, null, store as never);
  await vi.advanceTimersByTimeAsync(APP_RECORD_WAIT_MS);
  expect(await started).toEqual({ kind: "go", accountToken: TOKEN, account: HASH });
  expect(body(fake.fetch)).toEqual({ productId: "uk.keepwise.family.monthly", attempt: TOKEN, account: null });
  vi.useRealTimers();
  // Roll-85 Q03 J01-5: the reviewer's start answer asks the phone to check for Apple's test shop; anything but true is ignored.
  for (const [flag, kept] of [[true, true], ["true", false], [1, false]] as const) {
    store = plugin();
    server({ status: 200, body: { accountToken: TOKEN, account: HASH, testShopOnly: flag } });
    expect(await startPurchase("uk.keepwise.family.monthly", TOKEN, null, store as never), String(flag))
      .toEqual(kept ? { kind: "go", accountToken: TOKEN, account: HASH, testShopOnly: true } : { kind: "go", accountToken: TOKEN, account: HASH });
  }
});

it("opened again while an earlier purchase is still waiting, it shows that and never a buy button", async () => {
  const store = plugin(); stubDevice(IOS, store);
  const { sent } = server(STARTED, OUTSTANDING);
  store.unfinished.mockResolvedValue({ signedTransactions: ["jws.waiting"], unverified: 0 });
  let view = (await screen(store))();
  expect(view.html).toContain(copy.confirming); expect(view.button(copy.subscribe)).toBeUndefined();
  expect(sent()).toEqual([{ signedTransaction: "jws.waiting", restore: false }]);
  // The phone couldn't verify it, or can't say.
  for (const answer of [async () => ({ signedTransactions: [], unverified: 1 }), async () => { throw new Error("Unavailable"); }, () => new Promise<never>(() => undefined)]) {
    page.states = []; store.unfinished.mockImplementation(answer);
    view = (await screen(store))();
    expect(view.button(copy.subscribe)).toBeUndefined();
  }
  page.states = []; store.unfinished.mockResolvedValue({ signedTransactions: [], unverified: 0 });
  expect((await screen(store))().button(copy.subscribe)).toBeDefined();
});

it("Ask to Buy: opened again while a parent hasn't answered, it says nobody knows yet and shows no buy button", async () => {
  const store = plugin(); stubDevice(IOS, store);
  const { sent } = server();
  store.unfinished.mockResolvedValue({ signedTransactions: [], unverified: 0, waiting: [{ productId: "uk.keepwise.family.monthly", account: HASH }] });
  let view = (await screen(store, { gated: GATED_ON, accountHash: HASH }))();
  // Roll-106 Q07 J01-2: a parent may have declined it, and Apple never says so. So neither "confirming" nor "no need to buy again".
  expect(view.html).toContain(GATED_ON.uncertain);
  expect(view.html).not.toContain(GATED_ON.awaiting);
  expect(view.html).not.toContain(copy.confirming);
  expect(view.html).not.toContain(copy.failed);
  expect(view.button(copy.subscribe)).toBeUndefined();
  expect(view.button(copy.restore)).toBeDefined();
  expect(sent()).toHaveLength(0); // Nothing to send: Apple hasn't made the transaction yet.
  // Answered (the note is gone), an app build without the note, or somebody else's request on the same phone: buying as usual.
  for (const waiting of [[], undefined, [{ productId: "uk.keepwise.family.monthly", account: "ffffffffffffffff" }]]) {
    for (const cleanup of page.cleanup.splice(0)) cleanup(); // The earlier screen has gone.
    page.states = [];
    store.unfinished.mockResolvedValue({ signedTransactions: [], unverified: 0, waiting });
    view = (await screen(store, { accountHash: HASH }))();
    expect(view.button(copy.subscribe), String(waiting)).toBeDefined();
    expect(view.html, String(waiting)).not.toContain(copy.confirming);
  }
});

it("Restore that brings nothing, or fails, never puts Subscribe back over a purchase already under way", async () => {
  const note = { productId: "uk.keepwise.family.monthly", account: HASH };
  for (const [label, held] of [["waiting for a parent", { signedTransactions: [], unverified: 0, waiting: [note] }],
    ["not verified by the phone", { signedTransactions: [], unverified: 1 }],
    ["not yet recorded", { signedTransactions: [`jws.under.way.${label0++}`], unverified: 0 }]] as const) {
    for (const outcome of ["nothing", "failed"]) {
      for (const cleanup of page.cleanup.splice(0)) cleanup();
      page.states = [];
      const store = plugin(); stubDevice(IOS, store); server(STARTED, OUTSTANDING);
      store.unfinished.mockResolvedValue({ ...held, signedTransactions: [...held.signedTransactions], waiting: "waiting" in held ? [...held.waiting] : [] });
      if (outcome === "nothing") store.restore.mockResolvedValue({ signedTransactions: [] });
      else store.restore.mockRejectedValue(new Error("offline"));
      const view = await screen(store, { gated: GATED_ON, accountHash: HASH });
      const before = page.states[STATUS];
      expect(["confirming", "awaiting", "uncertain"], label).toContain(before);
      const press = view().button(copy.restore)!.props.onClick!;
      await settle();
      // From here nothing looks again (this file's stand-in for React would otherwise repeat the first look and hide the fault).
      store.unfinished.mockImplementation(() => new Promise<never>(() => undefined));
      press();
      await settle();
      expect(store.restore, label).toHaveBeenCalledTimes(1);
      expect(page.states[STATUS], `${label}, ${outcome}`).toBe(before);
      const shown = view();
      expect(shown.button(copy.subscribe), `${label}, ${outcome}`).toBeUndefined();
      expect(shown.html, `${label}, ${outcome}`).not.toContain(copy.failed);
    }
  }
});

it("Restore shows what it found beside a refused purchase, and the buy buttons stay as they were (roll-117 Q01 J01-3)", async () => {
  for (const outcome of ["nothing", "failed"]) {
    for (const cleanup of page.cleanup.splice(0)) cleanup();
    page.states = [];
    const store = plugin(); stubDevice(IOS, store); server({ status: 409, body: {} });
    if (outcome === "nothing") store.restore.mockResolvedValue({ signedTransactions: [] }); else store.restore.mockRejectedValue(new Error("offline"));
    const view = await screen(store, { gated: GATED_ON }); await buyFirst(view);
    expect(page.states[STATUS]).toBe("notNow"); expect(view().button(copy.subscribe)).toBeUndefined();
    view().button(copy.restore)!.props.onClick!(); await settle();
    expect(page.states[STATUS]).toBe("notNow"); expect(view().html).toContain(GATED_ON.notNow); expect(view().button(copy.subscribe)).toBeUndefined();
    expect(view().html).toContain(outcome === "nothing" ? GATED_ON.nothingToRestore : copy.failed);
  }
  // With nothing refused, the buttons are still there after it.
  for (const cleanup of page.cleanup.splice(0)) cleanup();
  page.states = [];
  const store = plugin(); store.restore.mockResolvedValue({ signedTransactions: [] }); stubDevice(IOS, store); server(STARTED);
  const view = await screen(store, { gated: GATED_ON }); view().button(copy.restore)!.props.onClick!(); await settle();
  expect(view().html).toContain(GATED_ON.nothingToRestore); expect(view().button(copy.subscribe)).toBeDefined();
});

it("Restore pressed while the same purchase is on its way is still sent as a restore", async () => {
  const { deliverTransaction } = await import("@/components/apple/transactions");
  const store = plugin(); stubDevice(IOS, store);
  const bodies: { restore: boolean }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_path: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)); bodies.push(body); await settle();
    return reply(body.restore ? RECORDED : { status: 409, body: { recorded: false, reason: "needs_support" } });
  }));
  const quiet = deliverTransaction(store as never, "jws.settings", false); const pressed = deliverTransaction(store as never, "jws.settings", true);
  expect(await quiet).toEqual({ kind: "recorded" }); expect(await pressed).toEqual({ kind: "recorded" });
  expect(bodies.map(b => b.restore)).toEqual([false, true]); expect(store.finish).toHaveBeenCalledTimes(1);
});

it("J01-5: start's refusals open no sheet: 409 shows the gated line only, 401 asks to sign in", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] }); // The place is offered back again after a 5xx: not into the next tests.
  for (const [answer, gated] of [[{ status: 409, body: { reason: "stripe" } }, GATED_OFF], [{ status: 409, body: { reason: "pending" } }, GATED_ON],
    [{ status: 401 }, GATED_OFF], [{ status: 200, body: { accountToken: TOKEN, account: "NOT-A-HASH" } }, GATED_OFF],
    [{ status: 500 }, GATED_OFF]] as const) {
    page.states = [];
    const store = plugin();
    stubDevice(IOS, store);
    server(answer);
    const { html, button } = await buyFirst(await screen(store, { gated }));
    expect(store.purchase, JSON.stringify(answer)).not.toHaveBeenCalled();
    if (answer.status === 409) {
      expect(button(copy.subscribe)).toBeUndefined();
      expect(html.includes(GATED_ON.notNow)).toBe(gated === GATED_ON);
      expect(html).not.toContain(copy.failed);
    } else if (answer.status === 401) {
      expect(html).toContain(copy.signIn);
      expect(button(copy.subscribe)).toBeUndefined();
    } else expect(html).toContain(copy.failed); // No sheet opened, nothing bought: try again is honest.
  }
});

it("J01-5: 5xx keeps the transaction, says confirmation is outstanding, retries with backoff, never offers buying again", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const store = plugin();
  const window = stubDevice(IOS, store);
  const { answers, sent } = server(STARTED, OUTSTANDING);
  const view = await screen(store);
  const { html, button } = await buyFirst(view);
  expect(html).toContain(copy.confirming);
  expect(html).not.toContain(copy.failed);
  expect(button(copy.subscribe)).toBeUndefined();
  expect(sent()).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(2_000);
  await settle();
  expect(sent()).toHaveLength(2);
  await vi.advanceTimersByTimeAsync(4_000);
  await settle();
  expect(sent()).toHaveLength(3);
  expect(store.finish).not.toHaveBeenCalled();
  answers.transaction = RECORDED;
  await vi.advanceTimersByTimeAsync(8_000);
  await settle();
  expect(store.finish).toHaveBeenCalledTimes(1);
  expect(window.location.assign).toHaveBeenCalledWith("/account");
  expect(store.purchase).toHaveBeenCalledTimes(1);
});

it("J01-5: 409, another account's hash, 401 and sign-in-again keep the transaction and never retry or offer buying", async () => {
  for (const [answer, expected] of [
    [{ status: 409, body: { recorded: false, reason: "other_account" } }, "otherAccount"],
    [{ status: 409, body: { recorded: false, reason: "needs_support" } }, "needsSupport"],
    [{ status: 200, body: { recorded: true, access: "open", account: "fedcba9876543210" } }, "otherAccount"],
    [{ status: 200, body: { recorded: true, access: "open", account: HASH.toUpperCase() } }, "otherAccount"],
    [{ status: 401 }, "signIn"],
    [{ status: 409, body: { recorded: false, reason: "sign_in_again" } }, "signIn"],
  ] as const) {
    for (const gated of [GATED_OFF, GATED_ON]) {
      page.states = [];
      const store = plugin();
      stubDevice(IOS, store);
      const { sent } = server(STARTED, answer);
      const { html, button } = await buyFirst(await screen(store, { gated }));
      const label = `${JSON.stringify(answer)} ${gated === GATED_ON ? "approved" : "pending"}`;
      expect(store.finish, label).not.toHaveBeenCalled();
      expect(sent(), label).toHaveLength(1);
      expect(button(copy.subscribe), label).toBeUndefined();
      expect(html, label).not.toContain(copy.failed);
      if (expected === "signIn") expect(html, label).toContain(copy.signIn);
      else expect(html.replace(/<a [^>]*>|<\/a>/g, "").includes(GATED_ON[expected]), label).toBe(gated === GATED_ON);
      // Roll-85 Q05: "email us" goes to the support address.
      if (expected === "needsSupport" && gated === GATED_ON) expect(html, label).toMatch(/<a href="mailto:[^"]+@[^"]+">email us<\/a>/);
    }
  }
});

it("J01-5: finished on the server's word for its signed-in account; only the purchase screen also compares, and nothing is stored", async () => {
  const { sendTransaction } = await import("@/components/apple/transactions");
  stubDevice(IOS, plugin());
  server(STARTED, { status: 200, body: { recorded: true, access: "open" } });
  expect(await sendTransaction("jws")).toEqual({ kind: "unconfirmed" }); // Names no account.
  expect(await sendTransaction("jws", false, HASH)).toEqual({ kind: "kept", reason: "other_account" });
  server(STARTED, { status: 200, body: { recorded: true, access: "open", account: "not hex" } });
  expect(await sendTransaction("jws")).toEqual({ kind: "unconfirmed" });
  server(STARTED, RECORDED);
  expect(await sendTransaction("jws")).toEqual({ kind: "recorded" });
  expect(await sendTransaction("jws", true, HASH)).toEqual({ kind: "recorded" });
  expect(await sendTransaction("jws", false, "fedcba9876543210")).toEqual({ kind: "kept", reason: "other_account" });
  // Nothing in the browser's storage: a sign-out and sign-in can't leave an old account behind.
  const window = stubDevice(IOS, plugin());
  const setItem = vi.spyOn(window.sessionStorage, "setItem");
  server();
  await buyFirst(await screen(plugin(), { accountHash: HASH }));
  expect(setItem).not.toHaveBeenCalled();
  expect(readFileSync("components/apple/transactions.ts", "utf8")).not.toMatch(/sessionStorage|localStorage/);
  expect(readFileSync("components/apple/ApplePaywall.tsx", "utf8")).not.toMatch(/sessionStorage|localStorage/);
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
  expect(await sendTransaction("jws")).toEqual({ kind: "retry" });
});

it("J01-5: the purchase screen compares with its own account, or else with this purchase's start answer", async () => {
  for (const [accountHash, answered, finished] of [[HASH, HASH, true], [HASH, "fedcba9876543210", false], [null, HASH, true],
    [null, "fedcba9876543210", false]] as const) {
    page.states = [];
    const store = plugin();
    stubDevice(IOS, store);
    server(STARTED, { status: 200, body: { recorded: true, access: "open", account: answered } });
    await buyFirst(await screen(store, { accountHash }));
    expect(store.finish.mock.calls.length > 0, `${accountHash} ${answered}`).toBe(finished);
  }
});

it("J01-5: a start token that isn't a UUID opens no sheet and says subscriptions aren't available, not try again", async () => {
  for (const token of ["not-a-uuid", "", "6f1d2c3b-4a59-4e68-9d7c-8b6a5f4e3d2", "6f1d2c3b4a594e689d7c8b6a5f4e3d2c"]) {
    page.states = [];
    const store = plugin();
    stubDevice(IOS, store);
    server({ status: 200, body: { accountToken: token, account: HASH } });
    const { html, button } = await buyFirst(await screen(store));
    expect(store.purchase, token).not.toHaveBeenCalled();
    expect(html, token).toContain(copy.unavailable);
    expect(html, token).not.toContain(copy.failed);
    expect(button(copy.subscribe), token).toBeUndefined();
  }
  const { startPurchase } = await import("@/components/apple/transactions");
  server({ status: 200, body: { accountToken: TOKEN.toUpperCase(), account: HASH } });
  expect(await startPurchase("p", TOKEN, HASH)).toEqual({ kind: "go", accountToken: TOKEN.toUpperCase(), account: HASH });
});

it("J01-6: unverified shows the awaiting line and pending the uncertain one (or confirming while that has no approval) and never a buy button; only failed shows the failure line", async () => {
  for (const [outcome, gated] of [["pending", GATED_OFF], ["purchased-unverified", GATED_OFF], ["pending", GATED_ON],
    ["purchased-unverified", GATED_ON]] as const) {
    page.states = [];
    const store = plugin();
    store.purchase.mockResolvedValue({ status: outcome });
    stubDevice(IOS, store);
    const { sent } = server();
    const { html, button } = await buyFirst(await screen(store, { gated }));
    expect(button(copy.subscribe), outcome).toBeUndefined();
    expect(html, outcome).not.toContain(copy.failed);
    expect(html.includes(outcome === "pending" ? GATED_ON.uncertain : GATED_ON.awaiting), outcome).toBe(gated === GATED_ON);
    if (outcome === "pending") expect(html).not.toContain(GATED_ON.awaiting);
    // While its own line is pending, the approved "confirming" line stands in, so the person is never left with nothing.
    expect(html.includes(copy.confirming), outcome).toBe(gated === GATED_OFF);
    expect(sent()).toHaveLength(0);
  }
  for (const outcome of ["cancelled", "failed", "thrown"]) {
    page.states = [];
    const store = plugin();
    if (outcome === "thrown") store.purchase.mockRejectedValue(new Error("Unavailable"));
    else store.purchase.mockResolvedValue({ status: outcome });
    stubDevice(IOS, store);
    server();
    const { html, button } = await buyFirst(await screen(store, { gated: GATED_ON }));
    // Roll-85 Q05 W2.11: a purchase call that broke once Apple's sheet may have opened is uncertain: no failure line and
    // no Subscribe, and its own approved line.
    expect(button(copy.subscribe), outcome).toEqual(outcome === "thrown" ? undefined : expect.anything());
    expect(html.includes(copy.failed), outcome).toBe(outcome === "failed");
    if (outcome === "thrown") expect(html, outcome).toContain(GATED_ON.uncertain);
    expect(html, outcome).not.toContain(GATED_ON.awaiting);
  }
});

it("J01-1, J01-2, J01-3 and the outcome lines: registered pending Ben, slots marked placeholders, shown nowhere until approved", async () => {
  for (const { id, wording } of Object.values(APPLE_PAYWALL_GATED_COPY)) {
    const entry = claims.filter(c => c.id === id);
    expect(entry, id).toHaveLength(1);
    expect(entry[0]).toMatchObject({ wording, sources: ["lib/apple-iap/copy.ts"] });
    // The placeholder's own status doesn't matter here: it is never shown (checked below, whatever the register says).
    if (!holdsPlaceNow(wording)) expect(entry[0].status, id).toBe(GATED_SIGNED ? "approved" : "pending-ben");
    expect(waitingUntouchedOrApproved(entry[0] as never), id).toBe(true);
  }
  // Only Family Plus, which isn't on sale, still waits for its words.
  for (const [key, { wording }] of Object.entries(APPLE_PAYWALL_GATED_COPY)) {
    expect(wording.startsWith("PLACEHOLDER, NOT FOR RELEASE: "), key).toBe(key === "tierPlus");
  }
  for (const preview of ["", "1"]) {
    vi.stubEnv("KEEPWISE_PREVIEW", preview);
    // Waiting: shown nowhere. Approved: every line, but never a placeholder (Family Plus isn't on sale).
    if (!GATED_SIGNED) expect(applePaywallGatedCopy()).toEqual(GATED_OFF);
    else {
      const got = applePaywallGatedCopy();
      expect({ ...got, tierPlus: null }).toEqual({ ...GATED_ON, tierPlus: null });
      // A line still marked as a placeholder is never released, even if its register entry says approved. (Soft, so
      // the screen checks below still run: see the findings for the rehearsal, which approves every line.)
      expect.soft(got.tierPlus, "Family Plus placeholder released").toBeNull();
    }
  }
  // The slots sit on the screen: under each plan, before the plans, and by the buy buttons, once approved.
  const store = plugin();
  stubDevice(IOS, store);
  expect((await screen(store))().html).not.toMatch(/PLACEHOLDER/);
  page.states = [];
  const { html } = (await screen(store, { gated: GATED_ON }))();
  expect(html.indexOf('<h2 id="kw-plan-uk-keepwise-family-monthly-name">')).toBeLessThan(html.indexOf(GATED_ON.tierFamily));
  // The UK information is one block of its own, all of it, straight before the plans, with the plans' own prices.
  // Roll-85 Q05: how Apple charges sits between them, outside the block and above the first Subscribe button, and the
  // block's last link goes to all the subscription information on /terms#apple.
  const [, block] = html.match(/<section[^>]*>(.*?)<\/section>(?=<p>[^<]*<\/p><ul><li><h2 id="kw-plan-)/)!;
  expect(html).toContain(`</section><p>${copy.terms}</p><ul>`);
  expect(block).toContain(`<a href="/terms#apple">${GATED_ON.appleTermsLink}</a>`);
  if (html.includes(`>${copy.subscribe}<`)) expect(html.indexOf(copy.terms)).toBeLessThan(html.indexOf(`>${copy.subscribe}<`));
  // Roll-112 Q01 J01-5: what Apple bills stands out, and the monthly figure is smaller, under it.
  expect(block).toContain('<strong class="kw-apple-price">Family yearly costs £12.34 test, paid once a year.</strong> <span class="kw-apple-monthly">That works out at £1.03 test a month.</span>');
  const sizes = readFileSync("app/globals.css", "utf8");
  const size = (name: string) => Number(sizes.match(new RegExp(`\\.${name}[^{]*\\{[^}]*font-size: ([\\d.]+)rem`))![1]);
  expect(size("kw-apple-price")).toBeGreaterThan(size("kw-apple-monthly"));
  // J01-2: Apple's licence agreement, beside the privacy link.
  expect(html).toContain(`<a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/">${GATED_ON.eulaLink}</a>`);
  const facts = [...block.matchAll(/<li>(.*?)<\/li>/g)].map(([, text]) => text.replace(/<[^>]+>/g, ""));
  expect(facts).toEqual([
    "Family monthly costs £5.67 test, paid once a month. The least you’ll pay in total is £5.67 test.",
    "Family yearly costs £12.34 test, paid once a year. That works out at £1.03 test a month. The least you’ll pay in total is £12.34 test.",
    GATED_ON.renewal, GATED_ON.howToCancel, GATED_ON.priceChanges, GATED_ON.reminders, GATED_ON.prePurchase,
  ]);
  expect(block).toContain(`>${GATED_ON.factsHeading}</h2>`);
  expect(html).not.toMatch(/\{(name|price|monthly)\}/);
});

it("labels: each Subscribe names its own plan and price, standing words aren't live, and the dot isn't read", async () => {
  const store = plugin();
  stubDevice(IOS, store);
  page.states = [];
  const { html } = (await screen(store, { gated: GATED_ON }))();
  const buttons = [...html.matchAll(/<button[^>]*aria-describedby="([^"]+)"[^>]*>([^<]*)<\/button>/g)];
  expect(buttons.length).toBeGreaterThan(1);
  const seen = new Set<string>();
  for (const [, describedBy, label] of buttons) {
    expect(label).toBe(copy.subscribe);
    const [nameId, priceId, ...rest] = describedBy.split(" ");
    expect(rest).toEqual([]);
    const name = html.match(new RegExp(`<h2 id="${nameId}">([^<]+)</h2>`))?.[1];
    const price = html.match(new RegExp(`<p id="${priceId}" class="kw-apple-price">([^<]+)</p>`))?.[1];
    expect(name, nameId).toBeTruthy();
    expect(price, priceId).toBeTruthy();
    // Its own plan: the name and price sit in the same list item as the button.
    const item = html.split("<li>").find(part => part.includes(`aria-describedby="${describedBy}"`))!;
    expect(item).toContain(`id="${nameId}"`);
    expect(item).toContain(`id="${priceId}"`);
    seen.add(describedBy);
  }
  expect(seen.size).toBe(buttons.length);
  // No new words: the button's own text is unchanged.
  // role=status only on a result line; the standing words (before the plans, under each, by the buttons) are plain.
  const escaped = (words: string) => words.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
  for (const [words, tag] of [[GATED_ON.prePurchase, "li"], [GATED_ON.tierFamily, "p"], [GATED_ON.renewal, "li"]]) {
    const standing = escaped(words);
    expect(html).toContain(`<${tag}>${standing}</${tag}>`);
    expect(html).not.toContain(`<p role="status">${standing}</p>`);
  }
  expect(html).toMatch(/<\/a> <span aria-hidden="true">·<\/span> <a href="\/privacy">/);
  expect(html.replace(/<span aria-hidden="true">·<\/span>/g, "")).not.toContain("·");
});

it("J01-7: Restore works when products fail to load, needs a signed-in account, and every outcome shows", async () => {
  let store = plugin();
  store.products.mockRejectedValue(new Error("offline"));
  stubDevice(IOS, store);
  let fake = server(STARTED, OUTSTANDING);
  let view = await screen(store, { gated: GATED_ON });
  expect(view().html).toContain(copy.unavailable);
  expect(view().button(copy.restore)!.props.disabled).toBe(false);
  view().button(copy.restore)!.props.onClick!();
  await settle();
  expect(store.restore).toHaveBeenCalledTimes(1);
  expect(fake.sent()).toEqual([{ signedTransaction: "jws.restored", restore: true }]);
  expect(view().html).toContain(copy.confirming);

  page.states = [];
  store = plugin();
  stubDevice(IOS, store);
  view = await screen(store, { signedIn: false });
  expect(view().button(copy.restore)!.props.disabled).toBe(true);
  view().button(copy.restore)!.props.onClick!();
  await settle();
  expect(store.restore).not.toHaveBeenCalled();

  for (const gated of [GATED_OFF, GATED_ON]) {
    page.states = [];
    store = plugin();
    store.restore.mockResolvedValue({ signedTransactions: [] });
    stubDevice(IOS, store);
    view = await screen(store, { gated });
    view().button(copy.restore)!.props.onClick!();
    await settle();
    expect(view().html).not.toContain(copy.failed);
    expect(view().html.includes(GATED_ON.nothingToRestore)).toBe(gated === GATED_ON);
  }

  page.states = [];
  store = plugin();
  store.restore.mockRejectedValue(new Error("Unavailable"));
  stubDevice(IOS, store);
  view = await screen(store);
  view().button(copy.restore)!.props.onClick!();
  await settle();
  expect(view().html).toContain(copy.failed);

  // Restored and recorded for this account: finished, and the account page.
  page.states = [];
  store = plugin();
  const window = stubDevice(IOS, store);
  store.restore.mockResolvedValue({ signedTransactions: ["jws.restored.2"] }); // Not the one still retrying above.
  fake = server(STARTED, { status: 409, body: { recorded: false, reason: "other_account" } });
  view = await screen(store, { accountHash: HASH, gated: GATED_ON });
  view().button(copy.restore)!.props.onClick!();
  await settle();
  expect(view().html).toContain(GATED_ON.otherAccount);
  fake.answers.transaction = RECORDED;
  page.states = [];
  view = await screen(store, { accountHash: HASH });
  view().button(copy.restore)!.props.onClick!();
  await settle();
  expect(store.finish).toHaveBeenCalledWith({ signedTransaction: "jws.restored.2" });
  expect(window.location.assign).toHaveBeenCalledWith("/account");
});

it("J01-7: every page sweeps unfinished transactions at start and on reconnect, and sends renewals, in the iPhone app only", async () => {
  const { AppleTransactionSync } = await import("@/components/apple/AppleTransactionSync");
  const { sweepUnfinished } = await import("@/components/apple/transactions");
  const store = plugin();
  store.unfinished.mockResolvedValue({ signedTransactions: ["jws.held"], unverified: 1 });
  const window = stubDevice(IOS, store);
  const { sent } = server(STARTED, RECORDED);
  expect(AppleTransactionSync()).toBeNull(); // Shows nothing.
  await settle();
  expect(store.unfinished).toHaveBeenCalledTimes(1);
  expect(sent()).toEqual([{ signedTransaction: "jws.held", restore: false }]);
  expect(store.finish).toHaveBeenCalledWith({ signedTransaction: "jws.held" });
  window.fire("online");
  await settle();
  expect(store.unfinished).toHaveBeenCalledTimes(2);
  const [[event, listener]] = store.addListener.mock.calls as unknown as [string, (e: { signedTransaction: string }) => void][];
  expect(event).toBe("transaction");
  listener({ signedTransaction: "jws.renewal" });
  await settle();
  expect(sent().at(-1)).toEqual({ signedTransaction: "jws.renewal", restore: false });
  expect(store.purchase).not.toHaveBeenCalled();
  for (const cleanup of page.cleanup.splice(0)) cleanup();
  expect(window.removeEventListener).toHaveBeenCalledWith("online", expect.any(Function));

  expect(await sweepUnfinished(store as never)).toEqual({ found: 1, recorded: 1, unverified: 1, signIn: false });
  store.unfinished.mockRejectedValue(new Error("Unavailable"));
  expect(await sweepUnfinished(store as never)).toEqual({ found: 0, recorded: 0, unverified: 0, signIn: false });

  for (const ua of [ANDROID, WEB]) {
    const other = plugin();
    stubDevice(ua, other);
    AppleTransactionSync();
    await settle();
    expect(other.unfinished).not.toHaveBeenCalled();
    expect(other.addListener).not.toHaveBeenCalled();
  }
  expect(readFileSync("app/layout.tsx", "utf8")).toMatch(/\{appleRecoveryOn\(\) \? <AppleTransactionSync \/> : null\}/);
});

it("J01-9: if Apple's manage sheet fails, Apple's subscriptions page opens instead", async () => {
  expect(APPLE_SUBSCRIPTIONS_URL).toBe("https://apps.apple.com/account/subscriptions");
  const store = plugin();
  let window = stubDevice(IOS, store);
  let view = await screen(store);
  view().button(copy.manage)!.props.onClick!();
  await settle();
  expect(store.manageSubscriptions).toHaveBeenCalledTimes(1);
  expect(window.location.assign).not.toHaveBeenCalled();
  page.states = [];
  store.manageSubscriptions.mockRejectedValue(new Error("Unavailable"));
  window = stubDevice(IOS, store);
  view = await screen(store);
  view().button(copy.manage)!.props.onClick!();
  await settle();
  expect(window.location.assign).toHaveBeenCalledWith(APPLE_SUBSCRIPTIONS_URL);
});

it("J01-10: listener cleanup works whether addListener returns a Promise or the handle itself", async () => {
  const { AppleTransactionSync } = await import("@/components/apple/AppleTransactionSync");
  for (const shape of ["promise", "handle", "throws"]) {
    for (const mount of ["paywall", "sync"]) {
      page.states = [];
      const store = plugin();
      const remove = vi.fn(() => { if (shape === "throws") throw new Error("gone"); });
      store.addListener.mockImplementation((() => shape === "promise" ? Promise.resolve({ remove }) : { remove }) as never);
      stubDevice(IOS, store);
      if (mount === "paywall") await screen(store);
      else AppleTransactionSync();
      expect(() => { for (const cleanup of page.cleanup.splice(0)) cleanup(); }, `${shape} ${mount}`).not.toThrow();
      await settle();
      expect(remove, `${shape} ${mount}`).toHaveBeenCalled();
    }
  }
});

it("J01-2, J01-3: live builds show no buy button until the UK information and renewal slots are approved; the preview does", async () => {
  const filled = (keys: (keyof typeof GATED_ON)[]) => ({ ...GATED_OFF, ...Object.fromEntries(keys.map(k => [k, GATED_ON[k]])) });
  const key = ["factsHeading", "factsYear", "factsMonth", "renewal", "howToCancel", "priceChanges", "reminders", "prePurchase",
    "appleTermsLink"] as const;
  for (const [gated, preview, shown] of [[GATED_OFF, false, false], [filled([...key]), false, false], [filled([...key, "tierFamily"]), false, true], [GATED_ON, false, true],
    // One line missing: none of it shows, and nobody can buy.
    ...key.map(missing => [{ ...GATED_ON, [missing]: null }, false, false] as const),
    [GATED_OFF, true, true]] as const) {
    page.states = [];
    const store = plugin();
    stubDevice(IOS, store);
    const { fetch } = server();
    const view = await screen(store, { gated, preview });
    const label = `${Object.keys(gated).filter(k => (gated as Record<string, unknown>)[k]).join(",")} preview=${preview}`;
    expect(view().button(copy.subscribe) !== undefined, label).toBe(shown);
    expect(view().html.includes("Family monthly"), label).toBe(true); // Prices still show.
    expect(view().button(copy.restore), label).toBeDefined(); // Restore and Manage never depend on the slots.
    expect(view().button(copy.manage), label).toBeDefined();
    // The UK block needs only its own lines. What Family includes (J01-1) locks the buttons, not the block.
    expect(view().html.includes("kw-plan-facts"), label).toBe(!preview && key.every(k => gated[k] !== null));
    if (!shown) expect(fetch, label).not.toHaveBeenCalled();
  }
});

it("J01-2: a yearly plan without its monthly figure can't be bought, and the monthly one still can", async () => {
  const store = plugin();
  store.products.mockResolvedValue({ products: PRODUCTS.map(({ monthlyPrice: _, ...product }) => product) as typeof PRODUCTS });
  stubDevice(IOS, store);
  page.states = [];
  const { html } = (await screen(store, { gated: GATED_ON, preview: false }))();
  expect(html.match(/aria-describedby="kw-plan-[^"]*"/g)).toEqual([expect.stringContaining("family-monthly")]);
  expect(html).not.toContain("That works out at"); // No half-filled line.
  expect(html).not.toContain("undefined");
});

it("J01-2: the UK information waits for the Apple parts of /terms and /privacy, which the screen links to", async () => {
  vi.stubEnv("KEEPWISE_PREVIEW", "");
  const ids = Object.values(APPLE_PAYWALL_GATED_COPY).map(({ id }) => id as string);
  // Roll-112 Q01 J01-4: and for what Apple asks of the deletion page.
  const needed = ["CLM-1227-059", "CLM-400-236", "CLM-400-237", "CLM-400-238", "CLM-400-120", "CLM-400-121", "CLM-400-123", "CLM-400-351", "CLM-400-358", "CLM-400-359"];
  for (const pages of [[], ...needed.map(one => needed.filter(id => id !== one)), needed]) {
    vi.resetModules();
    vi.doMock("@/lib/trust/claims-slim.generated.json", () => ({ claims: claims.map(c =>
      ids.includes(c.id) || pages.includes(c.id)
        ? { ...c, status: "approved", approvedBy: "Ben", approvedOn: "2026-12-28", recordedBy: "test", complete: true } : c) }));
    const { applePaywallGatedCopy: gatedNow } = await import("@/lib/apple-iap/copy");
    const { keyFactsReady } = await import("@/lib/apple-iap/facts");
    expect(gatedNow().renewal).not.toBeNull();
    expect(keyFactsReady(gatedNow()), pages.join()).toBe(pages.length === needed.length);
  }
  vi.doUnmock("@/lib/trust/claims-slim.generated.json");
});

it("a line whose approval has ended, or whose record is incomplete, doesn't open buying", async () => {
  vi.stubEnv("KEEPWISE_PREVIEW", "");
  const { id, wording } = APPLE_PAYWALL_GATED_COPY.renewal;
  const row = { id, wording, status: "approved", owner: "Ben", approvedBy: "Ben", approvedOn: "2026-12-28", complete: true, sources: [], surfaces: [], lines: [] };
  try {
    for (const [change, shown] of [[{}, true], [{ complete: false }, false], [{ endsOn: "2026-12-28" }, false]] as const) {
      vi.resetModules();
      vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-29T12:00:00Z") });
      vi.doMock("@/lib/trust/claims-slim.generated.json", () => ({ claims: [{ ...row, ...change }] }));
      const { applePaywallGatedCopy: gatedNow } = await import("@/lib/apple-iap/copy");
      expect(gatedNow().renewal, JSON.stringify(change)).toBe(shown ? wording : null);
    }
  } finally { vi.useRealTimers(); vi.doUnmock("@/lib/trust/claims-slim.generated.json"); }
});

it("a placeholder never shows, even with every line approved, so a plan still waiting for its words can't be bought", async () => {
  vi.resetModules();
  vi.doMock("@/lib/trust/claims-slim.generated.json", () => ({ claims: claims.map(c =>
    ({ ...c, status: "approved", approvedBy: "Ben", approvedOn: "2026-12-28", complete: true })) }));
  try {
    const { applePaywallGatedCopy: gatedNow } = await import("@/lib/apple-iap/copy");
    const { claimSignedOff } = await import("@/lib/trust/claims");
    const { planIncludes } = await import("@/lib/apple-iap/facts");
    const { holdsPlace } = await import("@/lib/trust/approver.mjs");
    for (const preview of ["", "1"]) {
      vi.stubEnv("KEEPWISE_PREVIEW", preview);
      for (const [key, { id, wording }] of Object.entries(APPLE_PAYWALL_GATED_COPY)) {
        const placeholder = holdsPlace(wording);
        expect(gatedNow()[key as keyof typeof APPLE_PAYWALL_GATED_COPY], key).toBe(placeholder ? null : wording);
        expect(claimSignedOff(id), id).toBe(!placeholder);
      }
    }
    expect(planIncludes(gatedNow(), { id: "uk.keepwise.family.yearly" })).not.toBeNull();
    if (holdsPlace(APPLE_PAYWALL_GATED_COPY.tierPlus.wording)) expect(planIncludes(gatedNow(), { id: "uk.keepwise.familyplus.yearly" })).toBeNull();
  } finally { vi.doUnmock("@/lib/trust/claims-slim.generated.json"); }
});

it("the claims list never reaches the phone: the screen takes only types from the copy", () => {
  for (const file of ["components/apple/ApplePaywall.tsx", "lib/apple-iap/facts.ts"]) {
    expect(readFileSync(file, "utf8"), file).not.toMatch(/^import \{[^}]*\} from "[^"]*\/copy"/m);
  }
});

/** A signed transaction as StoreKit hands it over: the payload names the purchase, the signature differs each time. */
const jws = (transactionId: string, signature: string) =>
  `eyJhbGciOiJFUzI1NiJ9.${Buffer.from(JSON.stringify({ transactionId, productId: "p" })).toString("base64url")}.${signature}`;

it("J01-7: one delivery per transactionId, whoever asks and however StoreKit signed it; one sweep at a time", async () => {
  const { deliverTransaction, sweepUnfinished, transactionKey } = await import("@/components/apple/transactions");
  expect(transactionKey(jws("2000000123", "a"))).toBe(transactionKey(jws("2000000123", "b")));
  expect(transactionKey(jws("2000000123", "a"))).not.toBe(transactionKey(jws("2000000124", "a")));
  expect(transactionKey("jws.signed.tx")).toBe("jws:jws.signed.tx"); // Unreadable: told apart by its text.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const store = plugin();
  stubDevice(IOS, store);
  const { answers, sent } = server(STARTED, OUTSTANDING);
  const first = deliverTransaction(store as never, jws("2000000123", "a"));
  const again = deliverTransaction(store as never, jws("2000000123", "b"), true, undefined, HASH);
  await settle();
  expect(sent()).toHaveLength(1);
  expect(sent()[0].restore).toBe(false);
  // The later caller's restore goes with the next send of the running delivery.
  answers.transaction = RECORDED;
  await vi.advanceTimersByTimeAsync(2_000);
  await settle();
  expect(sent()).toHaveLength(2);
  expect(sent()[1]).toEqual({ signedTransaction: jws("2000000123", "a"), restore: true, account: HASH });
  expect(await first).toEqual({ kind: "recorded" });
  expect(await again).toEqual({ kind: "recorded" });
  expect(store.finish).toHaveBeenCalledTimes(1);

  // A sweep asked for while one runs gets that one.
  let release = () => {};
  store.unfinished.mockImplementation(() => new Promise(resolve => { release = () => resolve({ signedTransactions: [jws("2000000125", "a")], unverified: 0 }); }));
  const one = sweepUnfinished(store as never);
  const two = sweepUnfinished(store as never);
  expect(two).toBe(one);
  release();
  expect(await one).toEqual({ found: 1, recorded: 1, unverified: 0, signIn: false });
  expect(store.unfinished).toHaveBeenCalledTimes(1);
  store.unfinished.mockResolvedValue({ signedTransactions: [], unverified: 0 });
  await sweepUnfinished(store as never);
  expect(store.unfinished).toHaveBeenCalledTimes(2); // Once it has finished, the next sweep runs.
});

it("J01-7: the purchase screen and the every-page sync never both send the same transaction", async () => {
  const { AppleTransactionSync } = await import("@/components/apple/AppleTransactionSync");
  const store = plugin();
  stubDevice(IOS, store);
  const { sent } = server(STARTED, OUTSTANDING);
  AppleTransactionSync();
  await screen(store, { accountHash: HASH });
  const listeners = (store.addListener.mock.calls as unknown as [string, (e: { signedTransaction: string }) => void][])
    .filter(([event]) => event === "transaction").map(([, l]) => l);
  expect(listeners).toHaveLength(2);
  listeners[0]({ signedTransaction: jws("2000000200", "a") });
  listeners[1]({ signedTransaction: jws("2000000200", "b") });
  await settle();
  expect(sent()).toHaveLength(1);
  for (const cleanup of page.cleanup.splice(0)) cleanup(); // Stops the retries.
});

it("unconfirmed (recorded, naming no account) goes to the account page, finished nowhere, wherever it comes from", async () => {
  const UNNAMED: Reply = { status: 200, body: { recorded: true, access: "open" } };
  for (const from of ["open", "listener", "restore"] as const) {
    for (const cleanup of page.cleanup.splice(0)) cleanup();
    page.states = [];
    const store = plugin();
    const window = stubDevice(IOS, store);
    server(STARTED, UNNAMED);
    if (from === "open") store.unfinished.mockResolvedValue({ signedTransactions: [jws(`300000000${from.length}`, "a")], unverified: 0 });
    const view = await screen(store); // accountHash null: the screen can't compare.
    if (from === "listener") {
      const [[, listener]] = store.addListener.mock.calls as unknown as [string, (e: { signedTransaction: string }) => void][];
      listener({ signedTransaction: jws("3000000100", "a") });
    } else if (from === "restore") view().button(copy.restore)!.props.onClick!();
    await settle();
    expect(window.location.assign, from).toHaveBeenCalledWith("/account");
    expect(store.finish, from).not.toHaveBeenCalled();
  }
});

it("roll-85 Q02 J01-2: a purchase made after the sync's first sweep keeps retrying once the purchase screen closes", async () => {
  const { AppleTransactionSync } = await import("@/components/apple/AppleTransactionSync");
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const store = plugin(); stubDevice(IOS, store);
  const { answers, sent } = server(STARTED, OUTSTANDING);
  AppleTransactionSync(); // Mounted first; its sweep finds nothing.
  await settle();
  const syncGone = page.cleanup.splice(0);
  await buyFirst(await screen(store, { accountHash: HASH }));
  expect(sent()).toHaveLength(1);
  for (const cleanup of page.cleanup.splice(0)) cleanup(); // The purchase screen closes.
  await vi.advanceTimersByTimeAsync(2_000);
  await settle();
  expect(sent()).toHaveLength(2);
  answers.transaction = RECORDED;
  await vi.advanceTimersByTimeAsync(4_000);
  await settle();
  expect(store.finish).toHaveBeenCalledTimes(1);
  for (const cleanup of syncGone) cleanup();
});

it("roll-85 Q02 J01-3: a start answer for another account opens no sheet", async () => {
  const store = plugin(); stubDevice(IOS, store);
  server({ status: 200, body: { accountToken: TOKEN, account: "fedcba9876543210" } });
  const { html } = await buyFirst(await screen(store, { accountHash: HASH }));
  expect(store.purchase).not.toHaveBeenCalled();
  expect(html).toContain(copy.signIn);
});

it("roll-85 Q02 J01-5: Restore that finds only an unverified subscription says awaiting, and an unverified update hides Subscribe", async () => {
  const store = plugin(); stubDevice(IOS, store);
  server();
  store.restore.mockResolvedValue({ signedTransactions: [], unverified: 1 });
  let view = await screen(store, { accountHash: HASH, gated: GATED_ON });
  view().button(copy.restore)!.props.onClick!();
  await settle();
  expect(view().html).toContain(GATED_ON.awaiting);
  expect(view().html).not.toContain(GATED_ON.nothingToRestore);
  expect(view().button(copy.subscribe)).toBeUndefined();
  for (const cleanup of page.cleanup.splice(0)) cleanup();
  page.states = [];
  view = await screen(store, { accountHash: HASH, gated: GATED_ON });
  const unverified = (store.addListener.mock.calls as unknown as [string, () => void][]).filter(([event]) => event === "unverified");
  unverified[unverified.length - 1][1]();
  await settle();
  expect(view().button(copy.subscribe)).toBeUndefined();
  for (const cleanup of page.cleanup.splice(0)) cleanup();
});

it("roll-85 Q02 J01-1, J01-4: buying={false} shows Restore and Manage only, and asks StoreKit for no plans", async () => {
  const { ApplePaywall } = await import("@/components/apple/ApplePaywall");
  const store = plugin(); stubDevice(IOS, store);
  server();
  const page_ = await render(<ApplePaywall copy={copy} gated={GATED_ON} productIds={[]} signedIn accountHash={HASH} buying={false} />);
  expect(page_).not.toContain(copy.subscribe);
  expect(page_).toContain(copy.restore);
  expect(page_).toContain(copy.manage);
  expect(store.products).not.toHaveBeenCalled();
});

it("the purchase screen closing after a 5xx stops only its own interest: the every-page sync keeps retrying", async () => {
  const { AppleTransactionSync } = await import("@/components/apple/AppleTransactionSync");
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const store = plugin(); stubDevice(IOS, store);
  const { answers, sent } = server(STARTED, OUTSTANDING);
  const held = jws("2000000300", "a");
  store.unfinished.mockResolvedValue({ signedTransactions: [held], unverified: 0 });
  await screen(store, { accountHash: HASH }); // The screen starts the delivery first.
  const screenGone = page.cleanup.splice(0);
  AppleTransactionSync(); // The sync's sweep joins it.
  await settle();
  expect(sent()).toHaveLength(1);
  for (const cleanup of screenGone) cleanup(); // The screen closes.
  await vi.advanceTimersByTimeAsync(2_000);
  await settle();
  expect(sent()).toHaveLength(2);
  answers.transaction = RECORDED;
  await vi.advanceTimersByTimeAsync(4_000);
  await settle();
  expect(store.finish).toHaveBeenCalledWith({ signedTransaction: held });
  // With every caller gone (the sync too), it stops.
  for (const cleanup of page.cleanup.splice(0)) cleanup();
  const { deliverTransaction } = await import("@/components/apple/transactions");
  answers.transaction = OUTSTANDING;
  let gone = false;
  const alone = deliverTransaction(store as never, jws("2000000301", "a"), false, () => gone);
  await settle();
  gone = true;
  await vi.advanceTimersByTimeAsync(2_000);
  expect(await alone).toEqual({ kind: "retry" });
  expect(sent().filter(b => b.signedTransaction === jws("2000000301", "a"))).toHaveLength(1);
  for (const cleanup of page.cleanup.splice(0)) cleanup();
});

it("Restore pressed during a backoff sends at once, not after the wait", async () => {
  const { deliverTransaction } = await import("@/components/apple/transactions");
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const store = plugin(); stubDevice(IOS, store);
  const { answers, sent } = server(STARTED, OUTSTANDING);
  const held = jws("2000000400", "a");
  const quiet = deliverTransaction(store as never, held);
  await settle();
  await vi.advanceTimersByTimeAsync(2_000 + 4_000 + 8_000); // Now waiting 16 s.
  await settle();
  expect(sent()).toHaveLength(4);
  answers.transaction = RECORDED;
  const pressed = deliverTransaction(store as never, jws("2000000400", "b"), true);
  await settle();
  expect(sent()).toHaveLength(5);
  expect(sent()[4].restore).toBe(true);
  expect(await quiet).toEqual({ kind: "recorded" });
  expect(await pressed).toEqual({ kind: "recorded" });
});

it("products found empty never cover what an earlier purchase shows; a new account starts the screen again", async () => {
  const earlier: [{ signedTransactions: string[]; unverified: number }, string][] = [
    [{ signedTransactions: ["jws.waiting"], unverified: 0 }, copy.confirming], [{ signedTransactions: [], unverified: 1 }, copy.confirming]];
  for (const [unfinished, line] of earlier) {
    for (const products of ["empty", "failed"]) {
      for (const cleanup of page.cleanup.splice(0)) cleanup();
      page.states = [];
      const store = plugin(); stubDevice(IOS, store);
      server(STARTED, OUTSTANDING);
      store.unfinished.mockResolvedValue(unfinished);
      if (products === "empty") store.products.mockResolvedValue({ products: [] });
      else store.products.mockRejectedValue(new Error("offline"));
      const { html } = (await screen(store))();
      expect(html, products).toContain(line);
      expect(html, products).not.toContain(copy.unavailable);
    }
  }
  // An untouched screen with no products still says so.
  for (const cleanup of page.cleanup.splice(0)) cleanup();
  page.states = [];
  const store = plugin(); stubDevice(IOS, store);
  store.products.mockResolvedValue({ products: [] });
  expect((await screen(store))().html).toContain(copy.unavailable);

  // Signed in as someone else since: what the screen said about the last account goes, and it looks again.
  for (const cleanup of page.cleanup.splice(0)) cleanup();
  page.states = [];
  const other = plugin(); stubDevice(IOS, other);
  server();
  other.unfinished.mockResolvedValue({ signedTransactions: [], unverified: 1 });
  expect((await screen(other, { accountHash: HASH }))().html).toContain(copy.confirming);
  other.unfinished.mockImplementation(() => new Promise<never>(() => undefined)); // Not answered yet for the new account.
  const view = await screen(other, { accountHash: "fedcba9876543210" });
  expect(view().html).not.toContain(copy.confirming);
  expect(view().button(copy.subscribe)).toBeUndefined(); // Not looked yet: no buy button.
  other.unfinished.mockResolvedValue({ signedTransactions: [], unverified: 0 });
  const fresh = await screen(other, { accountHash: "fedcba9876543210" });
  expect(fresh().button(copy.subscribe)).toBeDefined();
  for (const cleanup of page.cleanup.splice(0)) cleanup();
});

// Retire the effect as React does on a prop change, retaining the component's state slots.
function refreshPaywall(store: ReturnType<typeof plugin>, accountHash = HASH) {
  for (const cleanup of page.cleanup.splice(0)) cleanup();
  return screen(store, { accountHash, gated: GATED_ON });
}

it("a late start cannot release a refreshed account's retry of the same reservation", async () => {
  const store = plugin();
  stubDevice(IOS, store);
  const { fetch } = server();
  let answer = () => {};
  fetch.mockImplementationOnce(() => new Promise(resolve => { answer = () => resolve(reply(STARTED)); }));
  store.purchase.mockImplementationOnce(() => new Promise<never>(() => {}));
  const first = await screen(store, { accountHash: HASH });
  first().button(copy.subscribe)!.props.onClick!();
  await settle();
  expect(fetch).toHaveBeenCalledTimes(1);
  const next = await refreshPaywall(store);
  expect(next().button(copy.subscribe)!.props.disabled).toBe(false);
  await buyFirst(next);
  answer();
  await settle();
  expect(fetch).toHaveBeenCalledTimes(2);
  const ids = fetch.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).attempt);
  expect(ids[1]).toBe(ids[0]);
  expect(store.purchase).toHaveBeenCalledTimes(1);
  expect(next().button(copy.restore)!.props.disabled).toBe(true);
});

it.each(["cancelled", "pending", "failed", "purchased-verified"])("a late %s sheet cannot affect another account's purchase", async status => {
  const store = plugin();
  const window = stubDevice(IOS, store);
  const { fetch, answers, sent } = server();
  let close = () => {};
  store.purchase.mockImplementationOnce(() => new Promise(resolve => {
    close = () => resolve({ status, signedTransaction: "old.signed", sheetOpened: false });
  })).mockImplementationOnce(() => new Promise<never>(() => {}));
  const first = await screen(store, { accountHash: HASH });
  first().button(copy.subscribe)!.props.onClick!();
  await settle();
  expect(store.purchase).toHaveBeenCalledTimes(1);

  const other = "fedcba9876543210";
  answers.start = { status: 200, body: { accountToken: TOKEN, account: other } };
  const next = await refreshPaywall(store, other);
  expect(next().button(copy.subscribe)!.props.disabled).toBe(false);
  await buyFirst(next);
  expect(store.purchase).toHaveBeenCalledTimes(2);
  const ids = fetch.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).attempt);
  expect(ids[0]).not.toBe(ids[1]);
  close();
  await settle();
  // No waiting or delivery under the new sign-in. A place is given back only with the first account's own token (roll-141 J01-4).
  const gone = fetch.mock.calls.slice(2).map(([, init]) => JSON.parse(String(init?.body)));
  expect(gone).toEqual(status === "cancelled" || status === "failed" ? [{ attempt: ids[0], cancelled: true, accountToken: TOKEN }] : []);
  expect(sent()).toEqual([]);
  expect(store.finish).not.toHaveBeenCalled();
  expect(window.location.assign).not.toHaveBeenCalled();
  expect(page.states[STATUS]).toBe("idle");
  expect(next().button(copy.subscribe)!.props.disabled).toBe(true);
});

/** Presses Subscribe and refreshes the screen while Apple's sheet is open. */
async function refreshUnderSheet(store: ReturnType<typeof plugin>) {
  let close: (result: object) => void = () => {};
  store.purchase.mockImplementationOnce(() => new Promise(resolve => { close = result => resolve(result as never); }));
  const first = await screen(store, { accountHash: HASH, gated: GATED_ON });
  first().button(copy.subscribe)!.props.onClick!();
  await settle();
  expect(store.purchase).toHaveBeenCalledTimes(1);
  const next = await refreshPaywall(store);
  // The sheet is still open: neither button can start anything over it.
  expect(next().button(copy.subscribe)!.props.disabled).toBe(true);
  expect(next().button(copy.restore)!.props.disabled).toBe(true);
  return { next, close };
}

it.each([HASH, "fedcba9876543210"])("a sheet that outlives a refresh still delivers and settles, with server answer %s", async account => {
  const store = plugin();
  const window = stubDevice(IOS, store);
  const { sent } = server(STARTED, { status: 200, body: { recorded: true, account } });
  const { next, close } = await refreshUnderSheet(store);
  close({ status: "purchased-verified", signedTransaction: "late.signed" });
  await settle();
  expect(sent()).toEqual([{ signedTransaction: "late.signed", restore: false, account: HASH }]);
  expect(store.finish).toHaveBeenCalledTimes(account === HASH ? 1 : 0);
  if (account === HASH) expect(window.location.assign).toHaveBeenCalledWith("/account");
  else expect(window.location.assign).not.toHaveBeenCalled();
  expect(next().html).toContain(account === HASH ? copy.confirming : GATED_ON.otherAccount);
  expect(next().button(copy.subscribe)).toBeUndefined();
});

it.each([["cancelled", undefined], ["failed", false]] as const)("roll-141 J01-1: %s after a refresh gives the place back and Subscribe works again", async (status, sheetOpened) => {
  const store = plugin(); stubDevice(IOS, store);
  const { fetch } = server(); const answer = fetch.getMockImplementation()!;
  fetch.mockImplementation(async (path, init) => JSON.parse(String(init?.body)).cancelled ? reply({ status: 200, body: { released: true } }) : answer(path, init));
  const { next, close } = await refreshUnderSheet(store);
  close({ status, sheetOpened });
  await settle();
  expect(next().button(copy.subscribe)!.props.disabled).toBe(false);
  expect(next().html).not.toContain(GATED_ON.uncertain);
  store.purchase.mockResolvedValue({ status: "cancelled" });
  await buyFirst(next);
  const bodies = fetch.mock.calls.map(([, init]) => JSON.parse(String(init?.body)) as { attempt: string; cancelled?: boolean });
  expect(bodies.map(b => !!b.cancelled)).toEqual([false, true, false, true]);
  expect(bodies[1].attempt).toBe(bodies[0].attempt); expect(bodies[2].attempt).not.toBe(bodies[0].attempt);
});

/** The listeners the screen now has, by event. */
const heard = (store: ReturnType<typeof plugin>, event: string) =>
  store.addListener.mock.calls.filter(([name]) => name === event).at(-1)![1] as (sent?: { signedTransaction: string }) => void;
const OVER: Reply = { status: 409, body: { recorded: false, reason: "over" } };

it("roll-141 J01-3: an expired transaction never clears a payment nobody can rule out, wherever that was heard of", async () => {
  const ways: [string, (store: ReturnType<typeof plugin>, view: Awaited<ReturnType<typeof screen>>) => Promise<void>, string][] = [
    ["an unverified update", async store => heard(store, "unverified")(), GATED_ON.awaiting],
    ["an unverified purchase", async (store, view) => { store.purchase.mockResolvedValue({ status: "purchased-unverified" }); await buyFirst(view); }, GATED_ON.awaiting],
    ["a purchase waiting for a parent", async (store, view) => { store.purchase.mockResolvedValue({ status: "pending" }); await buyFirst(view); }, GATED_ON.uncertain],
    ["a sheet that broke", async (store, view) => { store.purchase.mockRejectedValue(new Error("lost")); await buyFirst(view); }, GATED_ON.uncertain],
    ["an unverified restore", async (store, view) => { store.restore.mockResolvedValue({ signedTransactions: [], unverified: 1 }); view().button(copy.restore)!.props.onClick!(); }, GATED_ON.awaiting],
  ];
  for (const [label, happens, line] of ways) for (const refreshed of [false, true]) {
    for (const cleanup of page.cleanup.splice(0)) cleanup();
    page.states = [];
    const store = plugin(); stubDevice(IOS, store); server(STARTED, OVER);
    let view = await screen(store, { gated: GATED_ON, accountHash: HASH });
    await happens(store, view); await settle();
    if (refreshed) view = await refreshPaywall(store);
    heard(store, "transaction")({ signedTransaction: `old.expired.${label}.${refreshed}` });
    await settle();
    expect(store.finish, label).toHaveBeenCalledTimes(1);
    expect(view().html, label).toContain(line);
    expect(view().button(copy.subscribe), label).toBeUndefined();
  }
});

it("roll-141 J01-3: an expired transaction leaves another one, still on its way, confirming", async () => {
  const store = plugin(); stubDevice(IOS, store);
  const { fetch } = server(); const view = await screen(store, { gated: GATED_ON, accountHash: HASH });
  fetch.mockImplementation(async (_path, init) => JSON.parse(String(init?.body)).signedTransaction === "jws.old" ? reply(OVER) : new Promise<never>(() => {}));
  heard(store, "transaction")({ signedTransaction: "jws.paid" }); heard(store, "transaction")({ signedTransaction: "jws.old" });
  await settle();
  expect(view().html).toContain(copy.confirming); expect(view().button(copy.subscribe)).toBeUndefined();
});

it.each(["unverified", "transaction"])("roll-141 J01-3: a payment heard of (%s) while the server answers opens no sheet, and the place goes back", async event => {
  const store = plugin(); stubDevice(IOS, store);
  const { fetch } = server(STARTED, OUTSTANDING); let answer = () => {};
  const view = await screen(store, { gated: GATED_ON, accountHash: HASH });
  fetch.mockImplementationOnce(() => new Promise(resolve => { answer = () => resolve(reply(STARTED)); }));
  await buyFirst(view);
  heard(store, event)({ signedTransaction: "jws.meanwhile" });
  answer(); await settle();
  expect(store.purchase).not.toHaveBeenCalled();
  const starts = fetch.mock.calls.filter(([path]) => path === APPLE_START_PATH).map(([, init]) => JSON.parse(String(init?.body)));
  expect(starts.at(-1)).toEqual({ attempt: starts[0].attempt, cancelled: true, accountToken: TOKEN });
  expect(view().html).toContain(event === "unverified" ? GATED_ON.awaiting : copy.confirming);
  expect(view().button(copy.subscribe)).toBeUndefined();
});

it("a purchase recorded while the server answers a start opens no sheet, and an expired one brings no button back before the page has gone", async () => {
  const store = plugin(); const window = stubDevice(IOS, store);
  const { fetch } = server(); let answer = () => {};
  const view = await screen(store, { gated: GATED_ON, accountHash: HASH });
  fetch.mockImplementationOnce(() => new Promise(resolve => { answer = () => resolve(reply(STARTED)); }));
  await buyFirst(view);
  heard(store, "transaction")({ signedTransaction: "jws.approved.meanwhile" }); await settle();
  expect(window.location.assign).toHaveBeenCalledWith("/account");
  answer(); await settle();
  expect(store.purchase).not.toHaveBeenCalled();
  fetch.mockImplementation(async () => reply(OVER));
  heard(store, "transaction")({ signedTransaction: "jws.long.over" }); await settle();
  expect(view().html).toContain(copy.confirming); expect(view().button(copy.subscribe)).toBeUndefined();
});

it.each(["answer", "restore"])("an unsettled purchase (%s) that comes back while another adult is signed in still hides Subscribe for the first", async late => {
  const store = plugin(); stubDevice(IOS, store); const { fetch, sent } = server(); let go = () => {};
  if (late === "restore") store.restore.mockImplementationOnce(() => new Promise(resolve => { go = () => resolve({ signedTransactions: ["jws.kept.restore"] }); }));
  else {
    store.restore.mockResolvedValue({ signedTransactions: ["jws.kept.answer"] });
    fetch.mockImplementationOnce(() => new Promise(resolve => { go = () => resolve(reply({ status: 409, body: { recorded: false, reason: "needs_support" } })); }));
  }
  const first = await screen(store, { gated: GATED_ON, accountHash: HASH });
  first().button(copy.restore)!.props.onClick!(); await settle();
  const other = await refreshPaywall(store, "fedcba9876543210"); go(); await settle();
  expect(other().button(copy.subscribe)!.props.disabled).toBe(false); expect(sent()).toHaveLength(late === "restore" ? 0 : 1);
  const back = await refreshPaywall(store);
  expect(back().html).toContain(GATED_ON.uncertain); expect(back().button(copy.subscribe)).toBeUndefined();
});

it("roll-144 J01-6: a Restore waiting for the server never goes on under another adult's sign-in", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const store = plugin(); stubDevice(IOS, store); const other = "fedcba9876543210";
  const { answers, sent } = server(STARTED, OUTSTANDING);
  store.restore.mockResolvedValue({ signedTransactions: ["jws.shared.phone"] });
  const first = await screen(store, { gated: GATED_ON, accountHash: HASH });
  first().button(copy.restore)!.props.onClick!(); await settle();
  expect(sent()).toEqual([{ signedTransaction: "jws.shared.phone", restore: true, account: HASH }]);
  // The phone still holds it, so the second adult's own look finds the same one.
  store.unfinished.mockResolvedValue({ signedTransactions: ["jws.shared.phone"], unverified: 0 });
  answers.transaction = { status: 409, body: { recorded: false, reason: "other_account" } };
  const next = await refreshPaywall(store, other);
  await vi.advanceTimersByTimeAsync(600_000); await settle();
  const later = sent().slice(1) as { restore: boolean; account?: string }[];
  expect(later.length).toBeGreaterThan(0);
  for (const one of later) expect(one).toEqual({ signedTransaction: "jws.shared.phone", restore: false, account: other });
  expect(store.finish).not.toHaveBeenCalled(); expect(next().html).toContain(GATED_ON.otherAccount);
});

it("roll-144 J01-6: the every-page sync goes on with a Restore only in the name of the account that pressed it", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const { deliverTransaction, keepDeliveries } = await import("@/components/apple/transactions");
  const store = plugin(); stubDevice(IOS, store); const { answers, sent } = server(STARTED, OUTSTANDING);
  keepDeliveries(() => false);
  try {
    const pressed = deliverTransaction(store as never, "jws.kept.going", true, () => true, HASH); // Its own screen has gone.
    await settle(); answers.transaction = { status: 401, body: { recorded: false, reason: "sign_in" } }; // Somebody else has signed in.
    await vi.advanceTimersByTimeAsync(600_000);
    expect(await pressed).toEqual({ kind: "sign-in" });
    expect(sent()).toEqual(Array(2).fill({ signedTransaction: "jws.kept.going", restore: true, account: HASH }));
    expect(store.finish).not.toHaveBeenCalled();
  } finally { keepDeliveries(null); }
});

it("roll-141 J01-4: a start answered after another adult signed in gives the first one's place back, and only that", async () => {
  const store = plugin(); stubDevice(IOS, store);
  const { fetch } = server(); let answer = () => {};
  const first = await screen(store, { gated: GATED_ON, accountHash: HASH });
  fetch.mockImplementationOnce(() => new Promise(resolve => { answer = () => resolve(reply(STARTED)); }));
  await buyFirst(first);
  const next = await refreshPaywall(store, "fedcba9876543210");
  answer(); await settle();
  const bodies = fetch.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
  expect(bodies).toHaveLength(2); expect(bodies[1]).toEqual({ attempt: bodies[0].attempt, cancelled: true, accountToken: TOKEN });
  expect(store.purchase).not.toHaveBeenCalled(); expect(page.states[STATUS]).toBe("idle");
  expect(next().button(copy.subscribe)!.props.disabled).toBe(false);
  // The server didn't say that it was released, so the first adult, back again, goes on with the same attempt.
  const back = await refreshPaywall(store); store.purchase.mockResolvedValue({ status: "cancelled" }); await buyFirst(back);
  expect(JSON.parse(String(fetch.mock.calls[2][1]?.body)).attempt).toBe(bodies[0].attempt);
});

it.each([0, 1])("refresh keeps Restore busy until it reports unverified=%i", async unverified => {
  const store = plugin();
  stubDevice(IOS, store);
  const { fetch } = server();
  let finish = () => {};
  store.restore.mockImplementationOnce(() => new Promise(resolve => {
    finish = () => resolve({ signedTransactions: [], unverified });
  }));
  const first = await screen(store, { accountHash: HASH });
  const controls = first();
  controls.button(copy.restore)!.props.onClick!();
  await refreshPaywall(store);
  const next = await refreshPaywall(store);
  expect(next().button(copy.subscribe)!.props.disabled).toBe(true);
  expect(next().button(copy.restore)!.props.disabled).toBe(true);
  controls.button(copy.subscribe)!.props.onClick!(); // Even a queued press cannot start a sheet.
  next().button(copy.manage)!.props.onClick!();
  await settle();
  expect(store.manageSubscriptions).toHaveBeenCalledTimes(1);
  expect(fetch).not.toHaveBeenCalled();
  expect(store.purchase).not.toHaveBeenCalled();
  finish();
  await settle();
  const current = next();
  expect(current.button(copy.restore)!.props.disabled).toBe(false);
  if (unverified) {
    expect(current.html).toContain(GATED_ON.awaiting);
    expect(current.button(copy.subscribe)).toBeUndefined();
    expect((await refreshPaywall(store))().button(copy.subscribe)).toBeUndefined();
  } else {
    expect(current.button(copy.subscribe)!.props.disabled).toBe(false);
  }
});

it.each([false, true])("a Restore answered late is the first account's alone (signed in again by then=%s)", async back => {
  const store = plugin();
  stubDevice(IOS, store);
  const { sent } = server();
  let finish = () => {};
  store.restore.mockImplementationOnce(() => new Promise(resolve => {
    finish = () => resolve({ signedTransactions: ["old.restore"], unverified: 1 });
  }));
  const first = await screen(store, { accountHash: HASH, gated: GATED_ON });
  first().button(copy.restore)!.props.onClick!();
  const other = await refreshPaywall(store, "fedcba9876543210");
  expect(other().button(copy.subscribe)!.props.disabled).toBe(false);
  if (back) expect((await refreshPaywall(store))().button(copy.restore)!.props.disabled).toBe(true); // Still going.
  finish();
  await settle();
  expect(sent()).toEqual(back ? [{ signedTransaction: "old.restore", restore: true, account: HASH }] : []);
  if (!back) {
    expect(page.states[STATUS]).toBe("idle"); expect(other().button(copy.subscribe)!.props.disabled).toBe(false);
  }
  // What nobody could verify is still there for the first account.
  const next = await refreshPaywall(store);
  expect(next().button(copy.subscribe)).toBeUndefined();
});

it("a signed restore arriving after sign-in changes stays unfinished for recovery", async () => {
  const store = plugin();
  const window = stubDevice(IOS, store);
  const { sent } = server();
  let close = () => {};
  store.restore.mockImplementationOnce(() => new Promise(resolve => {
    close = () => resolve({ signedTransactions: ["old.restore"] });
  }));
  const first = await screen(store, { accountHash: HASH });
  first().button(copy.restore)!.props.onClick!();
  const next = await refreshPaywall(store, "fedcba9876543210");
  close();
  await settle();
  expect(sent()).toEqual([]);
  expect(store.finish).not.toHaveBeenCalled();
  expect(window.location.assign).not.toHaveBeenCalled();
  expect(next().button(copy.subscribe)!.props.disabled).toBe(false);
});

it.each(["empty", "failed", "unverified", "signed"])("roll-141 J01-2: a late %s restore settles into the refreshed screen", async outcome => {
  const store = plugin();
  const window = stubDevice(IOS, store);
  const { fetch, sent } = server();
  let close = () => {};
  store.restore.mockImplementationOnce(() => new Promise((resolve, reject) => {
    close = () => outcome === "failed" ? reject(new Error("offline")) :
      resolve({ signedTransactions: outcome === "signed" ? ["late.restore"] : [], unverified: outcome === "unverified" ? 1 : 0 });
  }));
  const first = await screen(store, { accountHash: HASH });
  first().button(copy.restore)!.props.onClick!();
  const next = await refreshPaywall(store);
  // Restore may still find a paid subscription. Starting a sheet now risks a second purchase.
  expect(next().button(copy.subscribe)!.props.disabled).toBe(true);
  expect(fetch).not.toHaveBeenCalled();
  expect(store.purchase).not.toHaveBeenCalled();

  let confirm = () => {};
  if (outcome === "signed") {
    fetch.mockImplementationOnce(() => new Promise(resolve => { confirm = () => resolve(reply(RECORDED)); }));
  }
  close();
  await settle();
  expect(sent()).toEqual(outcome === "signed" ? [{ signedTransaction: "late.restore", restore: true, account: HASH }] : []);
  expect(store.finish).not.toHaveBeenCalled();
  if (outcome === "signed") {
    expect(next().html).toContain(copy.confirming);
    expect(next().button(copy.subscribe)).toBeUndefined();
    confirm();
    await settle();
    expect(store.finish).toHaveBeenCalledTimes(1);
    expect(store.finish).toHaveBeenCalledWith({ signedTransaction: "late.restore" });
  }
  expect(fetch.mock.calls.some(([path]) => path === APPLE_START_PATH)).toBe(false);
  expect(store.purchase).not.toHaveBeenCalled();
  expect(window.location.assign.mock.calls).toEqual(outcome === "signed" ? [["/account"]] : []);
  const current = next();
  expect(current.html.includes(copy.failed)).toBe(outcome === "failed");
  expect(current.html.includes(GATED_ON.nothingToRestore)).toBe(outcome === "empty");
  expect(current.button(copy.restore)!.props.disabled).toBe(false);
  if (outcome === "empty" || outcome === "failed") {
    expect(current.button(copy.subscribe)!.props.disabled).toBe(false);
  } else {
    expect(current.html).toContain(outcome === "signed" ? copy.confirming : GATED_ON.awaiting);
    expect(current.button(copy.subscribe)).toBeUndefined();
  }
});

it("roll-141 J01-2: a refresh while the server answers still ends on the account page, or offers the plans again", async () => {
  for (const [answered, line] of [[RECORDED, null], [OVER, copy.subscribe]] as const) {
    for (const cleanup of page.cleanup.splice(0)) cleanup();
    page.states = [];
    const store = plugin(); const window = stubDevice(IOS, store); const { fetch } = server(); let answer = () => {};
    store.restore.mockResolvedValue({ signedTransactions: [`jws.restoring.${line}`] });
    const first = await screen(store, { accountHash: HASH, gated: GATED_ON });
    fetch.mockImplementationOnce(() => new Promise(resolve => { answer = () => resolve(reply(answered)); }));
    first().button(copy.restore)!.props.onClick!(); await settle();
    const next = await refreshPaywall(store);
    answer(); await settle();
    expect(window.location.assign.mock.calls).toEqual(line ? [] : [["/account"]]);
    if (line) expect(next().button(copy.subscribe)!.props.disabled).toBe(false);
  }
});

it("roll-106 Q06 J01-1: one id for an attempt, given back only when nothing can have been bought", async () => {
  const attempts = (fetch: ReturnType<typeof server>["fetch"]) => fetch.mock.calls.filter(([path]) => path === APPLE_START_PATH)
    .map(([, init]) => JSON.parse(String(init?.body)) as { attempt: string; cancelled?: boolean });
  // Closed: its place is given back, and the next press is a new attempt. Failed after the sheet: kept, and the same attempt asks again (roll-122 J01-3).
  // Failed before any sheet opened: given back too.
  for (const [outcome, released, sheetOpened] of [["failed", false], ["failed", false, true], ["failed", true, false], ["cancelled", true]] as const) {
    page.states = [];
    const store = plugin(); store.purchase.mockResolvedValue({ status: outcome, sheetOpened }); stubDevice(IOS, store);
    const { fetch } = server(STARTED);
    const answer = fetch.getMockImplementation()!;
    fetch.mockImplementation(async (path, init) => JSON.parse(String(init?.body)).cancelled ? reply({ status: 200, body: { released: true } }) : answer(path, init));
    const view = await screen(store); await buyFirst(view); await buyFirst(view);
    const seen = attempts(fetch); const starts = seen.filter(a => !a.cancelled);
    expect(starts).toHaveLength(2); expect(starts[0].attempt === starts[1].attempt, outcome).toBe(!released);
    expect(seen.filter(a => a.cancelled).map(a => a.attempt)).toEqual(released ? starts.map(a => a.attempt) : []);
  }
  // Failed, then pressed again and cancelled: the first press may still have been paid, so nothing is given back.
  page.states = [];
  const twice = plugin(); twice.purchase.mockResolvedValueOnce({ status: "failed" }).mockResolvedValue({ status: "cancelled" }); stubDevice(IOS, twice);
  const unsure = server(STARTED); const again = await screen(twice); await buyFirst(again); await buyFirst(again);
  expect(twice.purchase).toHaveBeenCalledTimes(2); expect(attempts(unsure.fetch).some(a => a.cancelled)).toBe(false);
  // The server didn't hear that it was closed: the same attempt goes on, so nobody is told to wait for themselves.
  page.states = [];
  const store = plugin(); store.purchase.mockResolvedValue({ status: "cancelled" }); stubDevice(IOS, store);
  const { fetch } = server(STARTED);
  const view = await screen(store); await buyFirst(view); await buyFirst(view);
  expect(new Set(attempts(fetch).map(a => a.attempt)).size).toBe(1);
});

it("roll-113 H04 J01-1: tells the server when Apple waits for approval, and tries again when it didn't hear", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const store = plugin(); store.purchase.mockResolvedValue({ status: "pending" }); stubDevice(IOS, store);
  const { fetch } = server(STARTED); const answer = fetch.getMockImplementation()!; let up = false;
  const bodies = () => fetch.mock.calls.filter(([path]) => path === APPLE_START_PATH).map(([, init]) => JSON.parse(String(init?.body)) as { attempt: string; productId: string; waiting?: boolean });
  fetch.mockImplementation(async (path, init) => JSON.parse(String(init?.body)).waiting ? reply(up ? { status: 200, body: { held: true } } : { status: 503 }) : answer(path, init));
  const mounted = screen(store); await vi.advanceTimersByTimeAsync(1); const pressed = buyFirst(await mounted); await vi.advanceTimersByTimeAsync(1); await pressed;
  const [started, first] = bodies(); expect(first).toEqual({ productId: started.productId, attempt: started.attempt, account: null, waiting: true }); expect(bodies()).toHaveLength(2);
  up = true; await vi.advanceTimersByTimeAsync(2_000); expect(bodies()).toHaveLength(3);
  await vi.advanceTimersByTimeAsync(600_000); expect(bodies()).toHaveLength(3);
});

it("roll-113 H04 J01-2: lets go of a purchase that is over and whose account has gone, and offers the plans again", async () => {
  const over = { status: 409, body: { recorded: false, reason: "over" } };
  for (const [held, answers] of [[["jws.old"], [over]], [["jws.old", "jws.other"], [over, { status: 409, body: { recorded: false, reason: "needs_support" } }]]] as const) {
    for (const cleanup of page.cleanup.splice(0)) cleanup();
    page.states = [];
    const store = plugin(); store.unfinished.mockResolvedValue({ signedTransactions: [...held], unverified: 0 }); stubDevice(IOS, store);
    const { fetch } = server(STARTED); const left: { status: number; body: object }[] = [...answers];
    fetch.mockImplementation(async () => reply(left.shift() ?? over));
    const view = await screen(store, { gated: GATED_ON }); await settle();
    expect(store.finish.mock.calls.map(([one]) => one.signedTransaction)).toEqual(["jws.old"]);
    // Anything else still held keeps the plans away.
    expect(view().button(copy.subscribe) !== undefined).toBe(held.length === 1);
    expect(window.location.assign).not.toHaveBeenCalled();
  }
});

it("roll-106 Q07 J01-2: looks again when Subscribe is pressed, so an earlier purchase that has moved on opens no second sheet", async () => {
  for (const [held, line] of [[{ signedTransactions: ["jws.moved.on"], unverified: 0 }, copy.confirming], [{ signedTransactions: [], unverified: 1 }, GATED_ON.awaiting],
    [{ signedTransactions: [], unverified: 0, waiting: [{ productId: "uk.keepwise.family.yearly", account: HASH }] }, GATED_ON.uncertain]] as const) {
    for (const cleanup of page.cleanup.splice(0)) cleanup(); // The earlier screen has gone.
    page.states = [];
    const store = plugin(); stubDevice(IOS, store); const { fetch } = server(STARTED, OUTSTANDING);
    const view = await screen(store, { gated: GATED_ON, accountHash: HASH });
    const press = view().button(copy.subscribe)!.props.onClick!;
    await settle();
    store.unfinished.mockResolvedValue(held as never);
    press(); await settle();
    expect(store.purchase, line).not.toHaveBeenCalled(); expect(fetch.mock.calls.some(([path]) => path === APPLE_START_PATH), line).toBe(false);
    expect(view().html).toContain(line);
  }
});

it("roll-106 Q07 J01-1: without the approvals for buying, the screen keeps Restore and Manage and sells nothing", async () => {
  vi.doMock("@/lib/trust/claims-slim.generated.json", () => {
    const buying = [APPLE_PAYWALL_COPY.terms, APPLE_PAYWALL_COPY.monthly, APPLE_PAYWALL_COPY.yearly, APPLE_PAYWALL_COPY.subscribe].map(line => line.id as string);
    const signed = claims.map(c => /^CLM-393-0(0[1-9]|1[0-3])$/.test(c.id) ? { ...c, status: buying.includes(c.id) ? "pending-ben" : "approved", approvedBy: "Ben", approvedOn: "2026-12-28", recordedBy: "test", complete: true } : c);
    return { claims: signed, default: { claims: signed } };
  });
  vi.resetModules();
  try {
    vi.stubEnv("KEEPWISE_PREVIEW", ""); vi.stubEnv("KEEPWISE_RELEASE", "r1"); vi.stubEnv("KEEPWISE_APPLE_IAP", ""); vi.stubEnv("APPLE_IAP_ENVIRONMENT", "Production");
    const all = await import("@/lib/apple-iap/copy");
    expect(all.applePaywallCopy()).toBeNull();
    expect(all.appleRecoveryCopy()).toMatchObject({ restore: copy.restore, manage: copy.manage, subscribe: null, terms: null });
    page.ua = IOS; stubDevice(IOS, null);
    const html = await paywallPage();
    expect(html).toContain(copy.restore); expect(html).toContain(copy.manage); expect(html).not.toContain(copy.subscribe); expect(html).not.toContain(copy.terms);
  } finally { vi.doUnmock("@/lib/trust/claims-slim.generated.json"); vi.resetModules(); }
});
