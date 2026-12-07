import { byType } from "../content";

/**
 * Public entry data for each platform guide (brief KW-AG-102). Only the guide's title and frontmatter summary
 * reach these public pages: the member guide body never leaves lib/content.ts through here.
 */
export interface PlatformEntry {
  slug: string;
  name: string;
  title: string;
  summary: string;
  ageBands: string[];
  updatedAt: string;
}

/** The short platform name: the part of the title before " — ", or the whole title. */
export function platformName(title: string): string {
  const cut = title.indexOf(" — ");
  return (cut === -1 ? title : title.slice(0, cut)).trim();
}

export function getPlatformEntries(): PlatformEntry[] {
  return byType("platform")
    .map(({ slug, title, summary, ageBands, updatedAt }) => ({
      slug,
      name: platformName(title),
      title,
      summary,
      ageBands: [...ageBands],
      updatedAt,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "en-GB"));
}

export function getPlatformEntry(slug: string): PlatformEntry | undefined {
  return getPlatformEntries().find((e) => e.slug === slug);
}
