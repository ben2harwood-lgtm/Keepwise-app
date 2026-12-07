import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { byType, type ContentDoc } from "./content";
import { getArea, type TopicArea } from "./topics/areas";

/**
 * Public funnel guides (Team 8, lane in docs/LANES.md). One MDX file per guide in content/guides/, served free at
 * /guides/[slug]. Unlike member library guides, the whole body is public. Each guide lists the official pages it
 * was checked against, with links, and the date it was last checked.
 */
export interface GuideSource {
  title: string;
  url: string;
}

export interface Guide extends ContentDoc {
  /** "Setup guide", "Scam guide", "AI guide". */
  kind: string;
  /** Slug of the topic area the guide sits in (lib/topics/areas.ts). */
  areaSlug: string;
  sourceLinks: GuideSource[];
}

const GUIDES_DIR = path.join(process.cwd(), "content", "guides");

function extras(slug: string): Pick<Guide, "kind" | "areaSlug" | "sourceLinks"> {
  const file = path.join(GUIDES_DIR, `${slug}.mdx`);
  const data = fs.existsSync(file) ? matter(fs.readFileSync(file, "utf8")).data : {};
  const links = Array.isArray(data.sourceLinks) ? data.sourceLinks : [];
  return {
    kind: typeof data.kind === "string" ? data.kind : "Guide",
    areaSlug: typeof data.area === "string" ? data.area : "",
    sourceLinks: links
      .filter((l: unknown): l is GuideSource =>
        !!l && typeof (l as GuideSource).title === "string" && typeof (l as GuideSource).url === "string")
      .map(({ title, url }: GuideSource) => ({ title, url })),
  };
}

let cache: Guide[] | null = null;

/** Every guide, in frontmatter `order`. */
export function getGuides(): Guide[] {
  if (cache) return cache;
  cache = byType("guide").map((doc) => ({ ...doc, ...extras(doc.slug) }));
  return cache;
}

export function getGuide(slug: string): Guide | undefined {
  return getGuides().find((g) => g.slug === slug);
}

export function guideArea(guide: Guide): TopicArea | undefined {
  return getArea(guide.areaSlug);
}

/** Free guides in a topic area, in guide order (used by the /topics area pages). */
export function guidesForArea(areaSlug: string): Guide[] {
  return getGuides().filter((g) => g.areaSlug === areaSlug);
}

/**
 * The free guide for an /apps entry page: a guide that lists the platform in its frontmatter `platforms`.
 * Set-up and AI guides come before scam guides, so WhatsApp opens its settings guide, not the "hi Mum" one.
 */
export function guideForPlatform(platformSlug: string): Guide | undefined {
  const matches = getGuides().filter((g) => g.platforms.includes(platformSlug));
  return matches.find((g) => g.kind !== "Scam guide") ?? matches[0];
}
