import type { MetadataRoute } from "next";
import { brand } from "../lib/brand";
import { salesShown, isFreeSitePath } from "../lib/release";
import { AREAS } from "../lib/topics/areas";
import { getPlatformEntries } from "../lib/topics/platforms";
import { getGuides } from "../lib/guides";
import { getEvidenceCards } from "../lib/trust/evidence";
import { TRUST_PAGES } from "../components/trust/TrustShell";

/**
 * Sitemap of the public pages a search engine should find. Only pages this deployment serves: on the free-only
 * R0 site the free pages alone, otherwise the free pages plus pricing. Member pages are never listed.
 */
export const PUBLIC_PAGES = [
  "/", "/start", "/checklist", "/sample", "/first-hour", "/code-word", "/family-pact", "/emergency",
  "/what-you-get", "/how-it-works", "/guides", "/topics", "/everything-we-cover", "/terms", "/privacy",
] as const;

export function sitemapPaths(sales: boolean = salesShown()): string[] {
  const paths = [
    ...PUBLIC_PAGES,
    ...AREAS.map((a) => `/topics/${a.slug}`),
    ...getGuides().map((g) => `/guides/${g.slug}`),
    ...getPlatformEntries().map((p) => `/apps/${p.slug}`),
    ...TRUST_PAGES.map((p) => p.href),
    ...getEvidenceCards().map((c) => `/trust/evidence/${c.slug}`),
    ...(sales ? ["/pricing"] : []),
  ];
  return paths.filter((p) => sales || isFreeSitePath(p));
}

export default function sitemap(): MetadataRoute.Sitemap {
  const base = brand.url.replace(/\/+$/, "");
  return sitemapPaths().map((path) => ({ url: `${base}${path === "/" ? "" : path}` || base }));
}
