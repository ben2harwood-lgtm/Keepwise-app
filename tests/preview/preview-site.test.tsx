import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { serve as middleware } from "../../middleware";
import { isPreviewSite } from "../../lib/preview";
import { PreviewBanner } from "../../components/PreviewBanner";
import { stripeConfig } from "../../lib/billing/fulfilment";

afterEach(() => { vi.unstubAllEnvs(); });

const run = (path: string) => middleware(new NextRequest(new URL(path, "https://example.invalid")));

describe("preview build (lib/preview.ts)", () => {
  it("is off unless KEEPWISE_PREVIEW is 1", () => {
    expect(isPreviewSite(undefined)).toBe(false);
    expect(isPreviewSite("0")).toBe(false);
    expect(isPreviewSite("1")).toBe(true);
  });

  it("serves unpublished pages with noindex on every response", () => {
    vi.stubEnv("KEEPWISE_PREVIEW", "1");
    for (const path of ["/", "/concierge", "/admin", "/library/first-phone"]) {
      const response = run(path);
      expect(response.status).toBe(200);
      expect(response.headers.get("x-robots-tag")).toContain("noindex");
    }
  });

  it("disallows all crawling in robots.txt", async () => {
    vi.stubEnv("KEEPWISE_PREVIEW", "1");
    const response = run("/robots.txt");
    expect(await response.text()).toBe("User-agent: *\nDisallow: /\n");
  });

  it("never takes payments, even with complete Stripe settings", () => {
    vi.stubEnv("BILLING_MODE", "live");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_abc123");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", `whsec_${"a".repeat(32)}`);
    vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_abc");
    expect(stripeConfig()).not.toBeNull();
    vi.stubEnv("KEEPWISE_PREVIEW", "1");
    expect(stripeConfig()).toBeNull();
  });

  it("shows the banner only on a preview build", () => {
    expect(renderToStaticMarkup(<PreviewBanner />)).toBe("");
    vi.stubEnv("KEEPWISE_PREVIEW", "1");
    expect(renderToStaticMarkup(<PreviewBanner />)).toContain("Preview, not the live site");
  });

  it("leaves the ordinary launch list alone without the flag", () => {
    expect(run("/concierge").status).toBe(404);
    expect(run("/").headers.get("x-robots-tag")).toBeNull();
  });
});
