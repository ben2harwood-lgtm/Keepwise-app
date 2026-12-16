import type { Metadata, MetadataRoute } from "next";
import { brand } from "../lib/brand";
import { isLaunchPath, isStudyBuild } from "../lib/launch";
import { isPreviewSite } from "../lib/preview";
import { isFreeSitePath } from "../lib/release";
import { AREAS } from "../lib/topics/areas";
import { getPlatformEntries } from "../lib/topics/platforms";
import { getGuides } from "../lib/guides";
import { getEvidenceCards } from "../lib/trust/evidence";
import { TRUST_PAGES } from "../components/trust/TrustShell";

/** Search candidates exclude the personalised plan, even though R0 serves it. */
export const PUBLIC_PAGES = [
  "/", "/start", "/checklist", "/sample", "/first-hour", "/code-word", "/emergency",
  "/what-you-get", "/how-it-works", "/guides", "/topics", "/everything-we-cover", "/terms", "/privacy",
] as const;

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
  return paths.filter((p) => isFreeSitePath(p) && isLaunchPath(p));
}

/** An app URL or a sales release alone is never search approval. */
function searchOrigin(approvedOrigin: string | null): string | null {
  const release = process.env.KEEPWISE_RELEASE?.trim().toLowerCase();
  if (release !== "r0" && release !== "r1") return null;
  if (isPreviewSite() || isStudyBuild() || process.env.LAUNCH_ALL === "1") return null;
  if (!approvedOrigin || !approvedOrigin.startsWith("https://") || !URL.canParse(approvedOrigin)
    || new URL(approvedOrigin).origin !== approvedOrigin) return null;
  if (brand.url !== approvedOrigin && brand.url !== approvedOrigin + "/") return null;
  return approvedOrigin;
}

/** Rehearse per-page metadata offline. Never infer eligibility from a route prefix. */
export function searchMetadata(path: string, approvedOrigin: string | null = null): Metadata {
  const origin = searchOrigin(approvedOrigin);
  if (!origin || !sitemapPaths().includes(path)) return { robots: { index: false, follow: false } };
  return { alternates: { canonical: origin + path }, robots: { index: true, follow: true } };
}

export function canonicalSitemap(approvedOrigin: string | null): MetadataRoute.Sitemap {
  const origin = searchOrigin(approvedOrigin);
  return origin ? sitemapPaths().map((path) => ({ url: origin + path })) : [];
}

export default function sitemap(): MetadataRoute.Sitemap {
  // Ben has not yet approved a canonical origin and indexing.
  return canonicalSitemap(null);
}
