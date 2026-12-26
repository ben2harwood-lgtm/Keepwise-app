import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import robots from "../app/robots";
import sitemap, { searchMetadata, sitemapPaths } from "../app/sitemap";
import { SHARE_METADATA } from "../lib/search";
import { generateMetadata as guideMetadata } from "../app/guides/[slug]/page";
import { generateMetadata as appMetadata } from "../app/apps/[slug]/page";
import { GuidePage } from "../components/guides/GuidePage";
import { TopicAreaPage } from "../components/topics/TopicAreaPage";
import { PlatformEntryPage } from "../components/topics/PlatformEntryPage";
import Guides from "../app/guides/page";
import Topics from "../app/topics/page";
import { brand } from "../lib/brand";
import { getGuide, getGuides } from "../lib/guides";
import { AREAS } from "../lib/topics/areas";
import { getPlatformEntry } from "../lib/topics/platforms";
import { isLaunchPath } from "../lib/launch";
import { isFreeSitePath } from "../lib/release";
import { skipAuditsFor } from "../scripts/gate/crawl.mjs";

vi.mock("../components/Mdx", () => ({ Mdx: () => null }));
vi.mock("../lib/brand", async (importOriginal) => {
  const { brand } = await importOriginal<typeof import("../lib/brand")>();
  return { brand: { ...brand, url: "https://keepwise.uk" } };
});

const origin = "https://keepwise.uk";
const guide = getGuide("first-iphone")!;
const entry = getPlatformEntry("whatsapp")!;
const held = { robots: { index: false, follow: false } };

beforeEach(() => {
  vi.stubEnv("KEEPWISE_RELEASE", "r0");
  vi.stubEnv("KEEPWISE_SEARCH_LIVE", "1");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function assertClosed() {
  expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
  expect(sitemap()).toEqual([]);
  expect(searchMetadata("/")).toEqual(held);
  expect(renderToStaticMarkup(<GuidePage guide={guide} />)).not.toContain("application/ld+json");
}

it.each([undefined, "0", "true", " 1"])("keeps search closed with flag %s", (value) => {
  vi.stubEnv("KEEPWISE_SEARCH_LIVE", value);
  assertClosed();
});

it.each(["KEEPWISE_PREVIEW", "KEEPWISE_STUDY", "LAUNCH_ALL"])("holds %s even with opt-in", (key) => {
  vi.stubEnv(key, "1");
  assertClosed();
});

it.each(["", "unknown"])("holds release %s even with opt-in", (value) => {
  vi.stubEnv("KEEPWISE_RELEASE", value);
  assertClosed();
});

it("holds a different deployment origin", () => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://other.example");
  const original = brand.url;
  Object.assign(brand, { url: "https://other.example" });
  try { assertClosed(); } finally { Object.assign(brand, { url: original }); }
});

it.each(["r0", "r1"])("publishes only exact, free, served paths in %s", (release) => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  const paths = sitemapPaths();
  expect(paths).toEqual(expect.arrayContaining(["/", "/guides/first-iphone", "/topics/ai", "/apps/whatsapp"]));
  expect(sitemap()).toEqual(paths.map(path => ({ url: origin + path })));
  expect(robots()).toEqual({
    rules: { userAgent: "*", disallow: "/", allow: paths.map(path => path + "$") },
    sitemap: origin + "/sitemap.xml",
  });
  for (const path of paths) {
    expect(isFreeSitePath(path) && isLaunchPath(path), path).toBe(true);
    expect(searchMetadata(path)).toEqual({
      alternates: { canonical: origin + path }, robots: { index: true, follow: true },
      openGraph: { ...SHARE_METADATA.openGraph, url: origin + path },
    });
  }
  for (const path of ["/account", "/library", "/library/first-phone", "/checkout/system", "/plan",
    "/pricing", "/gift", "/api/events", "/research", "/course", "/family-pact", "/guides/new", "/topics/ai/draft"]) {
    expect(paths).not.toContain(path);
    expect(searchMetadata(path)).toEqual(held);
  }
});

