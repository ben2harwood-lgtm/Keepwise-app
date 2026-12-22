import { readFileSync } from "node:fs";
import path from "node:path";
import type { CapabilityManifest } from "../../contracts/capability";
import { parseFrontmatter } from "../../lib/frontmatter";
import { getGuides } from "../../lib/guides";
import { isLaunchPath } from "../../lib/launch";
import { getPlatformCatalogue } from "../../lib/catalogue";
import { getAddedGuides, getCourses, getTools } from "../../lib/member/content";
import type { Course, Tool } from "../../lib/member/types";
import type { SearchEntry, SearchKind } from "./search";
import { ALL_MENU_ITEMS, type MenuItem } from "../../lib/member/menu";
import { approved as copyApproved } from "../../lib/household/copy";

type LegacyGuide = { id: string; title: string; terms: string[] };
type Sources = {
  manifest: readonly CapabilityManifest[];
  guides: readonly LegacyGuide[];
  courses: readonly Course[];
  tools: readonly Tool[];
  /** Free public guides at /guides/[slug]. */
  freeGuides?: readonly { slug: string; title: string; summary: string }[];
  /** Open pages with no record of their own. */
  pages?: readonly SearchEntry[];
};

/**
 * Everyday words a parent types, for pages whose own title and summary say it another way. Never shown.
 * From the placement plan (dashboard/placement/place.js, each open feature's search words).
 */
const EVERYDAY: Record<string, string> = {
  "/guides/hacked-account-or-lost-phone": "hacked hack locked password stolen lost police",
  "/guides/cyberbullying": "bully bullying bullied bullies abuse picked on left out nasty messages",
  "/guides/deepfake-of-your-child": "deepfake deepfakes blackmail sextortion nude nudes naked photo picture image threat police fake ai",
  "/guides/nudify-apps": "blackmail sextortion nude nudes naked photo picture image threat nudify undress",
  "/guides/what-a-photo-gives-away": "photo photos picture image location metadata",
  "/guides/hi-mum-texts": "scam scammed money message",
  "/guides/parcel-texts": "scam scammed qr code link message website fake parcel delivery",
  "/guides/screen-time-agreement": "bedtime evening",
  "/guides/broadband-router": "porn adult content filter block website wifi",
  "/library/platforms/broadband-router": "porn adult content filter block website wifi",
  "/guides/ai-chatbots": "chatgpt gemini copilot character ai chatbot which ai",
  // This week's steps
  "/library/tools/household-plan": "plan next step to do list start where do i start worried this week steps",
  // Phone times
  "/library/tools/screen-routine": "bedtime sleep screen time limit evening downtime holiday night won't wont addicted hours turn off wifi phone times",
  // Our rules on paper
  "/library/tools/caregiver-sheet": "babysitter childminder nanny grandparent sitter carer carer sheet sleepover rules print rules on paper",
  "/library/tools/family-agreement": "rules agreement promises",
  "/library/tools/new-app-decision": "new app",
  // The four existing pages that stay as they are
  "/library/practice": "practise practice conversation what do i say argument talk refuse scary nightmares upset",
  "/library/tools/gaming-spending": "robux v-bucks roblox fortnite in-app spent spend purchase purchases buying buy bought money pocket money cost loot box",
  "/library/tools/ai-homework-agreement": "homework ai cheating chatgpt school teacher",
  "/library/tools/independence-review": "older independence trust more freedom",
  // Family code word
  "/code-word": "voice clone fake call impersonate family password phrase code word",
  // The member menu's open launch features (lib/member/menu.ts), by the words parents use for them.
  "/library/household#routines": "phone times phone time bedtime phones away school night weekend holiday night",
  "/library/household#carer-brief": "carer carers carer sheet carer brief babysitter babysitting childminder nanny grandparent sitter rules on paper print",
  "/library/household#keep-a-copy": "keep a copy copy backup back up save download new phone move phone restore bring your plan",
  "/library/household#check-in": "check-in check in checkin review family meeting",
  "/library/whats-changing": "family updates updates update news what's changed what's changing changes",
  "/library/courses": "next lesson lesson lessons course courses learn",
  "/library/programmes": "programme programmes step by step",
  "/library/platforms": "app guides app guide apps device guides devices consoles console guides",
};

/**
 * Pages that exist but whose feature is off on 3 January (dashboard/placement/PLAN.md, "On or off on 3 January").
 * Setup Navigator belongs to This device, which opens later.
 */
const OFF_AT_LAUNCH = new Set(["/library/tools/setup-navigator"]);

/** Open pages with no record of their own to index. Titles are the dashboard's approved names. */
const PAGES: readonly SearchEntry[] = [
  { id: "page:practice", kind: "tool", title: "Practise a conversation", href: "/library/practice", terms: [] },
  { id: "page:code-word", kind: "tool", title: "Family code word", href: "/code-word", terms: [] },
];

/**
 * The member menu's launch features that have no record of their own, under the menu's own names (no new words).
 * Each is listed only while its page is open and, for a grouped item, while its approval group is open. Items found
 * another way stay out: the code word and practice (PAGES), Find official help (always first for help words) and
 * capabilities (listed from their own released manifests).
 */
