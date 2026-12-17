import { unstable_getResponseFromNextConfig } from "next/experimental/testing/server";
import { expect, it } from "vitest";
import nextConfig from "../next.config.mjs";

it.each([
  "/account",
  "/account/delete",
  "/account/receipt?purchase=test-intent",
  "/emails/unsubscribe?u=test-user&k=radar&t=test-signature",
  "/library/emails",
])("suppresses the referrer on %s", async (url) => {
  const response = await unstable_getResponseFromNextConfig({
    url,
    nextConfig: await nextConfig("phase-test"),
  });
  expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
});
