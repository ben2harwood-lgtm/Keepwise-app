import { unstable_getResponseFromNextConfig } from "next/experimental/testing/server";
import { afterEach, expect, it, vi } from "vitest";
import { sameOriginPost } from "../lib/auth/policy";
import nextConfig from "../next.config.mjs";

const origin = "https://keepwise.example";
const unsubscribe = "/emails/unsubscribe?u=test-user&k=radar&t=test-signature";

afterEach(() => vi.unstubAllEnvs());

async function pagePolicy(url: string) {
  const response = await unstable_getResponseFromNextConfig({
    url,
    nextConfig: await nextConfig("phase-test"),
  });
  return response.headers.get("Referrer-Policy");
}

it.each([
  "/account",
  "/account/delete",
  "/account/receipt?purchase=test-intent",
  unsubscribe,
  "/library/emails",
])("keeps the referrer on-site for %s", async (url) => {
  expect(await pagePolicy(url)).toBe("same-origin");
});

it.each([
  ["/account", "/api/account/membership", "action=cancel"],
  ["/account", "/api/account/membership", "action=refund&invoice=test-invoice"],
  ["/account", "/api/account/refund", "action=request&purchase=test-intent"],
  ["/account/delete", "/auth/delete-account", "confirm=delete"],
  ["/account", "/auth/sign-out", ""],
  ["/library/emails", "/api/notices/choices", "form=emails&checkin=on"],
  [unsubscribe, "/api/notices/unsubscribe", "from=page&u=test-user&k=radar&t=test-signature"],
])("preserves the form origin from %s to %s (%s)", async (page, action, fields) => {
  vi.stubEnv("APP_URL", origin);
  function formPost(policy: string | null) {
    // With no-referrer, even a same-origin form navigation sends the literal Origin: null.
    return new Request(origin + action, {
      method: "POST",
      headers: policy === "same-origin" ? { Origin: origin, Referer: origin + page } : { Origin: "null" },
      body: new URLSearchParams(fields),
    });
  }

  expect(sameOriginPost(formPost("no-referrer"))).toBe(false);
  expect(sameOriginPost(formPost(await pagePolicy(page)))).toBe(true);
});
