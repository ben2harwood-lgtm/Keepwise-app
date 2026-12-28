import generated from "../evidence.generated.json";

/**
 * KW164 "Why we advise this" evidence cards (Team 10 Trust and sources). One JSON file per card in content/evidence/.
 * A card explains the evidence for a piece of advice, never for KeepWise itself. Each carries exactly one label.
 * Neuroscience claims need a named researcher's check before publication, so no card may make one yet.
 */
export type EvidenceLabel = "strong" | "mixed" | "expert";

export const LABELS: Record<EvidenceLabel, { name: string; meaning: string }> = {
  strong: { name: "Strong evidence", meaning: "Several good studies, or one very large one, point the same way." },
  mixed: { name: "Mixed evidence", meaning: "Studies point different ways, or only show links rather than cause and effect." },
  expert: { name: "Early evidence or expert opinion", meaning: "Official guidance or specialist agreement, without studies that measure the result." },
};

export interface EvidenceSource {
  title: string;
  publisher: string;
  year: string;
  url: string;
  finding: string;
}

export interface EvidenceCard {
  slug: string;
  order: number;
  advice: string;
  answer: string;
  label: EvidenceLabel;
  labelNote: string;
  evidence: EvidenceSource[];
  unknowns: string[];
  usedIn: string[];
  checkedOn: string;
}

let cache: EvidenceCard[] | null = null;

/**
 * Every card, in display order. Read from lib/evidence.generated.json, which scripts/generate-mdx.mjs writes from
 * content/evidence at build time: a Cloudflare Worker has no file system to read the folder from at run time.
 */
export function getEvidenceCards(): EvidenceCard[] {
  if (cache) return cache;
  cache = (generated as { file: string; card: EvidenceCard }[])
    .map(({ card }) => card)
    .sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
  return cache;
}

export function getEvidenceCard(slug: string): EvidenceCard | undefined {
  return getEvidenceCards().find((c) => c.slug === slug);
}

/** Cards that explain advice given on a page (a path such as /guides/hi-mum-texts or /code-word). */
export function cardsForPage(pagePath: string): EvidenceCard[] {
  return getEvidenceCards().filter((c) => c.usedIn.includes(pagePath));
}

/** Problems with one card's shape; the tests fail on any. */
export function checkCard(c: Partial<EvidenceCard>, file: string): string[] {
  const p: string[] = [];
  const at = file;
  if (!c.slug || !/^[a-z0-9-]+$/.test(c.slug) || `${c.slug}.json` !== file) p.push(`${at}: slug must match the file name`);
  for (const f of ["advice", "answer", "labelNote"] as const) {
    if (typeof c[f] !== "string" || c[f]!.trim().length < 10) p.push(`${at}: ${f} is required`);
  }
  if (!c.label || !(c.label in LABELS)) p.push(`${at}: label must be one of ${Object.keys(LABELS).join(", ")}`);
  if (typeof c.order !== "number") p.push(`${at}: order is required`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.checkedOn ?? "")) p.push(`${at}: checkedOn must be YYYY-MM-DD`);
  if (!Array.isArray(c.evidence) || c.evidence.length === 0) p.push(`${at}: at least one source`);
  for (const s of c.evidence ?? []) {
    if (!/^https:\/\//.test(s.url ?? "")) p.push(`${at}: source url must be https`);
    for (const f of ["title", "publisher", "year", "finding"] as const) {
      if (typeof s[f] !== "string" || s[f].trim().length < 2) p.push(`${at}: source ${f} is required`);
    }
  }
  if (!Array.isArray(c.unknowns) || c.unknowns.length === 0) p.push(`${at}: say what is still unknown`);
  if (!Array.isArray(c.usedIn) || c.usedIn.length === 0) p.push(`${at}: list the pages that give this advice`);
  const text = JSON.stringify(c);
  if (/\b(?:brain|neuro\w*|dopamine|prefrontal|cortex)\b/i.test(text)) p.push(`${at}: neuroscience claims need a named researcher's check first`);
  if (/\bkeepwise\s+(?:works|is\s+effective|reduces|prevents)\b/i.test(text)) p.push(`${at}: cards explain the advice, never KeepWise`);
  return p;
}
