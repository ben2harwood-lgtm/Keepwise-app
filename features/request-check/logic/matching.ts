import type { CompiledRule } from "./bundle";
import type { TextSpan } from "./text-span";

const REDACTION = /\[(?:redacted(?:[^\S\r\n:]*:[^\]\r\n]{1,32})?|(?:name|link|code|number|address|account|details) removed|removed|hidden|link|redaction)\]|<redacted>|\*{3,}|█+/giu;
const INERT_MARKUP = /<\/?[a-z][^<>\r\n]{0,256}>|\b(?:[a-z][a-z0-9+.-]{0,16}:\/\/|www\.)[^\s<>"']+|\b(?:[a-z0-9-]{1,63}\.){1,6}[a-z]{2,63}(?:[/?#][^\s<>"']*)?/gi;
const EDUCATION_BARRIER = /[.!?;\r\n\u0000]/;
const BARRIER = /[.!?;,\r\n\u0000]/;
const QUOTE = /"[^"\r\n\u0000]{1,160}"|(?<![\p{L}\p{M}\p{N}])'[^'\r\n\u0000]{1,160}'(?![\p{L}\p{M}\p{N}])/gu;
const EDUCATION = /\b(?:example|sample message|practice exercise|in (?:the )?(?:training|lesson|quiz|rehearsal|demonstration)|(?:lesson|quiz|worksheet|handout) (?:says|reads|shows))\b/i;
const EXAMPLE_LINE = /\b(?:training|practice|lesson|worksheet|quiz|rehearsal|demonstration|example|sample message)\b[^.!?;]{0,55}[:][ \t]*$/i;
const EXAMPLE_PREFIX = /\b(?:training example|practice example|sample message|example prompt|example request|for example)[:\t ]+[^.!?;]{0,70}$/i;
const NEGATED = /\b(?:never|don't|do not|didn't|did not|must not|mustn't|should not|shouldn't|would not|wouldn't|cannot|can't|not to|avoid|refrain from|no need to|without)\s+(?:(?:ever|please|either)\s+|ask(?:ing|ed|s)? (?:you|anyone) to\s+)*$/i;
const NEGATED_LIST = /\b(?:never|don't|do not|must not|mustn't|should not|shouldn't)\b[^.!?;]{1,65}\bor\s+$/i;
const REPORTED = /\b(?:(?:i|we|they|he|she)\s+(?:(?:will|can|may|might|could|should|must|need to|want to|would)\s+)?|you (?:can|may)\s+|(?:if|when|whether) you\s+|(?:how|whether) to\s+)$/i;

interface Hit extends TextSpan {
  rule: CompiledRule;
}

export function prepareMatchText(text: string): { text: string; redacted: boolean } {
  let redacted = false;
  const mask = (segment: string) => "\u0000".repeat(segment.length);
  // Every replacement keeps the original UTF-16 length.
  let prepared = text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[‐‑–]/g, "-");
  prepared = prepared.replace(REDACTION, (segment) => {
    redacted = true;
    return mask(segment);
  }).replace(INERT_MARKUP, mask);
  return {
    text: prepared.replace(QUOTE, (quote: string, start: number) => {
      const end = start + quote.length;
      const adjacent = prepared.slice(clauseStart(prepared, start, EDUCATION_BARRIER), start)
        + " " + prepared.slice(end, clauseEnd(prepared, end, EDUCATION_BARRIER));
      const prior = prepared.slice(Math.max(0, start - 120), start);
      const heading = prior.match(/([^\r\n]+)(?:\r\n|\n|\r)[ \t]*$/)?.[1] ?? "";
      return EDUCATION.test(adjacent) || EXAMPLE_LINE.test(heading) ? mask(quote) : quote;
    }),
    redacted,
  };
}

function clauseStart(text: string, offset: number, barrier = BARRIER): number {
  const nearby = text.slice(Math.max(0, offset - 120), offset);
  const clauses = nearby.split(barrier);
  return offset - clauses[clauses.length - 1].length;
}

function clauseEnd(text: string, offset: number, barrier = BARRIER): number {
  const boundary = text.slice(offset, offset + 120).search(barrier);
  return boundary === -1 ? Math.min(offset + 120, text.length) : offset + boundary;
}

function excluded(text: string, start: number): boolean {
  // Read a preceding line too, so a wrapped prohibition still governs the verb.
  const before = text.slice(Math.max(0, start - 120), start).replace(/(?:\r\n|\r|\n)[\t ]*$/g, " ");
  const clauses = before.split(BARRIER);
  const prefix = clauses[clauses.length - 1].split(/\b(?:but|however|instead)\b/i).pop() ?? "";
  if (EXAMPLE_PREFIX.test(prefix) || NEGATED_LIST.test(prefix) || REPORTED.test(prefix)) return true;
  return NEGATED.test(prefix);
}

function contextApplies(text: string, context: Hit, request: Hit): boolean {
  if (context.start >= clauseStart(text, request.start) && context.end <= clauseEnd(text, request.end)) return true;
  const start = clauseStart(text, context.start);
  const end = clauseEnd(text, context.end);
  const earlier = context.end < request.start;
  const between = earlier ? text.slice(end, clauseStart(text, request.start))
    : text.slice(clauseEnd(text, request.end), start);
  // Across punctuation, require a standalone cue and a single sentence boundary.
  return /^[.!?;][ \t]{0,8}$/.test(between)
    && /^\s*(?:please\s+)?$/i.test(text.slice(start, context.start))
    && /^\s*$/.test(text.slice(context.end, end));
}

export function findHits(
  text: string, rules: readonly CompiledRule[], checkpoint: () => void, maximumHits: number,
): Hit[] | null {
  const requests: Hit[] = [];
  const contexts: Hit[] = [];
  let candidates = 0;
  for (const rule of rules) {
    checkpoint();
    for (const match of text.matchAll(rule.pattern)) {
      checkpoint();
      if (++candidates > maximumHits) return null;
      const start = match.index ?? 0;
      const end = start + match[0].length;
      if (excluded(text, start)) continue;
      const hits = rule.kind === "request" ? requests : contexts;
      hits.push({ start, end, rule });
    }
  }

  // Stable rule order breaks ties. Return one primary request per overlapping span.
  requests.sort((first, second) => first.start - second.start || second.end - first.end);
  const output: Hit[] = [];
  let previousEnd = 0;
  for (const request of requests) {
    checkpoint();
    if (request.start < previousEnd) continue;
    previousEnd = request.end;
    output.push(request);
    const applied = new Set<string>();
    for (const context of contexts) {
      if (applied.has(context.rule.id) || Math.abs(context.start - request.start) > 120
        || !contextApplies(text, context, request)) continue;
      applied.add(context.rule.id);
      output.push({ start: request.start, end: request.end, rule: context.rule });
      if (output.length > maximumHits) return null;
    }
    if (output.length > maximumHits) return null;
  }
  return output;
}