it("does not grant a new guide search access just because its parent is free", () => {
  const guides = getGuides();
  guides.push({ ...guide, slug: "unlisted-draft" });
  try {
    expect(sitemap().some(row => row.url.endsWith("/unlisted-draft"))).toBe(false);
    expect(searchMetadata("/guides/unlisted-draft")).toEqual(held);
  } finally { guides.pop(); }
});

it("keeps Lighthouse crawlability checks on with an exact allow-list", () => {
  expect(skipAuditsFor({ robotsTxt: "User-agent: *\nAllow: /$\nDisallow: /\n" })).toEqual([]);
});

it("opts real HTML routes into canonical metadata", async () => {
  for (const [slug, generate, prefix] of [
    [guide.slug, guideMetadata, "/guides/"], [entry.slug, appMetadata, "/apps/"],
  ] as const) {
    expect(await generate({ params: Promise.resolve({ slug }) })).toMatchObject({
      alternates: { canonical: origin + prefix + slug }, robots: { index: true, follow: true },
    });
  }
});

it("renders sourced, linked JSON-LD on guides, topics and platforms", () => {
  const pages = [
    [<GuidePage guide={guide} />, "/guides/first-iphone", guide.title, guide.updatedAt],
    [<PlatformEntryPage entry={entry} />, "/apps/whatsapp", entry.title, entry.updatedAt],
    [<Guides />, "/guides", "Free guides for families", "2026-12-15"],
    [<Topics />, "/topics", `Everything ${brand.name} covers`, "2026-12-13"],
    ...AREAS.map(area => [<TopicAreaPage area={area} />, "/topics/" + area.slug, area.name, "2026-12-13"] as const),
  ] as const;
  for (const [page, path, headline, dateModified] of pages) {
    const raw = renderToStaticMarkup(page).match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1];
    expect(raw, path).toBeTruthy();
    const [org, article, crumbs] = JSON.parse(raw!)["@graph"];
    expect(org).toMatchObject({ "@type": "Organization", name: brand.name, url: origin, founder: { name: "Ben" } });
    expect(article).toMatchObject({ "@type": "Article", headline, dateModified, url: origin + path,
      author: { name: brand.name, "@type": "Organization" } });
    expect(crumbs["@type"]).toBe("BreadcrumbList");
    expect(crumbs.itemListElement.at(-1)).toMatchObject({ name: headline, item: origin + path });
    for (const [i, crumb] of crumbs.itemListElement.entries()) {
      expect(crumb.position).toBe(i + 1);
      expect(sitemap()).toContainEqual({ url: crumb.item });
    }
  }
});

it("escapes script delimiters in the JSON-LD", () => {
  const html = renderToStaticMarkup(<GuidePage guide={{ ...guide, title: "</script><test>" }} />);
  expect(html).toContain("\\u003c/script>\\u003ctest>");
});

it("opts in each sitemap page individually while the root layout holds all other routes", async () => {
  vi.resetModules(); // Static metadata is evaluated when each page module loads.
  const { metadata } = await import("../app/layout");
  expect(metadata).toMatchObject(held);
  const routes = import.meta.glob<{
    metadata?: import("next").Metadata;
    generateMetadata?: (props: { params: Promise<{ slug: string }> }) => Promise<import("next").Metadata>;
  }>("../app/**/page.tsx");
  for (const { url } of sitemap()) {
    const path = new URL(url).pathname;
    const route = routes[`../app${path === "/" ? "" : path}/page.tsx`]
      ?? routes[`../app${path.slice(0, path.lastIndexOf("/"))}/[slug]/page.tsx`];
    expect(route, path).toBeDefined();
    const page = await route();
    const params = Promise.resolve({ slug: path.split("/").at(-1)! });
    const result = page.generateMetadata ? await page.generateMetadata({ params }) : page.metadata;
    expect(result, path).toMatchObject({ alternates: { canonical: url }, robots: { index: true, follow: true } });
  }
});
