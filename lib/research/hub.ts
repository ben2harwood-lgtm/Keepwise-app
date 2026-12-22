import { approvedBrief, approvedDigests } from "./briefs";
import { getLibrarySources, isApprovedStudy, mainClaim, type Certainty, type Claim, type Digest, type Source } from "./library";
import { AGE_BANDS, DESIGNS, THEMES, TOPICS, type AgeBand, type StudyDesign, type ThemeId } from "./topics";

/**
 * View helpers for the research hub (/research and /research/topics/[topic]). Read-only over the evidence library;
 * the data, types and checks live in library.ts and topics.ts (owned by the evidence-library work).
 */

export type Topic = (typeof TOPICS)[number];

/** Ages as a parent reads them. "all" is not a filter: it matches every age. */
export const AGE_NAMES: Record<AgeBand, string> = {
  "0-4": "Under 5",
  "5-7": "5 to 7",
  "8-10": "8 to 10",
  "11-13": "11 to 13",
  "14-17": "14 to 17",
  parents: "Parents",
  adults: "Adults",
  all: "All ages",
};

/** The filterable ages, in order. */
export const FILTER_AGES = AGE_BANDS.filter((a) => a !== "all");

/** The older big-question digests, matched to the hub topic they answer. */
export const DIGEST_TOPIC: Record<string, string> = {
  "social-media-and-teenage-mental-health": "social-media-mental-health",
  "screen-time-for-under-5s": "screen-time-under-5",
  "do-parental-controls-work": "parental-controls",
  "children-and-ai-chatbots": "ai-chatbots",
  "children-and-the-law-online": "law-and-regulation",
  "fraud-and-getting-money-back": "scams",
  "helping-older-relatives-avoid-scams": "older-relatives",
  "passkeys-passwords-and-two-step": "passwords-and-accounts",
};

/** Ways of doing research, grouped into the five lanes of the evidence chart (strongest designs first). */
export const LANES: { id: string; name: string; designs: StudyDesign[] }[] = [
  { id: "reviews", name: "Reviews of many studies", designs: ["umbrella-review", "meta-analysis", "systematic-review"] },
  { id: "trials", name: "Trials and experiments", designs: ["rct", "natural-experiment", "experiment"] },
  { id: "over-time", name: "Followed over time", designs: ["longitudinal"] },
  { id: "snapshot", name: "Snapshots and interviews", designs: ["cross-sectional", "qualitative"] },
  { id: "figures", name: "Surveys, figures and guidance", designs: ["survey", "official-statistics", "report", "guidance", "law"] },
];

export function publicTopics(): Topic[] {
  return TOPICS.filter((t) => !("held" in t && t.held));
}

export function heldTopics(): Topic[] {
  return TOPICS.filter((t) => "held" in t && t.held);
}

export function getTopic(id: string): Topic | undefined {
  return TOPICS.find((t) => t.id === id);
}

export function themeName(id: ThemeId): string {
  return THEMES.find((t) => t.id === id)?.name ?? id;
}

/** Library studies on a topic, strongest designs first, then newest. */
export function topicStudies(topicId: string, sources = getLibrarySources()): Source[] {
  const rank = (s: Source) => LANES.findIndex((l) => s.design && l.designs.includes(s.design));
  return sources
    .filter((s) => (s.topics as string[] | undefined)?.includes(topicId) && isApprovedStudy(s))
    .sort((a, b) => rank(a) - rank(b) || (b.year ?? 0) - (a.year ?? 0) || a.id.localeCompare(b.id));
}

export function topicDigest(topicId: string): Digest | undefined {
  const slug = Object.entries(DIGEST_TOPIC).find(([, t]) => t === topicId)?.[0];
  return slug ? approvedDigests().find((d) => d.slug === slug) : undefined;
}

/** Link and count only topics with an approved study, an older digest or an approved brief. */
export function topicHasPage(topicId: string, sources = getLibrarySources()): boolean {
  return topicStudies(topicId, sources).length > 0 || Boolean(topicDigest(topicId)) || Boolean(approvedBrief(topicId));
}

export { mainClaim } from "./library";

/** Ages a study covers. A study marked "all" matches every filter. */
export function studyAges(s: Source): AgeBand[] {
  const ages = s.ages ?? [];
  return ages.includes("all") ? [...FILTER_AGES] : ages;
}

/** The mix of how sure each study's main finding is, for a set of studies. */
export function certaintyMix(sources: Source[]): Record<Certainty, number> {
  const mix: Record<Certainty, number> = { strong: 0, mixed: 0, limited: 0 };
  for (const s of sources) {
    if (!isApprovedStudy(s)) continue;
    const c = mainClaim(s)?.certainty;
    if (c) mix[c] += 1;
  }
  return mix;
}

/** Studies held for each theme and age: the hub's evidence map. */
export function evidenceMap(sources = getLibrarySources()): { theme: ThemeId; name: string; counts: number[] }[] {
  const studies = sources.filter(isApprovedStudy);
  return THEMES.map((t) => {
    const inTheme = studies.filter((s) => (s.topics ?? []).some((id) => getTopic(id)?.theme === t.id));
    return { theme: t.id, name: t.name, counts: FILTER_AGES.map((a) => inTheme.filter((s) => studyAges(s).includes(a)).length) };
  });
}

/** Display name for how a study was done. */
export function designName(s: Source): string | undefined {
  return s.design ? DESIGNS[s.design] : undefined;
}

/** The big number as a reader sees it, e.g. "40%", "2.1x", "6 hours". */
export function figureLabel(f: NonNullable<Claim["figure"]>): string {
  const v = f.value.toLocaleString("en-GB");
  switch (f.unit) {
    case "%": return `${v}%`;
    case "x": return `${v}x`;
    case "per-cent-points": return `${v} points`;
    default: return `${v} ${f.unit}`;
  }
}

/** A percentage that is a change or a ratio ("40% less time", "10% higher odds"), not a share of a group. */
const RELATIVE = /\b(higher|lower|increase|increased|reduction|reduced|better|worse scores|less|more|productivity|odds|discernment|cut|gain|drop|fall|rise|faster|slower)\b/i;

/**
 * Where a figure can be drawn to scale as a share of a whole, the bar's width in per cent. Changes and ratios are
 * never drawn as a share: a bar would mislead.
 */
export function figureScale(f: NonNullable<Claim["figure"]>): number | null {
  if (f.unit !== "%" || f.value < 0 || f.value > 100) return null;
  if (!f.of || RELATIVE.test(f.of)) return null;
  return f.value;
}
