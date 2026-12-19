import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";

vi.mock("../../lib/guard", () => ({ canAccessLibrary: vi.fn(async () => true) }));
vi.mock("../../lib/access", () => ({ getCurrentUser: vi.fn(async () => ({ id: "adult", email: "adult@example.invalid" })) }));
import { canAccessLibrary } from "../../lib/guard";
import { middleware } from "../../middleware";
import { FREE_SITE_PATHS, FREE_SITE_PREFIXES, isFreeSiteOnly, isFreeSitePath, salesShown } from "../../lib/release";
import HomePage from "../../app/page";
import ChecklistPage from "../../app/checklist/page";
import SamplePage from "../../app/sample/page";
import PlanPage from "../../app/plan/page";
import { SiteHeader } from "../../components/SiteHeader";

afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

const status = (path: string) => middleware(new NextRequest(new URL(path, "https://example.invalid"))).status;
const internalLinks = (html: string) => [...html.matchAll(/href="(\/[^"#?]*)/g)].map((m) => m[1]);

const closed = ["/pricing", "/checkout/system", "/checkout/stay-current", "/sign-in", "/auth/callback", "/account",
  "/account/receipt", "/api/account/export", "/api/account/refund", "/api/billing/checkout", "/api/billing/webhook",
  "/api/billing/local", "/library", "/library/first-phone", "/library/first-phone/pack", "/library/x/household-data",
  "/api/events", "/admin", "/concierge"];

describe("R0 free-only release (lib/release.ts)", () => {
  it("keeps the release card's exact paths and page families in sync with middleware", () => {
    const card = readFileSync("docs/release/R0-FREE-SITE.md", "utf8");
    const list = (paths: readonly string[]) => paths.map(path => `\`${path}\``).join(", ");
    expect(card.split(/\r?\n/).filter(line => /^- (Exact paths|Page families) /.test(line))).toEqual([
      `- Exact paths (${FREE_SITE_PATHS.length}) include ${list(FREE_SITE_PATHS)}.`,
      `- Page families (${FREE_SITE_PREFIXES.length}) include ${list(FREE_SITE_PREFIXES.map(p => p + "/*"))}.`,
    ]);
  });

  it("is off unless KEEPWISE_RELEASE is r0", () => {
    expect(isFreeSiteOnly(undefined)).toBe(false);
    expect(isFreeSiteOnly("r1")).toBe(false);
    expect(isFreeSiteOnly("r0")).toBe(true);
    expect(isFreeSiteOnly(" R0 ")).toBe(true);
    expect(salesShown("r0")).toBe(false);
  });

  it("serves only the free pages and closes every purchase, sign-in, account and member route, even with LAUNCH_ALL", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0");
    vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "365");
    for (const path of FREE_SITE_PATHS) expect(status(path), path).toBe(200);
    expect(status("/checklist/")).toBe(200);
    for (const path of closed) expect(status(path), path).toBe(404);
    vi.stubEnv("LAUNCH_ALL", "1");
    for (const path of closed) expect(status(path), `LAUNCH_ALL ${path}`).toBe(404);
    expect(isFreeSitePath("/robots.txt")).toBe(true);
    expect(isFreeSitePath("/start/anything")).toBe(false);
  });

  it("leaves the ordinary launch list alone when not r0", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "");
    for (const path of ["/checkout/system", "/account", "/library"]) expect(status(path), path).toBe(200);
    // /pricing is held off the launch list until checkout opens (red-team 18 Dec 2026).
    expect(status("/pricing")).toBe(404);
  });

  it("free pages link only to free pages and show no price or buy link", async () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0");
    const pages = {
      home: renderToStaticMarkup(HomePage()),
      checklist: renderToStaticMarkup(ChecklistPage()),
      sample: renderToStaticMarkup(SamplePage()),
      plan: renderToStaticMarkup(await PlanPage()),
      header: renderToStaticMarkup(<SiteHeader />),
    };
    for (const [name, html] of Object.entries(pages)) {
      for (const href of internalLinks(html)) expect(isFreeSitePath(href), `${name} -> ${href}`).toBe(true);
      expect(html, name).not.toContain("data-buy=");
    }
    expect(pages.home).not.toContain("The price");
    expect(pages.home).toContain('href="/start"');
    expect(pages.home).toContain("data-boundary");
    // Even a signed-in member cookie gets no member button on R0.
    expect(canAccessLibrary).not.toHaveBeenCalled();
  });

  it("still shows the buy link and price when sales are not closed and /pricing is listed", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "");
    expect(renderToStaticMarkup(HomePage())).not.toContain("The price");
    vi.stubEnv("LAUNCH_ALL", "1"); // stands in for /pricing back on the launch list
    const home = renderToStaticMarkup(HomePage());
    expect(home).toContain("data-buy");
    expect(home).toContain("The price");
    expect(renderToStaticMarkup(<SiteHeader />)).toContain('href="/pricing"');
  });
});

describe("R0 switch is fixed at build time", () => {
  it("next.config inlines KEEPWISE_RELEASE so prerendered pages and middleware agree", async () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0");
    const { default: nextConfig } = await import("../../next.config.mjs");
    const config = await nextConfig("phase-test");
    expect(config.env).toMatchObject({ KEEPWISE_RELEASE: "r0", KEEPWISE_STUDY: "", KEEPWISE_PREVIEW: "" });
  });
});
