import type { ScamAnalysisResult } from "../../../contracts/scam-analysis";
import { sliceTextSpan, type TextSpan } from "../logic/text-span";
import type { RequestCheckRelease } from "./release";

export interface DisplayRequest extends TextSpan {
  quote: string;
  explanations: string[];
}

export function presentMatches(text: string, result: ScamAnalysisResult, release: RequestCheckRelease) {
  const requests = new Map<string, DisplayRequest>();
  const actions = new Map<string, string>();

  for (const match of result.matches) {
    const { start, end } = match;
    const quote = sliceTextSpan(text, match);
    const block = release.advice.blocks.find(({ id }) => id === match.explanationId);
    if (quote === null || block?.status !== "published" || block.actionId !== match.verificationActionId
      || !block.explanation?.trim() || !block.action?.trim()) return null;

    const key = `${start}:${end}`;
    const request = requests.get(key) ?? { start, end, quote, explanations: [] };
    if (!request.explanations.includes(block.explanation)) request.explanations.push(block.explanation);
    requests.set(key, request);
    actions.set(block.actionId, block.action);
  }

  return { requests: [...requests.values()], actions: [...new Set(actions.values())] };
}
