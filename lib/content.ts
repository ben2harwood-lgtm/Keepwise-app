import fs from "node:fs";
import path from "node:path";
import { parseFrontmatter } from "./frontmatter";

/**
 * MDX content library loader (spec §7.6). Reads the MDX files under `content/`,
 * parses frontmatter (lib/frontmatter.ts), and exposes typed lookups for the gated
 * `/library/**` routes. Slugs are the canonical set from `07` (the plan's
 * deep-links resolve against these — a mismatch 404s the plan).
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

const CONTENT_DIR = path.join(process.cwd(), "content");

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (fs.statSync(full).isDirectory()) walk(full, out);
    else if (entry.endsWith(".mdx")) out.push(full);
  }
  return out;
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

/** All content docs, parsed once per process. */
export function allContent(): ContentDoc[] {
  if (cache) return cache;
  const docs = walk(CONTENT_DIR).map((file) => {
    const raw = fs.readFileSync(file, "utf8");
    const { data, content } = parseFrontmatter(raw);
    const fallbackSlug = path.basename(file, ".mdx");
    return { ...coerce(data, fallbackSlug), body: content };
  });
  docs.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  cache = docs;
  return docs;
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
