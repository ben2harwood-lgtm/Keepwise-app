import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "../../middleware";
import { isStoreApp, isStoreAppBlockedPath } from "../../lib/store-app";

const APP_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 KeepWiseApp/1 (ios)";
const SAFARI_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 Version/26.1 Mobile/15E148 Safari/604.1";

it.each([undefined, "1"])("serves deletion in R1 and refuses it in R0 with LAUNCH_ALL=%s", (launchAll) => {
  vi.stubEnv("LAUNCH_ALL", launchAll);
  try {
    for (const ua of [APP_UA, "KeepWiseApp/1 (android)", SAFARI_UA]) {
      const status = (method: string, path: string) => middleware(new NextRequest("https://keepwise.uk" + path, {
        method, headers: { "user-agent": ua },
      })).status;
      for (const [method, path] of [["GET", "/account/delete"], ["POST", "/auth/delete-account"]]) {
        vi.stubEnv("KEEPWISE_RELEASE", "r1");
        expect(status(method, path), path).toBe(200);
        expect(isStoreAppBlockedPath(path), path).toBe(false);
        vi.stubEnv("KEEPWISE_RELEASE", "r0");
        expect(status(method, path), path).toBe(404);
      }
      vi.stubEnv("KEEPWISE_RELEASE", undefined);
      if (!launchAll) expect(status("GET", "/account/delete")).toBe(404);
      if (ua !== SAFARI_UA) {
        vi.stubEnv("KEEPWISE_RELEASE", "r1");
        expect(status("GET", "/account/delete/extra")).toBe(404);
        expect(status("POST", "/auth/delete-account/extra")).toBe(404);
        expect(status("POST", "/auth/%64elete-account/")).toBe(launchAll ? 200 : 404);
      }
    }
    for (const path of ["/account", "/auth/sign-out", "/emergency"]) {
      expect(isStoreAppBlockedPath(path), path).toBe(false);
    }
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
    // /pricing is held off the launch list until checkout opens, so the browser check uses the checkout page.
    const browser = middleware(new NextRequest("https://keepwise.uk/checkout/system", { headers: { "user-agent": SAFARI_UA } }));
    expect(browser.status).not.toBe(404);
    if (browser.status === 200) expect(browser.headers.get("vary")).toBe("User-Agent");
    const guide = middleware(new NextRequest("https://keepwise.uk/emergency", { headers: { "user-agent": APP_UA } }));
    expect(guide.status).not.toBe(404);
  });

  it.each([
    [APP_UA, "r1", 404],
    [SAFARI_UA, "r1", 200],
    [SAFARI_UA, "r0", 404],
  ] as const)("prevents caching buying routes for %s in %s", (ua, release, status) => {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    try {
      for (const path of ["/pricing", "/checkout/system", "/gift", "/api/billing/checkout"]) {
        const response = middleware(new NextRequest(`https://keepwise.uk${path}`, { headers: { "user-agent": ua } }));
        // /pricing answers 404 to everyone while it is held off the launch list (checkout not open).
        expect(response.status, path).toBe(path === "/pricing" ? 404 : status);
        expect(response.headers.get("vary"), path).toBe("User-Agent");
        expect(response.headers.get("cache-control"), path).toBe("no-store");
      }
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("prevents caching other store app 404s", () => {
    const response = middleware(new NextRequest("https://keepwise.uk/missing", { headers: { "user-agent": APP_UA } }));
    expect(response.status).toBe(404);
    expect(response.headers.get("vary")).toBe("User-Agent");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});

it.each([undefined, "", "r0", "r1", "r2", " R3 "])("keeps account creation and deletion together for %s", release => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  vi.stubEnv("LAUNCH_ALL", undefined);
  try {
    for (const ua of [APP_UA, SAFARI_UA]) {
      const status = (path: string) => middleware(new NextRequest("https://keepwise.uk" + path, {
        headers: { "user-agent": ua },
      })).status;
      const signIn = status("/sign-in");
      expect(signIn).toBe(release?.trim().toLowerCase() === "r1" ? 200 : 404); // Unsupported releases (r2, R3) fail closed (PR 352).
      for (const path of ["/auth/request", "/library/household", "/account/delete", "/auth/delete-account"]) {
        expect(status(path), path).toBe(signIn);
      }
    }
  } finally { vi.unstubAllEnvs(); }
});

it("keeps just the public deletion request page during an R0 rollback", () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r0");
  vi.stubEnv("KEEPWISE_DELETION_ROLLBACK", "1");
  try {
    const status = (path: string) => middleware(new NextRequest("https://keepwise.uk" + path)).status;
    expect(status("/account/delete")).toBe(200);
    for (const path of ["/auth/request", "/sign-in", "/auth/delete-account", "/account/delete/other"]) expect(status(path)).toBe(404);
  } finally { vi.unstubAllEnvs(); }
});
