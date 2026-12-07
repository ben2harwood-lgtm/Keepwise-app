import { afterEach, describe, expect, it, vi } from "vitest";
import sitemap, { sitemapPaths } from "../app/sitemap";
import { isLaunchPath } from "../lib/launch";
import { isFreeSitePath } from "../lib/release";

afterEach(() => { vi.unstubAllEnvs(); });

describe("sitemap", () => {
  it("lists only served public pages, including the nine topics and every platform page", () => {
    const paths = sitemapPaths(true);
    for (const p of paths) expect(isLaunchPath(p), p).toBe(true);
    expect(paths.filter((p) => p.startsWith("/topics/"))).toHaveLength(9);
    expect(paths.some((p) => p.startsWith("/apps/"))).toBe(true);
    expect(paths).toContain("/everything-we-cover");
    expect(paths.some((p) => p.startsWith("/guides/"))).toBe(true);
    expect(paths.some((p) => /^\/(account|library|checkout|sign-in|api)/.test(p))).toBe(false);
  });

  it("on the R0 site lists free pages only, without pricing", () => {
    const paths = sitemapPaths(false);
    for (const p of paths) expect(isFreeSitePath(p), p).toBe(true);
    expect(paths).not.toContain("/pricing");
  });

  it("builds absolute URLs from the brand URL", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "");
    for (const entry of sitemap()) expect(entry.url).toMatch(/^https?:\/\//);
  });
});
