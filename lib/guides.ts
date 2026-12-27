import fs from "node:fs";
import path from "node:path";
import { publishedScamTexts } from "../content/guides/scam-texts";
import { readRecord, text, validDay } from "../contracts/primitives";
import { byType, type ContentDoc } from "./content";
import { parseFrontmatter } from "./frontmatter";
import { getArea, type TopicArea } from "./topics/areas";

/**
 * Public funnel guides (Team 8, lane in docs/LANES.md). One MDX file per guide in content/guides/, served free at
 * /guides/[slug]. Unlike member library guides, the whole body is public. Each guide lists the official pages it
 * was checked against, with links, and the date it was last checked.
 */
export interface GuideSource {
  title: string;
  url: string;
  /** Consultation of this particular page, independent of the guide edit date. */
  consultedOn?: string;
  makerHelp?: boolean;
}

export interface Guide extends ContentDoc {
  /** "Setup guide", "Scam guide", "AI guide". */
  kind: string;
  /** Slug of the topic area the guide sits in (lib/topics/areas.ts). */
  areaSlug: string;
  sourceLinks: GuideSource[];
  /** A recorded walkthrough of this guide. Only date and device are public. */
  deviceTest?: { date: string; device: string; record: string };
  /** Browser tab, link-preview and calendar-reminder title, when the page heading could give away a watched child
   * (Astra roll-11 Q04 J01-1). The page heading stays `title`. */
  tabTitle?: string;
  /** The meta description, when the summary could give away a watched child (shown in link previews). */
  metaDescription?: string;
}

const GUIDES_DIR = path.join(process.cwd(), "content", "guides");

function extras(slug: string): Pick<Guide, "kind" | "areaSlug" | "sourceLinks" | "deviceTest" | "tabTitle" | "metaDescription"> {
  const file = path.join(GUIDES_DIR, `${slug}.mdx`);
  const data = fs.existsSync(file) ? parseFrontmatter(fs.readFileSync(file, "utf8")).data : {};
  const links = Array.isArray(data.sourceLinks) ? data.sourceLinks : [];
  return {
    kind: typeof data.kind === "string" ? data.kind : "Guide",
    tabTitle: typeof data.tabTitle === "string" && data.tabTitle.trim() ? data.tabTitle.trim() : undefined,
    metaDescription: typeof data.metaDescription === "string" && data.metaDescription.trim() ? data.metaDescription.trim() : undefined,
    areaSlug: typeof data.area === "string" ? data.area : "",
    deviceTest: readRecord<NonNullable<Guide["deviceTest"]>>(data.deviceTest, {
      date: validDay, device: text(100), record: text(500),
    }) ?? undefined,
    sourceLinks: links
      .filter((link: GuideSource) => typeof link?.title === "string" && link.title.trim()
        && typeof link.url === "string" && link.url.startsWith("https://") && URL.canParse(link.url))
      .map(({ title, url, consultedOn, makerHelp }: GuideSource) => ({
        title, url, makerHelp: makerHelp === true,
        consultedOn: validDay(consultedOn) ? consultedOn : undefined,
      })),
  };
}

let cache: Guide[] | null = null;

/** Every guide, in frontmatter `order`. */
export function getGuides(): Guide[] {
  cache ??= byType("guide").map((doc) => ({ ...doc, ...extras(doc.slug) }));
  const scamTexts = publishedScamTexts();
  return scamTexts.length ? [...cache, ...scamTexts] : cache;
}

/** The title for the browser tab, link previews and calendar reminders. */
export const guideTabTitle = (guide: Guide) => guide.tabTitle ?? guide.title;

/** The meta description for link previews and search. */
export const guideMetaDescription = (guide: Guide) => guide.metaDescription ?? guide.summary;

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
