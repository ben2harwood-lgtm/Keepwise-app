import { readFileSync } from "node:fs";
import path from "node:path";
import type { CapabilityManifest } from "../../contracts/capability";
import { parseFrontmatter } from "../../lib/frontmatter";
import { getGuides } from "../../lib/guides";
import { isLaunchPath } from "../../lib/launch";
import { getPlatformCatalogue } from "../../lib/catalogue";
import { getAddedGuides, getCourses, getTools } from "../../lib/member/content";
import type { Course, Tool } from "../../lib/member/types";
import type { SearchEntry } from "./search";

type LegacyGuide = { id: string; title: string; terms: string[] };
type Sources = {
  manifest: readonly CapabilityManifest[];
  guides: readonly LegacyGuide[];
  courses: readonly Course[];
  tools: readonly Tool[];
  /** Free public guides at /guides/[slug]. */
  freeGuides?: readonly { slug: string; title: string; summary: string }[];
};

/** Everyday words a parent types, for pages whose own title and summary say it another way. Never shown. */
const EVERYDAY: Record<string, string> = {
  "/guides/hacked-account-or-lost-phone": "hacked hack locked password stolen lost police",
  "/guides/cyberbullying": "bully bullying bullied bullies abuse",
  "/guides/deepfake-of-your-child": "blackmail sextortion nude nudes naked photo picture image threat police",
  "/guides/nudify-apps": "blackmail sextortion nude nudes naked photo picture image threat",
  "/guides/what-a-photo-gives-away": "photo photos picture image location",
  "/guides/hi-mum-texts": "scam scammed money message",
  "/guides/parcel-texts": "scam scammed qr code link message website fake",
  "/guides/screen-time-agreement": "bedtime evening",
  "/library/tools/screen-routine": "bedtime evening sleep",
  "/library/tools/caregiver-sheet": "babysitter nanny childminder sitter carer grandparent",
};

const SLUG = /^[a-z\d]+(?:-[a-z\d]+)*$/;

/** Absence of metadata is compatible only with the older guarded library and its launch allowlist. */
function legacyVisible(record: object): boolean {
  const legacy = record as Record<string, unknown>;
  return legacy.visibility === undefined
    && (legacy.status === undefined || legacy.status === "published")
    && (legacy.reviewStatus === undefined || legacy.reviewStatus === "published")
    && (legacy.release === undefined || legacy.release === "enabled");
}

export function buildSearchIndex({ manifest, guides, courses, tools, freeGuides = [] }: Sources, launchPath = isLaunchPath): SearchEntry[] {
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
  return entries.map((entry) => EVERYDAY[entry.href] ? { ...entry, terms: [...entry.terms, EVERYDAY[entry.href]] } : entry);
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
  return buildSearchIndex({ manifest, guides: visibleGuides(), courses: getCourses(), tools: getTools(), freeGuides: getGuides() });
}
