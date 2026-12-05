/**
 * Deterministic exposure scoring (Spec 1b; source model 01 §2.3). Maps a
 * questionnaire submission onto the six exposure domains, each rated
 * Lower/Moderate/Higher with a confidence level. NO LLM, no randomness — the
 * same answers always produce the same scores (that is the whole point).
 *
 * HARD RULE (01 §2.3): a pure "Don't know" never inflates a band. It lowers the
 * domain's confidence and, for the high-stakes settings, raises the priority of
 * a "find this out" task (handled in the assembler). Combined options like
 * "No/Don't know" or "Not at all/Don't know" express a real state and ARE
 * scored — only a bare "Don't know" is treated as an unknown.
 */

import { questionnaireQuestions } from "../questionnaire-data";
import type { ExposureDomain } from "../questionnaire-data";
import { EXPOSURE_DOMAINS } from "./schema";

export type QuestionnaireAnswers = Record<string, string | string[] | undefined>;
export type Band = "Lower" | "Moderate" | "Higher";
export type Confidence = "Low" | "Medium" | "High";

export interface DomainScore {
  domain: ExposureDomain;
  score: number;
  max: number;
  ratio: number;
  band: Band;
  confidence: Confidence;
  /** Questions in this domain answered with a bare "Don't know". */
  dontKnowKeys: string[];
}

/** Bare "Don't know" on these raises the discovery-task priority (100 §3.4). */
export const HIGH_STAKES_DK = new Set([
  "accounts_private",
  "online_only_contacts",
  "location_sharing",
]);

export function asArray(v: string | string[] | undefined): string[] {
  return Array.isArray(v) ? v : v ? [v] : [];
}

/** True only for a bare "Don't know" — not for combined options that contain it. */
export function isDontKnow(v: unknown): boolean {
  return typeof v === "string" && v.trim().toLowerCase() === "don't know";
}

// Single-select exposure points per answer label (higher = more exposure).
const POINTS: Record<string, Record<string, number>> = {
  device_location: {
    "Anywhere incl. bedroom overnight": 2,
    "Bedroom but not overnight": 1,
    "Shared family spaces only": 0,
  },
  settings_setup: {
    "No one / not sure": 2,
    "Came as default": 1,
    "I set them up": 0,
    "We set them up together": 0,
  },
  accounts_private: { No: 2, "Think so, not checked": 1, "Yes, checked recently": 0 },
  disappearing_modes: { Yes: 1, No: 0 },
  online_only_contacts: { Regularly: 2, Sometimes: 1, Rarely: 0, "Not that I know of": 0 },
  location_sharing: { Yes: 2, No: 0 },
  image_permanence: { "Not at all/Don't know": 2, "Not very": 1, Somewhat: 0, Very: 0 },
  talked_sextortion: { "Not yet": 2, Briefly: 1, "Clearly, child knows what to do": 0 },
  talked_fake_images: { "Not yet": 2, Briefly: 1, Yes: 0 },
  talked_grooming: { "Not yet": 2, Briefly: 1, Yes: 0 },
  talked_scams: { "Not yet": 2, Briefly: 1, Yes: 0 },
  talked_ai_companions: { "Not yet": 2, Briefly: 1, Yes: 0 },
  knows_core_rule: { "No/Don't know": 2, Partly: 1, Yes: 0 },
  family_rules: { None: 2, Informal: 1, "Written/clear": 0 },
  would_tell_you: { Unsure: 2, "Not very": 2, Fairly: 1, Very: 0 },
  tried_ai_apps: { No: 1, Yes: 0, "N/A": 0 },
};

// Multi-select scoring: `each` adds per matching label; `any` adds 1 if any match.
const MULTI: Record<string, { max: number; each?: Record<string, number>; any?: string[] }> = {
  social_platforms: { max: 2, each: { Snapchat: 1, Discord: 1 } },
  messaging_apps: { max: 1, any: ["Discord", "Telegram", "Signal"] },
  gaming_platforms: {
    max: 1,
    any: ["Roblox", "Fortnite", "Console online (PS/Xbox)", "PC/Steam", "Mobile games with chat"],
  },
  ai_tools: { max: 3, each: { 'AI "companion"/character chat apps': 2, "AI image generators": 1 } },
};

interface QScore {
  points: number;
  max: number;
  dontKnow: boolean;
  hedge: boolean;
}

function scoreQuestion(key: string, answer: string | string[] | undefined): QScore {
  if (MULTI[key]) {
    const cfg = MULTI[key];
    const labels = asArray(answer);
    let points = 0;
    if (cfg.each) for (const [lab, pts] of Object.entries(cfg.each)) if (labels.includes(lab)) points += pts;
    if (cfg.any) if (labels.some((l) => cfg.any!.includes(l))) points += 1;
    points = Math.min(points, cfg.max);
    return { points, max: cfg.max, dontKnow: false, hedge: points > 0 && points < cfg.max };
  }
  const table = POINTS[key];
  if (!table) return { points: 0, max: 0, dontKnow: false, hedge: false };
  const max = Math.max(...Object.values(table));
  if (isDontKnow(answer)) return { points: 0, max, dontKnow: true, hedge: false };
  const points = typeof answer === "string" ? (table[answer] ?? 0) : 0;
  return { points, max, dontKnow: false, hedge: points > 0 && points < max };
}

function bandOf(ratio: number, max: number): Band {
  if (max === 0) return "Lower";
  if (ratio < 0.34) return "Lower";
  if (ratio < 0.67) return "Moderate";
  return "Higher";
}

export function bandLevel(band: Band): 0 | 1 | 2 {
  return band === "Higher" ? 2 : band === "Moderate" ? 1 : 0;
}

/** Score all six domains from a submission. Pure and deterministic. */
export function scoreDomains(answers: QuestionnaireAnswers): DomainScore[] {
  return EXPOSURE_DOMAINS.map((domain) => {
    let score = 0;
    let max = 0;
    let hedge = false;
    const dontKnowKeys: string[] = [];
    for (const q of questionnaireQuestions) {
      if (!q.domains || !q.domains.includes(domain)) continue;
      const s = scoreQuestion(q.key, answers[q.key]);
      score += s.points;
      max += s.max;
      if (s.dontKnow) dontKnowKeys.push(q.key);
      if (s.hedge) hedge = true;
    }
    const ratio = max === 0 ? 0 : score / max;
    const confidence: Confidence = dontKnowKeys.length ? "Low" : hedge ? "Medium" : "High";
    return { domain, score, max, ratio, band: bandOf(ratio, max), confidence, dontKnowKeys };
  });
}

export function domainScore(scores: DomainScore[], domain: ExposureDomain): DomainScore | undefined {
  return scores.find((s) => s.domain === domain);
}
