import { afterEach, expect, it, vi } from "vitest";
import robots from "../app/robots";
import sitemap, { canonicalSitemap, searchMetadata, sitemapPaths } from "../app/sitemap";
import { SHARE_METADATA } from "../lib/search";
import { isLaunchPath } from "../lib/launch";
import { isFreeSitePath } from "../lib/release";

vi.mock("../lib/brand", async (importOriginal) => {
  const { brand } = await importOriginal<typeof import("../lib/brand")>();
  return { brand: { ...brand, url: "https://families.example" } };
});

afterEach(() => vi.unstubAllEnvs());

it("keeps the same concrete free search candidates when sales are shown", () => {
  const paths = sitemapPaths(true);
  expect(paths).toEqual(sitemapPaths(false));
  expect(paths).toEqual(expect.arrayContaining([
    "/guides/first-iphone", "/guides/first-android", "/guides/screen-time-agreement",
  ]));
  expect(new Set(paths).size).toBe(paths.length);
  expect(paths).not.toContain("/plan");
  for (const path of paths) {
    expect(isFreeSitePath(path) && isLaunchPath(path), path).toBe(true);
    expect(path).toMatch(/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/);
  }
});

it.each(["", "r0", "r1"])("a configured HTTPS site alone cannot publish a sitemap (%s)", (release) => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  expect(sitemap()).toEqual([]);
});

it("disallows crawling without advertising a host or sitemap", () => {
  expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
});

it("only proposes indexing exact free pages on the approved origin", () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  const origin = "https://families.example";
  const held = { robots: { index: false, follow: false } };
  for (const path of ["/guides/first-iphone", "/guides/first-android", "/guides/screen-time-agreement"]) {
    expect(searchMetadata(path)).toEqual(held);
    expect(searchMetadata(path, origin)).toEqual({
      alternates: { canonical: origin + path }, robots: { index: true, follow: true },
      openGraph: { ...SHARE_METADATA.openGraph, url: origin + path },
    });
  }
  for (const path of ["/plan", "/pricing", "/library", "/checkout/system", "/account", "/api/events",
    "/family-pact", "/research", "/guides/missing", "/guides/first-iphone?ref=test", "//elsewhere.example"]) {
    expect(searchMetadata(path, origin), path).toEqual(held);
  }
});

it.each(["", "unknown"])("fails closed on an unspecified or unknown release (%s)", (release) => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  expect(canonicalSitemap("https://families.example")).toEqual([]);
});

it.each(["r0", "r1"])("builds canonical URLs offline only for the matching origin (%s)", (release) => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  const origin = "https://families.example";
  expect(canonicalSitemap(origin)).toEqual(sitemapPaths().map(path => ({ url: origin + path })));
  for (const other of ["http://families.example", "https://other.example", origin + "/path", origin + "?q=1"]) {
    expect(canonicalSitemap(other)).toEqual([]);
  }
});

it.each(["KEEPWISE_PREVIEW", "KEEPWISE_STUDY", "LAUNCH_ALL"])("excludes %s from search", (flag) => {
  vi.stubEnv("KEEPWISE_RELEASE", "r0");
  vi.stubEnv(flag, "1");
  expect(canonicalSitemap("https://families.example")).toEqual([]);
});
