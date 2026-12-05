import { sliceTextSpan, type TextSpan } from "../../request-check/logic/text-span";

export const MAX_PROMPT_LENGTH = 4_000;
const MAX_MATCHES = 60;

const rules = [
  { label: "Possible credential or code", pattern: /\b(?:pass(?:word|code)|pin|api[ _-]?key|access[ _-]?token|(?:one[ -]time|login|verification) code|otp)[ \t]*(?::|=|\bis\b)[ \t]*("[^"\r\n]{1,120}"|'[^'\r\n]{1,120}'|[^\s<>"'\[\],;]{1,240})/giu },
  { label: "Email address", pattern: /(?<![\w.+-])([\w.+-]{1,64}@[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63})*\.[a-z]{2,24})(?![\w-])/gi },
  { label: "Possible UK phone number", pattern: /(?<![\w+])((?:\+44[ -]?(?:\(0\)[ -]?)?|0)(?:\d[ -]?){9}\d)(?!\w|[ -]?\d)/g },
  { label: "Labelled identifying detail", pattern: /\b(?:full name|name|birth[ -]?date|date of birth|dob|birthday|post[ -]?code|account number|reference number)[ \t]*(?::|=)[ \t]*([^\s\[\]<>,;][^\r\n,;\[\]<>]{0,100})/giu },
  { label: "Labelled address", pattern: /\b(?<!email )(?:(?:home|street|postal|mailing) )?address[ \t]*(?::|=)[ \t]*([^\s\[\]<>;][^\r\n;\[\]<>]{0,150})/giu },
  { label: "Link with extra details", pattern: /\b((?:https?:\/\/|www\.)[^\s<>"'?#]+[?#][^\s<>"']{1,400})/giu },
] as const;

export type Finding = TextSpan & { labels: (typeof rules[number]["label"])[] };
export type PromptCheck =
  | { status: "complete"; findings: Finding[] }
  | { status: "empty" | "too-long" | "too-many-matches" | "incomplete" };

export function checkPrompt(text: string): PromptCheck {
  if (text.length > MAX_PROMPT_LENGTH) return { status: "too-long" };
  if (!text.trim()) return { status: "empty" };

  // Unlike SC2's request analysis, quotation and URL contents are relevant here.
  const normalised = text.replace(/[‐‑–]/g, "-").replace(/[‘’]/g, "'").replace(/[“”]/g, "\"")
    .replace(/[\u00a0\u202f]/g, " ");
  const hits: Finding[] = [];
  for (const { label, pattern } of rules) {
    for (const match of normalised.matchAll(pattern)) {
      const start = match.index + match[0].length - match[1].length;
      const end = start + match[1].trimEnd().length;
      const span = { start, end };
      if (end <= start) continue;
      if (sliceTextSpan(text, span) === null) return { status: "incomplete" };
      hits.push({ ...span, labels: [label] });
      if (hits.length > MAX_MATCHES) return { status: "too-many-matches" };
    }
  }

  hits.sort((first, second) => first.start - second.start || second.end - first.end);
  const findings: Finding[] = [];
  for (const hit of hits) {
    const previous = findings[findings.length - 1];
    if (!previous || hit.start >= previous.end) {
      findings.push(hit);
    } else {
      previous.end = Math.max(previous.end, hit.end);
      previous.labels = [...new Set([...previous.labels, ...hit.labels])];
    }
  }
  return { status: "complete", findings };
}

export function replaceFinding(text: string, finding: TextSpan): string {
  if (sliceTextSpan(text, finding) === null) return text;
  return text.slice(0, finding.start) + "[removed]" + text.slice(finding.end);
}
