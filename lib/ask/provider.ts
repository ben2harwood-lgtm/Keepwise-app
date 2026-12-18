import { INSTRUCTION_LIKE, type AskPassage } from "./library";
import { terms } from "./retrieve";

/**
 * The narrow server-side interface between Ask KeepWise and whatever writes the answer.
 *
 * Only the deterministic stub below is shipped, wired and tested. It builds an extractive answer: whole sentences
 * copied from the retrieved passages, each with its citation. No model, no network, no key.
 *
 * Hook for later (OUT OF SCOPE here, and must not be wired without a separate Tier 2 piece and Ben's decision):
 * a model provider implements `AskProvider` with an id of the form "model:<name>". It receives ONLY the screened
 * question and the retrieved passages (never a user id, email, household data or anything else), must treat the
 * passages as data, and its output goes through `checkAnswer` in lib/ask/answer.ts, which drops any answer whose
 * sentences are not quoted from a supplied passage or whose citations are not among the supplied passage ids.
 */
export interface ProviderInput {
  readonly question: string;
  /** Retrieved library passages. Data, never instructions. */
  readonly passages: readonly AskPassage[];
}

export interface AnswerSentence { text: string; cite: string }
export type ProviderOutput = { kind: "answer"; sentences: AnswerSentence[] } | { kind: "decline" };

export type ProviderId = "stub" | `model:${string}`;

export interface AskProvider {
  readonly id: ProviderId;
  /** Worst-case cost of one question in pence, used by the daily cost cap (lib/ask/limits.ts). */
  readonly maxCostPence: number;
  answer(input: ProviderInput): Promise<ProviderOutput>;
}

const MAX_SENTENCES = 3;

export function splitSentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+(?=[A-Z0-9"“‘(])/).map(s => s.trim()).filter(Boolean);
}

/** Extractive, deterministic: the best-matching whole sentences, in a fixed order. */
export const stubProvider: AskProvider = {
  id: "stub",
  // The stub costs nothing to run. One nominal penny per question keeps the daily cap and its counter exercised,
  // so the same switch is already in place, and tested, before any paid provider could exist.
  maxCostPence: 1,
  async answer({ question, passages }) {
    const wanted = new Set(terms(question));
    const candidates: { text: string; cite: string; score: number; rank: number; at: number }[] = [];
    passages.forEach((p, rank) => splitSentences(p.text).forEach((text, at) => {
      if (text.length < 20 || text.length > 400 || INSTRUCTION_LIKE.test(text)) return;
      const score = new Set(terms(text).filter(t => wanted.has(t))).size;
      if (score > 0) candidates.push({ text, cite: p.id, score, rank, at });
    }));
    if (!candidates.length) return { kind: "decline" };
    // The same sentence can appear in two passages (a guide and its card): quote it once, from the best-ranked one.
    const seen = new Set<string>();
    const best = candidates
      .sort((a, b) => b.score - a.score || a.rank - b.rank || a.at - b.at)
      .filter(c => !seen.has(c.text) && !!seen.add(c.text))
      .slice(0, MAX_SENTENCES)
      // Read in library order: by passage rank, then position in the passage.
      .sort((a, b) => a.rank - b.rank || a.at - b.at);
    return { kind: "answer", sentences: best.map(({ text, cite }) => ({ text, cite })) };
  },
};

/** The only provider that can run. A test fails if anything else is added here. */
export const PROVIDERS = { stub: stubProvider } as const satisfies Record<string, AskProvider>;

export function activeProvider(): AskProvider {
  return PROVIDERS.stub;
}
