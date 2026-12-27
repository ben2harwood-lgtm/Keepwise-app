import { getLibrary, INSTRUCTION_LIKE, splitSentences, type AskPassage, type AskSource } from "./library";
import { activeProvider, type AnswerSentence, type AskProvider, type ProviderOutput } from "./provider";
import { buildIndex, terms, type Index } from "./retrieve";
import { screen, type Screen } from "./rules";

export type DeclineReason = Exclude<Screen["kind"], "ok" | "emergency"> | "unsure" | "ambiguous";

export interface CitedSource {
  id: string;
  title: string;
  heading: string;
  url: string;
  checkedOn: string;
  official: AskSource[];
}

export type AskResult =
  | { status: "answer"; sentences: AnswerSentence[]; sources: CitedSource[]; remaining?: number }
  | { status: "decline"; reason: DeclineReason }
  | { status: "emergency" }
  | { status: "capped"; which: "month" | "day" }
  | { status: "unavailable" };

/** Retrieval thresholds. A weak or partial match is declined rather than guessed. */
export const MIN_TERMS = 2;
export const MIN_SCORE = 4;
export const MIN_COVERAGE = 0.6;
export const MAX_PASSAGES = 3;

let index: Index | null = null;
function libraryIndex() {
  index ??= buildIndex(getLibrary());
  return index;
}

/** The passages a provider may see for a screened question, or why there are none. */
export function retrieve(question: string, idx: Index = libraryIndex()): { passages: AskPassage[] } | { reason: "unsure" | "ambiguous" } {
  const wanted = [...new Set(terms(question))];
  if (wanted.length < MIN_TERMS) return { reason: "ambiguous" };
  const hits = idx.search(question, 10);
  const top = hits[0];
  if (!top || top.score < MIN_SCORE) return { reason: "unsure" };
  // Most of the question's words must appear in a passage before it can be used (both of two, two of three).
  const needed = Math.ceil(wanted.length * MIN_COVERAGE);
  const usable = hits.filter(h => h.matched.length >= needed && h.score >= top.score * 0.6);
  if (usable[0] !== top) return { reason: "unsure" };
  // A passage that matched only on its page title or heading has no sentence to quote. Short ones like that can
  // outrank the passages that answer, so pass on those that hold a question word in their own text first.
  const quotable = [...usable.filter(h => h.quotable), ...usable.filter(h => !h.quotable)];
  return { passages: quotable.slice(0, MAX_PASSAGES).map(h => h.passage) };
}

/**
 * Accept a provider's output only if every sentence is a WHOLE sentence quoted verbatim from a passage it was given
 * (never a fragment, never an instruction-like sentence, never the same sentence twice), and every citation is one of
 * those passage ids. Anything else, including an empty or malformed answer, is a decline.
 */
export function checkAnswer(output: ProviderOutput, passages: readonly AskPassage[]): AnswerSentence[] | null {
  if (!output || typeof output !== "object" || output.kind !== "answer" || !Array.isArray(output.sentences) ||
    !output.sentences.length || output.sentences.length > 3) return null;
  const allowed = new Map(passages.map(p => [p.id,
    new Set(splitSentences(p.text).filter(t => t.length >= 20 && t.length <= 400 && !INSTRUCTION_LIKE.test(t)))]));
  const seen = new Set<string>();
  for (const s of output.sentences) {
    if (!s || typeof s !== "object" || typeof s.cite !== "string" || typeof s.text !== "string") return null;
    if (!allowed.get(s.cite)?.has(s.text) || seen.has(s.text)) return null;
    seen.add(s.text);
  }
  return output.sentences.map(({ text, cite }) => ({ text, cite }));
}

export function citedSources(sentences: AnswerSentence[], passages: readonly AskPassage[]): CitedSource[] {
  const ids = [...new Set(sentences.map(s => s.cite))];
  return ids.map(id => passages.find(p => p.id === id)!).map(p => ({
    id: p.id, title: p.title, heading: p.heading, url: p.url, checkedOn: p.checkedOn, official: p.official,
  }));
}

/** Retrieval and answer for an already screened and counted question. */
export async function answerScreened(question: string, provider: AskProvider = activeProvider(), idx?: Index): Promise<AskResult> {
  const found = retrieve(question, idx);
  if ("reason" in found) return { status: "decline", reason: found.reason };
  let output: ProviderOutput;
  try { output = await provider.answer({ question, passages: found.passages }); } catch { return { status: "decline", reason: "unsure" }; }
  const sentences = checkAnswer(output, found.passages);
  if (!sentences) return { status: "decline", reason: "unsure" };
  return { status: "answer", sentences, sources: citedSources(sentences, found.passages) };
}

/** Screening plus answer, with no counting. Used by the frozen question set and the offline walk. */
export async function answerOffline(question: string, provider?: AskProvider, idx?: Index): Promise<AskResult> {
  const s = screen(question);
  if (s.kind === "emergency") return { status: "emergency" };
  if (s.kind !== "ok") return { status: "decline", reason: s.kind };
  return answerScreened(s.question, provider, idx);
}
