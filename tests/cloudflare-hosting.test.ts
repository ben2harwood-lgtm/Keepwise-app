import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const wranglerText = readFileSync("wrangler.jsonc", "utf8");
const wrangler = JSON.parse(wranglerText);
const pkg = JSON.parse(readFileSync("package.json", "utf8"));

describe("Cloudflare Workers hosting config", () => {
  it("keeps dashboard settings across deploys and sets none itself", () => {
    expect(wrangler.keep_vars).toBe(true);
    expect(wrangler).not.toHaveProperty("vars");
  });

  it("keeps the required compatibility flags", () => {
    expect(wrangler.compatibility_flags).toEqual(
      expect.arrayContaining(["nodejs_compat", "global_fetch_strictly_public"]),
    );
  });

  it("holds no settings or keys", () => {
    for (const marker of ["STRIPE_", "SUPABASE_", "BILLING_MODE", "whsec_", "sk_"]) {
      expect(wranglerText).not.toContain(marker);
    }
  });

  it("answers only on our own domain, never on a public workers.dev or preview address", () => {
    expect(wrangler.workers_dev).toBe(false);
    expect(wrangler.preview_urls).toBe(false);
  });

  it("keeps request logs off, as the privacy notice promises (change the notice first)", () => {
    expect(wrangler.observability).toEqual({ enabled: false });
    expect(wrangler).not.toHaveProperty("logpush");
    expect(wrangler).not.toHaveProperty("tail_consumers");
  });

  it("pins Next and has the Cloudflare scripts", () => {
    expect(pkg.dependencies.next).toBe("16.4.5");
    expect(pkg.scripts).toHaveProperty("build:cloudflare");
    expect(pkg.scripts).toHaveProperty("preview:cloudflare");
  });
});
