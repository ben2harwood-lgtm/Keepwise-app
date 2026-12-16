import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "../../middleware";
import { isStoreApp, isStoreAppBlockedPath } from "../../lib/store-app";

const APP_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 KeepWiseApp/1 (ios)";
const SAFARI_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 Version/26.1 Mobile/15E148 Safari/604.1";

it.each([undefined, "1"])("holds both deletion routes for store apps with LAUNCH_ALL=%s", (launchAll) => {
  vi.stubEnv("LAUNCH_ALL", launchAll);
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  try {
    for (const [method, path] of [["GET", "/account/delete"], ["POST", "/auth/delete-account"], ["POST", "/auth/%64elete-account/"]]) {
      for (const ua of [APP_UA, "KeepWiseApp/1 (android)"]) {
        const request = new NextRequest(`https://keepwise.uk${path}`, { method, headers: { "user-agent": ua } });
        expect(middleware(request).status, path).toBe(404);
      }
      expect(isStoreAppBlockedPath(path), path).toBe(true);
    }
    for (const path of ["/account", "/auth/sign-out", "/emergency"]) {
      expect(isStoreAppBlockedPath(path), path).toBe(false);
    }
    const browser = new NextRequest("https://keepwise.uk/auth/delete-account", { method: "POST", headers: { "user-agent": SAFARI_UA } });
    expect(middleware(browser).status).toBe(200);
  } finally {
    vi.unstubAllEnvs();
  }
});

describe("store apps never reach the buying routes", () => {
  it("knows the app by its user agent", () => {
    expect(isStoreApp(APP_UA)).toBe(true);
    expect(isStoreApp(SAFARI_UA)).toBe(false);
    expect(isStoreApp(null)).toBe(false);
  });

  it("matches the buying paths however they are written", () => {
    for (const p of ["/pricing", "/Pricing/", "//pricing", "/guides/../pricing", "/%70ricing", "/checkout/system", "/api/billing/checkout"]) {
      expect(isStoreAppBlockedPath(p), p).toBe(true);
    }
    for (const p of ["/", "/guides", "/pricing-guide", "/library/check", "/account", "/emergency"]) {
      expect(isStoreAppBlockedPath(p), p).toBe(false);
    }
  });

  it("middleware answers 404 to the app, including Next's client-side fetches", () => {
    for (const path of ["/pricing", "/checkout/system", "/api/billing/checkout"]) {
      const res = middleware(new NextRequest(`https://keepwise.uk${path}`, { headers: { "user-agent": APP_UA, rsc: "1" } }));
      expect(res.status, path).toBe(404);
    }
  });

  it("middleware leaves browsers and the app's other pages alone", () => {
    const browser = middleware(new NextRequest("https://keepwise.uk/pricing", { headers: { "user-agent": SAFARI_UA } }));
    expect(browser.status).not.toBe(404);
    if (browser.status === 200) expect(browser.headers.get("vary")).toBe("User-Agent");
    const guide = middleware(new NextRequest("https://keepwise.uk/emergency", { headers: { "user-agent": APP_UA } }));
    expect(guide.status).not.toBe(404);
  });
});
