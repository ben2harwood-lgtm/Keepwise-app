// A7: the way to the iPhone purchase screen. Pages that would offer the website's membership link to /app/membership
// instead, in the iPhone app only, and only while Apple sales are open there. Everywhere else nothing changes.
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { APPLE_PAYWALL_PATH } from "@/lib/apple-iap/config";
import { appleSalesOpen } from "@/lib/apple-iap/review";
import { APPLE_MEMBERSHIP_LINK, appleLinkFor, appleOfferTo } from "@/lib/apple-iap/link";
import { LibraryLockedView } from "@/components/LibraryLocked";

const database = vi.hoisted(() => ({ now: null as unknown }));
vi.mock("@/lib/db", () => ({ getDb: () => database.now }));
const words = vi.hoisted(() => ({ ready: true }));
vi.mock("@/lib/apple-iap/copy", async original => {
  const real = await original<typeof import("@/lib/apple-iap/copy")>();
  return { ...real, applePaywallCopy: () => words.ready ? real.applePaywallCopy() : null };
});
const asked = vi.hoisted(() => ({ ua: "", host: "preview.example.test" }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "user-agent": asked.ua, host: asked.host }) }));

const IOS = "Mozilla/5.0 (iPhone) Mobile KeepWiseApp/1 (ios)";
const ANDROID = "Mozilla/5.0 (Linux; Android 14) Mobile KeepWiseApp/1 (android)";
const WEB = "Mozilla/5.0 (iPhone) Mobile Safari";
const LINK = `href="${APPLE_PAYWALL_PATH}"`;

afterEach(() => {
  vi.unstubAllEnvs();
  asked.ua = "";
  database.now = null;
  words.ready = true;
});

