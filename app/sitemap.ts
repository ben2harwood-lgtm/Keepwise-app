import type { MetadataRoute } from "next";
import { PUBLIC_PAGES, isSearchPage, liveSearchOrigin, searchOrigin } from "../lib/search";
export { PUBLIC_PAGES, searchMetadata } from "../lib/search";
import { AREAS } from "../lib/topics/areas";
import { getPlatformEntries } from "../lib/topics/platforms";
import { getGuides } from "../lib/guides";
import { getEvidenceCards } from "../lib/trust/evidence";
import { TRUST_PAGES } from "../components/trust/TrustShell";

/** Release audits pass both sales states. Opening sales never widens search. */
export function sitemapPaths(_sales?: boolean): string[] {
  const paths = [
    ...PUBLIC_PAGES,
    ...AREAS.map((a) => `/topics/${a.slug}`),
    ...getGuides().map((g) => `/guides/${g.slug}`),
    ...getPlatformEntries().map((p) => `/apps/${p.slug}`),
    ...TRUST_PAGES.map((p) => p.href),
    ...getEvidenceCards().map((c) => `/trust/evidence/${c.slug}`),
  ];
  return paths.filter(isSearchPage);
}

export function canonicalSitemap(approvedOrigin: string | null): MetadataRoute.Sitemap {
  const origin = searchOrigin(approvedOrigin);
  return origin ? sitemapPaths().map((path) => ({ url: origin + path })) : [];
}

export default function sitemap(): MetadataRoute.Sitemap {
  return canonicalSitemap(liveSearchOrigin());
}
