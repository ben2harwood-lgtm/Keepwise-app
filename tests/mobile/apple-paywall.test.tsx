// A7-1: the iPhone purchase screen, its flag, its pending wording, the transaction stub, and the store guard.
import { readFileSync } from "node:fs";
import vm from "node:vm";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { claims } from "@/content/claims/register.json";
import { APPLE_PRODUCT_IDS, APPLE_TRANSACTION_PATH, accountToken, appleIapEnabled, isIosStoreApp } from "@/lib/apple-iap/config";
import { APPLE_PAYWALL_COPY, applePaywallCopy, type ApplePaywallCopy } from "@/lib/apple-iap/copy";
import { STORE_APP_BLOCKED, isStoreAppBlockedPath } from "@/lib/store-app";
import { serve as middleware } from "../../middleware";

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
    if (!(at in page.states)) page.states[at] = initial;
    return [page.states[at], (value: unknown) => { page.states[at] = value; }];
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
const PRODUCTS = [
  { id: "uk.keepwise.family.yearly", displayName: "Family yearly", displayPrice: "£12.34 test", periodUnit: "year", periodValue: 1 },
  { id: "uk.keepwise.family.monthly", displayName: "Family monthly", displayPrice: "£5.67 test", periodUnit: "month", periodValue: 1 },
  { id: "uk.keepwise.familyplus.yearly", displayName: "Weekly", displayPrice: "£1.00", periodUnit: "week", periodValue: 1 },
];

function plugin() {
  return {
    products: vi.fn(async () => ({ products: PRODUCTS })),
    purchase: vi.fn(async () => ({ status: "verified", signedTransaction: "jws.signed.tx" })),
    restore: vi.fn(async () => ({ signedTransactions: ["jws.restored"] })),
    manageSubscriptions: vi.fn(async () => {}),
    addListener: vi.fn(async () => ({ remove: async () => {} })),
  };
}

