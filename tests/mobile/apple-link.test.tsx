// A7: the way to the iPhone purchase screen. Pages that would offer the website's membership link to /app/membership
// instead, in the iPhone app only, and only while Apple sales are open there. Everywhere else nothing changes.
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { APPLE_PAYWALL_PATH } from "@/lib/apple-iap/config";
import { APPLE_MEMBERSHIP_LINK, appleLinkFor } from "@/lib/apple-iap/link";
import { LibraryLockedView } from "@/components/LibraryLocked";

const asked = vi.hoisted(() => ({ ua: "", host: "preview.example.test" }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "user-agent": asked.ua, host: asked.host }) }));

const IOS = "Mozilla/5.0 (iPhone) Mobile KeepWiseApp/1 (ios)";
const ANDROID = "Mozilla/5.0 (Linux; Android 14) Mobile KeepWiseApp/1 (android)";
const WEB = "Mozilla/5.0 (iPhone) Mobile Safari";
const LINK = `href="${APPLE_PAYWALL_PATH}"`;

afterEach(() => {
  vi.unstubAllEnvs();
  asked.ua = "";
});

it("links only in the iPhone app with Apple sales open, as the screen and the start route decide", async () => {
  vi.stubEnv("KEEPWISE_PREVIEW", "1");
  vi.stubEnv("KEEPWISE_APPLE_IAP", "");
  for (const ua of [IOS, ANDROID, WEB, null]) expect(appleLinkFor(ua, "keepwise.uk"), `off ${ua}`).toBe(false);
  vi.stubEnv("KEEPWISE_APPLE_IAP", "1");
  expect(appleLinkFor(IOS, "preview.example.test")).toBe(true);
  for (const ua of [ANDROID, WEB, null]) expect(appleLinkFor(ua, "preview.example.test"), `on ${ua}`).toBe(false);
  expect(appleLinkFor(IOS, "keepwise.uk")).toBe(false); // Sales held closed there (the quiet opening).
  // The same request answer, read from the request's own headers.
  const { appleLinkHere } = await import("@/lib/apple-iap/link");
  asked.ua = IOS;
  expect(await appleLinkHere()).toBe(true);
  asked.ua = ANDROID;
  expect(await appleLinkHere()).toBe(false);
  vi.stubEnv("KEEPWISE_APPLE_IAP", "");
  asked.ua = IOS;
  expect(await appleLinkHere()).toBe(false);
  // Uses the very switch the purchase screen opens by.
  expect(readFileSync("lib/apple-iap/link.ts", "utf8")).toMatch(/isIosStoreApp\(userAgent\) && appleSalesOpen\(host\)/);
  expect(readFileSync("app/app/membership/page.tsx", "utf8")).toMatch(/appleSalesOpen\(/);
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
  expect(readFileSync("components/LibraryLocked.tsx", "utf8")).toMatch(/apple=\{await appleLinkHere\(\)\}/);
});

it("the account page links to the purchase screen where the website offers its membership, only with the switch", () => {
  const page = readFileSync("app/account/page.tsx", "utf8");
  expect(page).toMatch(/const appleOffer = !reviewScreen && await appleLinkHere\(\);/);
  const links = page.split("\n").filter(line => line.includes("APPLE_PAYWALL_PATH}>{APPLE_MEMBERSHIP_LINK}"));
  expect(links).toHaveLength(2);
  expect(links[0]).toMatch(/\{appleOffer && own\.kind === "ended" && <p data-apple-offer>/);
  expect(links[1]).toMatch(/\{purchases\.length === 0 && appleOffer && <span data-apple-offer>/);
  for (const line of links) expect(line).not.toContain("data-kw-buy");
});