it("links only in the iPhone app with Apple sales open, as the screen and the start route decide", async () => {
  vi.stubEnv("KEEPWISE_PREVIEW", "1");
  vi.stubEnv("KEEPWISE_APPLE_IAP", "");
  for (const ua of [IOS, ANDROID, WEB, null]) expect(appleLinkFor(ua, "keepwise.uk"), `off ${ua}`).toBe(false);
  vi.stubEnv("KEEPWISE_APPLE_IAP", "1");
  expect(appleLinkFor(IOS, "preview.example.test")).toBe(true);
  for (const ua of [ANDROID, WEB, null]) expect(appleLinkFor(ua, "preview.example.test"), `on ${ua}`).toBe(false);
  expect(appleLinkFor(IOS, "keepwise.uk")).toBe(false); // Sales held closed there (the quiet opening).
  // Without the screen's approved words there is no screen to lead to, open sales or not.
  words.ready = false;
  expect(appleSalesOpen("preview.example.test")).toBe(true);
  expect(appleLinkFor(IOS, "preview.example.test")).toBe(false);
  // Uses the very switch the purchase screen opens by.
  expect(readFileSync("lib/apple-iap/link.ts", "utf8")).toMatch(/isIosStoreApp\(userAgent\) && appleSalesOpen\(host\) && applePaywallCopy\(\) !== null/);
  expect(readFileSync("app/app/membership/page.tsx", "utf8")).toMatch(/appleSalesOpen\(/);
});

it("offers it only to an adult the start route would let buy, and any doubt means no offer", async () => {
  vi.stubEnv("KEEPWISE_PREVIEW", "1");
  vi.stubEnv("KEEPWISE_APPLE_IAP", "1");
  const rpc = vi.fn(async (..._: unknown[]): Promise<{ data: unknown; error: unknown }> => ({ data: null, error: null }));
  database.now = { rpc };
  const adult = { id: "0b0c6f3e-6a4b-4c1e-9f7a-2d3e4f5a6b7c" };
  for (const ua of [ANDROID, WEB]) { asked.ua = ua; expect(await appleOfferTo(adult), ua).toBe(false); expect(await appleOfferTo(null), ua).toBe(false); }
  expect(rpc).not.toHaveBeenCalled();
  asked.ua = IOS;
  expect(await appleOfferTo(null)).toBe(true); // Signed out: the screen asks them to sign in first.
  expect(await appleOfferTo(adult)).toBe(true);
  expect(rpc).toHaveBeenCalledWith("kwa_billing_source", { adult: adult.id, sharing: false });
  for (const why of ["apple", "stripe", "checkout_open", "pending", "household", "founding", "gift"]) {
    rpc.mockResolvedValue({ data: why, error: null });
    expect(await appleOfferTo(adult), why).toBe(false);
  }
  rpc.mockResolvedValue({ data: null, error: {} });
  expect(await appleOfferTo(adult)).toBe(false);
  rpc.mockRejectedValue(new Error("offline"));
  expect(await appleOfferTo(adult)).toBe(false);
  database.now = null;
  expect(await appleOfferTo(adult)).toBe(false);
  vi.stubEnv("KEEPWISE_APPLE_IAP", "");
  expect(await appleOfferTo(null)).toBe(false);
});

it("the locked library offers the purchase screen in its place, with the web's own link words, and nothing changes without it", () => {
  const cases = [{ email: null }, { email: "a@example.test" }, { email: "a@example.test", standing: "ended" as const },
    { email: "a@example.test", returned: true }, { email: "a@example.test", standing: "confirming" as const }];
  for (const props of cases) {
    const label = JSON.stringify(props);
    const off = renderToStaticMarkup(<LibraryLockedView sales={false} {...props} />);
    expect(renderToStaticMarkup(<LibraryLockedView sales={false} apple={false} {...props} />), label).toBe(off);
    expect(off, label).not.toContain(LINK);
    const on = renderToStaticMarkup(<LibraryLockedView sales={false} apple {...props} />);
    const offered = !props.returned && (!props.standing || props.standing === "ended");
    expect(on.includes(LINK), label).toBe(offered);
    if (offered) {
      // Not marked as a website offer, so the app's own guard leaves it showing, and no "can't be bought here" beside it.
      expect(on, label).toMatch(new RegExp(`<p data-apple-offer="true"><a [^>]*${LINK}[^>]*>${APPLE_MEMBERSHIP_LINK}</a></p>`));
      expect(on, label).not.toContain("can’t be bought here");
    }
  }
  expect(APPLE_MEMBERSHIP_LINK).toBe("See the membership");
  expect(readFileSync("components/StandingNote.tsx", "utf8")).toContain(">See the membership</Link>");
  expect(readFileSync("components/LibraryLocked.tsx", "utf8")).toMatch(/apple=\{await appleOfferTo\(user\)\}/);
});

it("the account page links to the purchase screen where the website offers its membership, only with the switch", () => {
  const page = readFileSync("app/account/page.tsx", "utf8");
  expect(page).toMatch(/const appleOffer = !reviewScreen && !unavailable && await appleOfferTo\(session\.user\);/);
  const links = page.split("\n").filter(line => line.includes("APPLE_PAYWALL_PATH}>{APPLE_MEMBERSHIP_LINK}"));
  expect(links).toHaveLength(2);
  expect(links[0]).toMatch(/\{appleOffer && own\.kind === "ended" && <p data-apple-offer>/);
  expect(links[1]).toMatch(/\{purchases\.length === 0 && appleOffer && <span data-apple-offer>/);
  for (const line of links) expect(line).not.toContain("data-kw-buy");
});

it("the account page in the iPhone app always links Restore, and neither app is sent a gift or Pricing link (roll-112 Q01 J01-7, J01-9)", async () => {
  const page = readFileSync("app/account/page.tsx", "utf8");
  expect(page).toMatch(/const restoreScreen = appleRecoveryOn\(\) && isIosStoreApp\(.*\) \? appleRecoveryCopy\(\)\?\.restore : null;/);
  expect(page).toContain("{restoreScreen && <p data-apple-restore><Link prefetch={false} href={APPLE_PAYWALL_PATH}>{restoreScreen}</Link></p>}");
  for (const line of page.split("\n").filter(line => line.includes('href="/gift"'))) expect(line).toContain("!storeApp");
  const { SiteHeader } = await import("@/components/SiteHeader");
  expect(readFileSync("app/terms/page.tsx", "utf8")).toContain("{!storeApp && <><span data-kw-buy>{planPrices()}</span>");
  expect(renderToStaticMarkup(<SiteHeader storeApp />)).not.toContain('href="/pricing"');
  // Every page made for each request says who is asking, except those the apps are refused.
  for (const file of ["account/page", "account/receipt/page", "sign-in/page", "plan/page", "founding/page", "emails/unsubscribe/page", "library/layout", "terms/page", "privacy/page"]) {
    for (const tag of readFileSync(`app/${file}.tsx`, "utf8").match(/<SiteHeader[^>]*>/g)!) expect(tag, file).toContain("storeApp=");
  }
});
