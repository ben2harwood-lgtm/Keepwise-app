import { unstable_getResponseFromNextConfig } from "next/experimental/testing/server";
import { expect, it, vi } from "vitest";
import { PROBE_BASES } from "../features/browser-check/logic/probe";
import nextConfig, { contentSecurityPolicy } from "../next.config.mjs";

// Red-team B1: hardening headers on every public page; route handlers keep their own stricter values.
async function headersFor(url: string, config = nextConfig) {
  const response = await unstable_getResponseFromNextConfig({ url, nextConfig: await config("phase-test") });
  return response.headers;
}

const PAGES = ["/", "/sample", "/code-word", "/emergency", "/first-hour", "/library", "/pricing", "/sign-in",
  "/guides/first-iphone", "/topics", "/trust", "/terms", "/privacy", "/checkout/system"];

it.each(PAGES)("sets the hardening headers on %s", async (url) => {
  const headers = await headersFor(url);
  expect(headers.get("Strict-Transport-Security")).toBe("max-age=31536000; includeSubDomains");
  expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
  expect(headers.get("X-Frame-Options")).toBe("DENY");
  expect(headers.get("Permissions-Policy")).toBe("camera=(), microphone=(), geolocation=(), payment=()");
  expect(headers.get("Content-Security-Policy")).toBe(contentSecurityPolicy());
  expect(headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
});

it("allows only the pinned probe images on the browser check in all-routes QA", async () => {
  const path = "/library/x/browser-check";
  const policy = "Content-Security-Policy";
  const ordinary = contentSecurityPolicy();
  expect((await headersFor(path)).get(policy)).toBe(ordinary);

  vi.stubEnv("KEEPWISE_RELEASE", "");
  vi.stubEnv("LAUNCH_ALL", "1");
  vi.resetModules();
  try {
    const { default: qaConfig } = await import("../next.config.mjs");
    const probes = [...PROBE_BASES].filter(url => url.startsWith("https://"));
    const images = "img-src 'self' data: blob:";
    expect((await headersFor(path, qaConfig)).get(policy)).toBe(
      ordinary.replace(images, [images, ...probes].join(" ")),
    );
    expect((await headersFor("/library/x/dns-check", qaConfig)).get(policy)).toBe(ordinary);
  } finally {
    vi.unstubAllEnvs();
    vi.resetModules();
  }
});

it.each(["/account", "/account/delete", "/emails/unsubscribe", "/library/emails"])(
  "keeps the stricter same-origin referrer on %s", async (url) => {
    const headers = await headersFor(url);
    expect(headers.get("Referrer-Policy")).toBe("same-origin");
    expect(headers.get("X-Frame-Options")).toBe("DENY");
  });

it.each(["/api/account/export", "/auth/sign-out", "/api/check/echo"])(
  "leaves page-only headers to the route handler at %s", async (url) => {
    const headers = await headersFor(url);
    // A next.config value would override AUTH_HEADERS' no-referrer and the isolated checker's own policy.
    expect(headers.get("Referrer-Policy")).toBeNull();
    expect(headers.get("Content-Security-Policy")).toBeNull();
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("Strict-Transport-Security")).toBe("max-age=31536000; includeSubDomains");
  });

it("keeps the policy strict where it matters", () => {
  const policy = contentSecurityPolicy();
  expect(policy).toContain("default-src 'self'");
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).toContain("object-src 'none'");
  expect(policy).toContain("base-uri 'none'");
  expect(policy).not.toContain("'unsafe-eval'");
  expect(policy).not.toMatch(/https?:/);
  expect(policy).not.toContain("*");
  expect(contentSecurityPolicy({ plausible: true })).toContain("https://plausible.io");
});