const MENU_PAGES: Readonly<Record<string, SearchKind>> = {
  times: "tool", rules: "tool", copy: "tool", checkin: "tool", changed: "guide", courses: "guide", programmes: "guide", guides: "guide",
};
export function menuPages(approved: (group: NonNullable<MenuItem["group"]>) => boolean = copyApproved): SearchEntry[] {
  return ALL_MENU_ITEMS.filter((item) => MENU_PAGES[item.id] && !item.feature && (!item.group || approved(item.group)))
    .map((item) => ({ id: `menu:${item.id}`, kind: MENU_PAGES[item.id], title: item.label, href: item.href, terms: [] }));
}

const SLUG = /^[a-z\d]+(?:-[a-z\d]+)*$/;

/** Absence of metadata is compatible only with the older guarded library and its launch allowlist. */
function legacyVisible(record: object): boolean {
  const legacy = record as Record<string, unknown>;
  return legacy.visibility === undefined
    && (legacy.status === undefined || legacy.status === "published")
    && (legacy.reviewStatus === undefined || legacy.reviewStatus === "published")
    && (legacy.release === undefined || legacy.release === "enabled");
}

export function buildSearchIndex({ manifest, guides, courses, tools, freeGuides = [], pages = [] }: Sources, launchPath = isLaunchPath): SearchEntry[] {
  const entries: SearchEntry[] = [];

  for (const guide of guides) {
    if (!SLUG.test(guide.id) || !legacyVisible(guide)) continue;
    const href = `/library/platforms/${guide.id}`;
    if (launchPath(href)) entries.push({ id: `guide:${guide.id}`, kind: "guide", title: guide.title, href, terms: guide.terms });
  }

  for (const guide of freeGuides) {
    if (!SLUG.test(guide.slug) || !legacyVisible(guide)) continue;
    const href = `/guides/${guide.slug}`;
    if (launchPath(href)) entries.push({ id: `free-guide:${guide.slug}`, kind: "guide", title: guide.title, href, terms: [guide.summary] });
  }

  for (const course of courses) {
    if (!SLUG.test(course.id) || !legacyVisible(course)) continue;
    const href = `/library/courses/${course.id}`;
    if (!launchPath(href)) continue;
    for (const [index, lesson] of course.lessons.entries()) {
      if (!legacyVisible(lesson)) continue;
      // The course player opens the lesson named in the fragment (components/MemberCourse.tsx, lessonFromHash).
      entries.push({ id: `lesson:${course.id}:${index}`, kind: "lesson", title: lesson.title, href: `${href}#lesson-${index + 1}`,
        context: course.title, terms: [course.summary] });
    }
  }

  for (const tool of tools) {
    if (!SLUG.test(tool.id) || !legacyVisible(tool)) continue;
    const href = `/library/tools/${tool.id}`;
    if (launchPath(href)) entries.push({ id: `tool:${tool.id}`, kind: "tool", title: tool.title, href, terms: [tool.summary] });
  }

  for (const item of manifest) {
    if (item.id === "KW133" || !SLUG.test(item.slug) || item.reviewStatus !== "published" || item.release !== "enabled") continue;
    const href = `/library/x/${item.slug}`;
    if (launchPath(href)) entries.push({ id: item.id, kind: item.mode === "guide" ? "guide" : "tool",
      title: item.title, href, terms: item.searchTerms ?? [] });
  }
  for (const page of pages) if (launchPath(page.href.split("#", 1)[0])) entries.push(page);
  return entries.filter(({ href }) => !OFF_AT_LAUNCH.has(href)).map((entry) => EVERYDAY[entry.href] ? { ...entry, keywords: EVERYDAY[entry.href] } : entry);
}

function visibleGuides(): LegacyGuide[] {
  const prepared = new Map(getAddedGuides().map((guide) => [guide.id, guide]));
  return getPlatformCatalogue().flatMap((guide) => {
    if (!SLUG.test(guide.slug)) return [];
    if (guide.coverage === "prepared-guide") {
      const record = prepared.get(guide.slug);
      if (!record || !legacyVisible(record)) return [];
    } else {
      try {
        const file = path.join(process.cwd(), "content", "platforms", `${guide.slug}.mdx`);
        const { data } = parseFrontmatter(readFileSync(file, "utf8"));
        if (data.slug !== guide.slug || data.type !== "platform" || !legacyVisible(data)) return [];
      } catch {
        return [];
      }
    }
    return [{ id: guide.slug, title: guide.title, terms: [...guide.topicTags, guide.summary] }];
  });
}

/** Server-side projection. The client receives small index rows, never the authoring corpus. */
export function loadSearchIndex(manifest: readonly CapabilityManifest[]): SearchEntry[] {
  return buildSearchIndex({ manifest, guides: visibleGuides(), courses: getCourses(), tools: getTools(), freeGuides: getGuides(), pages: [...PAGES, ...menuPages()] });
}
