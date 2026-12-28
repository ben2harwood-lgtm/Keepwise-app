import sources from "./content.generated.mjs";
import { GUIDE_CHECK_DATES_OPEN } from "./launch";

/**
 * MDX content library loader (spec §7.6). Serves the published MDX under `content/`,
 * which scripts/generate-mdx.mjs parses at build time into lib/content.generated.mjs
 * (a Worker has no project files to read), and exposes typed lookups for the gated
 * `/library/**` routes. Publication is decided at build time: the module holds only the
 * legacy library MDX that contentTrace() publishes, plus the public guides. Slugs are the
 * canonical set from `07` (the plan's deep-links resolve against these — a mismatch 404s
 * the plan).
 *
 * GUARDRAIL: content carries no child-identifiable data; it is generic guidance.
 */

export type ContentType =
  | "platform"
  | "playbook"
  | "module"
  | "ageband"
  | "conversation"
  | "currency"
  /** Public funnel guides under content/guides (Team 8), served at /guides/[slug]. */
  | "guide";

/** Canonical age bands (spec / `26` — five bands, 5–18). */
export const AGE_BANDS = ["5-10", "11-12", "13-14", "15-16", "17-18"] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

export interface ContentMeta {
  slug: string;
  type: ContentType;
  title: string;
  summary: string;
  ageBands: string[];
  platforms: string[];
  topics: string[];
  /** Preserves `18`'s grouping: "Core Five" | "Full A–G" | "Modules H–J". */
  group: string;
  order: number;
  updatedAt: string;
  sources: string[];
}

export interface ContentDoc extends ContentMeta {
  body: string;
}

function coerce(data: Record<string, unknown>, fallbackSlug: string): ContentMeta {
  const asArray = (v: unknown): string[] =>
    Array.isArray(v) ? v.map(String) : v ? [String(v)] : [];
  return {
    slug: (data.slug as string) ?? fallbackSlug,
    type: (data.type as ContentType) ?? "playbook",
    title: (data.title as string) ?? fallbackSlug,
    summary: (data.summary as string) ?? "",
    ageBands: asArray(data.ageBands),
    platforms: asArray(data.platforms),
    topics: asArray(data.topics),
    group: (data.group as string) ?? "",
    order: typeof data.order === "number" ? data.order : 999,
    updatedAt: (data.updatedAt as string) ?? "",
    sources: asArray(data.sources),
  };
}

let cache: ContentDoc[] | null = null;

/** All content docs, built once per process. */
export function allContent(): ContentDoc[] {
  if (cache) return cache;
  const docs = sources.map(({ file, data, body }) => {
    const fallbackSlug = file.slice(file.lastIndexOf("/") + 1, -".mdx".length);
    return { ...coerce(data, fallbackSlug), body };
  });
  docs.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  cache = docs;
  return docs;
}

/**
 * The frontmatter of a served content/ MDX file, by its path from the repository root (for example
 * `content/guides/<slug>.mdx`). Undefined for a file that is not served.
 */
export function contentFrontmatter(file: string): Record<string, any> | undefined {
  return sources.find((source) => source.file === file)?.data;
}

/** The day a guide's sources were fully checked, confirmed when the site was built (scripts/generate-mdx.mjs), or undefined. */
export function contentCheckedOn(file: string): string | undefined {
  // Off for opening (lib/launch.ts): no date, even from a generated file built while it was on.
  if (!GUIDE_CHECK_DATES_OPEN) return undefined;
  return sources.find((source) => source.file === file)?.checkedOn;
}

export function byType(type: ContentType): ContentDoc[] {
  return allContent().filter((d) => d.type === type);
}

export function getBySlug(slug: string, types?: ContentType[]): ContentDoc | undefined {
  return allContent().find(
    (d) => d.slug === slug && (!types || types.includes(d.type)),
  );
}

/** Platform guides (`16`). */
export function getPlatform(slug: string) {
  return getBySlug(slug, ["platform"]);
}

/**
 * Playbooks AND modules share the /library/playbooks/{slug} namespace (slug
 * table in `07`), so this resolves both.
 */
export function getPlaybookOrModule(slug: string) {
  return getBySlug(slug, ["playbook", "module"]);
}

/** Age-band pack for a band (`19`). */
export function getAgeBand(band: string) {
  return allContent().find((d) => d.type === "ageband" && d.slug === band);
}

/** Content relevant to a band: its pack, plus playbooks/platforms tagged for it. */
export function contentForBand(band: string): ContentDoc[] {
  return allContent().filter(
    (d) =>
      d.type !== "ageband" &&
      d.type !== "currency" &&
      (d.ageBands.length === 0 || d.ageBands.includes(band)),
  );
}