function stubDevice(userAgent: string, store: object | null) {
  vi.stubGlobal("navigator", { userAgent });
  vi.stubGlobal("window", { Capacitor: { Plugins: store ? { AppleStore: store } : {} } });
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

it("holds until A7-3: never on outside the preview site, whatever else is set", () => {
  vi.stubEnv("KEEPWISE_APPLE_IAP", "1");
  for (const release of ["", "r1"]) {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    vi.stubEnv("KEEPWISE_PREVIEW", "");
    expect(appleIapEnabled()).toBe(false);
    vi.stubEnv("KEEPWISE_PREVIEW", "1");
    expect(appleIapEnabled()).toBe(true);
  }
  expect(readFileSync("lib/apple-iap/config.ts", "utf8")).toMatch(/HOLD, remove in A7-3/);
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
  for (const file of ["components/apple/ApplePaywall.tsx", "lib/apple-iap/config.ts", "lib/apple-iap/copy.ts", "app/app/membership/page.tsx"]) {
    expect(readFileSync(file, "utf8"), file).not.toMatch(/£|\bpence\b|from "[^"]*pricing"/);
  }
});

it("registers every line as pending and shows the screen's wording on the preview only until Ben approves", () => {
  for (const { id, wording } of Object.values(APPLE_PAYWALL_COPY)) {
    expect(id).toMatch(/^CLM-393-\d{3}$/);
    const entry = claims.filter(c => c.id === id);
    expect(entry).toHaveLength(1);
    expect(entry[0]).toMatchObject({ wording, status: "pending-ben", sources: ["lib/apple-iap/copy.ts"] });
  }
  vi.stubEnv("KEEPWISE_PREVIEW", "");
  expect(applePaywallCopy()).toBeNull();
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
  expect(request(IOS).status).toBe(404);
});

it("with the flag on outside preview (after the hold), the screen still needs the launch list", async () => {
  vi.doMock("@/lib/apple-iap/config", async original => ({
    ...await original<typeof import("@/lib/apple-iap/config")>(), appleIapEnabled: () => true,
  }));
  vi.resetModules();
  const { serve: gated } = await import("../../middleware");
  const { isLaunchPath } = await import("@/lib/launch");
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  expect(isLaunchPath("/app/membership")).toBe(false);
  expect(gated(new NextRequest("https://keepwise.uk/app/membership", { headers: { "user-agent": IOS } })).status).toBe(404);
  vi.stubEnv("LAUNCH_ALL", "1");
  expect(gated(new NextRequest("https://keepwise.uk/app/membership", { headers: { "user-agent": IOS } })).status).toBe(200);
  vi.doUnmock("@/lib/apple-iap/config");
});

it("shows StoreKit's price and period, and buys only with the account id as appAccountToken", async () => {
  const { ApplePaywall } = await import("@/components/apple/ApplePaywall");
  const store = plugin();
  const fetch = vi.fn(async () => new Response(null, { status: 501 }));
  vi.stubGlobal("fetch", fetch);
  stubDevice(IOS, store);
  const html = await render(<ApplePaywall copy={copy} productIds={APPLE_PRODUCT_IDS} accountToken={ACCOUNT} />);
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
  await sendTransaction("jws.signed.tx");
  expect(fetch).toHaveBeenCalledWith(APPLE_TRANSACTION_PATH, expect.objectContaining({
    method: "POST", body: JSON.stringify({ signedTransaction: "jws.signed.tx" }),
  }));
  const source = readFileSync("components/apple/ApplePaywall.tsx", "utf8");
  expect(source).toMatch(/store\.purchase\(\{ productId, appAccountToken: accountToken \}\)/);
  expect(source).toMatch(/if \(!store \|\| !accountToken \|\| busy\) return;/);
  expect(source).not.toMatch(/\.finish\(/);
});

it("asks the person to sign in first and shows no buy button without an account", async () => {
  const { ApplePaywall } = await import("@/components/apple/ApplePaywall");
  const store = plugin();
  stubDevice(IOS, store);
  const html = await render(<ApplePaywall copy={copy} productIds={APPLE_PRODUCT_IDS} accountToken={null} />);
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
    const html = await render(<ApplePaywall copy={copy} productIds={APPLE_PRODUCT_IDS} accountToken={ACCOUNT} />);
    expect(html).toContain(copy.unavailable);
    expect(store.products).not.toHaveBeenCalled();
    expect(store.addListener).not.toHaveBeenCalled();
  }
});

it("the transaction route is a stub: 404 with the flag off, 501 with it on, granting nothing", async () => {
  const { POST } = await import("@/app/api/billing/apple/transaction/route");
  vi.stubEnv("KEEPWISE_APPLE_IAP", "");
  expect((await POST()).status).toBe(404);
  vi.stubEnv("KEEPWISE_APPLE_IAP", "1");
  expect((await POST()).status).toBe(404); // The hold: not outside preview.
  vi.stubEnv("KEEPWISE_PREVIEW", "1");
  const response = await POST();
  expect(response.status).toBe(501);
  expect(await response.json()).toEqual({ error: "not yet" });
  expect(readFileSync("app/api/billing/apple/transaction/route.ts", "utf8")).not.toMatch(/getDb|supabase|request\.(json|text)/);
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
  // eslint-disable-next-line @typescript-eslint/no-require-imports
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
      const name = selector.match(/^\[([\w-]+)\]$/)![1];
      for (let at: El | null = this; at; at = at.parentElement) if (at.attrs.has(name)) return at;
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

function guarded(html: string, pathname: string, userAgent: string) {
  const body = parse(html);
  const all = (node: Node): Node[] => [node, ...((node as El).childNodes ?? []).flatMap(all)];
  const document = {
    body, documentElement: { classList: { contains: () => true, add() {} } }, getElementById: () => ({}),
    createTreeWalker(root: El, show: number) {
      const nodes = root.childNodes.flatMap(all).filter(node => show & (1 << (node.nodeType - 1)));
      return { nextNode: () => nodes.shift() };
    },
  };
  const window = { navigator: { userAgent }, history: { pushState() {}, replaceState() {} }, addEventListener() {} };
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
  const html = await render(<ApplePaywall copy={copy} productIds={APPLE_PRODUCT_IDS} accountToken={ACCOUNT} />);
  expect(html).toContain("<p>£79.99 a year</p>");
  expect(html).toContain("data-kw-apple-paywall");
  expect(guarded(html, "/app/membership", IOS).hidden("£79.99 a year")).toBe(false);
  for (const path of ["/app/membership/", "/app/membershipx", "/terms", "/account", "/pricing"]) {
    expect(guarded(html, path, IOS).hidden("£79.99 a year"), path).toBe(true);
  }
  for (const ua of [ANDROID, WEB, "Mozilla/5.0 (ios)"]) expect(guarded(html, "/app/membership", ua).hidden("£79.99 a year"), ua).toBe(true);
  // Outside the screen's root, the same page and app still hide a membership price.
  const outside = html.replace("data-kw-apple-paywall=\"\"", "");
  expect(guarded(outside, "/app/membership", IOS).hidden("£79.99 a year")).toBe(true);
});
