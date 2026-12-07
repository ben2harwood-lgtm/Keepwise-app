import { byType } from "../content";
import { getArea, type TopicArea } from "./areas";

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
  /** The topic area this platform sits in. */
  areaSlug: string;
}

/** Device and network guides sit in "Devices and home network"; the AI chatbots guide in "AI"; the rest are apps. */
const AREA_OF: Record<string, string> = {
  "apple-screen-time": "devices-and-home",
  "google-family-link": "devices-and-home",
  "broadband-router": "devices-and-home",
  "school-devices": "devices-and-home",
  "ai-chatbots": "ai",
};

export function areaFor(entry: PlatformEntry): TopicArea {
  return getArea(entry.areaSlug) ?? getArea("apps-games-and-social")!;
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
      areaSlug: AREA_OF[slug] ?? "apps-games-and-social",
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "en-GB"));
}

export function getPlatformEntry(slug: string): PlatformEntry | undefined {
  return getPlatformEntries().find((e) => e.slug === slug);
}
