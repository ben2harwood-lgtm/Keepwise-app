/**
 * NEGATION-AWARE CONTENT LINT (spec §2 content guardrails, §10.3).
 *
 * Scans copy for banned efficacy / fear / "coaching" phrasing and FAILS the build
 * on any non-negated, non-allow-listed match. A naive grep is explicitly NOT
 * sufficient: the required "what this isn't" disclaimers legitimately contain
 * these substrings (e.g. "…or a guarantee of safety", "we do not monitor … or
 * guarantee safety"). Those must NOT fail CI.
 *
 * The nuance, exactly as specified:
 *  - Banned patterns (case-insensitive) below.
 *  - A match is EXEMPT if, within the SAME sentence and BEFORE the match, there is
 *    a negation marker (no/not/never/without/cannot/can't/won't/don't/doesn't/
 *    isn't/aren't/nor or an n't contraction).
 *  - A match is EXEMPT if listed in content-lint.allow.json (file + phrase + reason),
 *    used for the handful of legitimate disclaimer lines and for `coach` as the
 *    age-band parenting-posture term in type:ageband MDX only.
 *
 * This module is the single source of truth, imported by both
 * scripts/content-lint.mjs (CI / prebuild) and tests/content-lint.test.ts.
 */

/** @typedef {{ label: string, re: RegExp }} BannedPattern */

/** @type {BannedPattern[]} */
export const BANNED_PATTERNS = [
  // Spec §10.3 lists `keeps? (your|them) safe`; widened with an optional middle
  // word so the canonical §2 example "keeps your child safe" is also caught.
  {
    label: "keeps your/them/children (…) safe",
    re: /\bkeeps?\s+(?:your|them|children|kids|families)\s+(?:\w+\s+)?safe\b/gi,
  },
  { label: "guarantee of/…safety", re: /guarantee.{0,12}saf/gi },
  { label: "child-safe by design", re: /child-safe\s+by\s+design/gi },
  { label: "fully compliant", re: /\bfully\s+compliant\b/gi },
  {
    label: "prevents grooming/harm/sextortion/bullying/abuse",
    re: /\bprevents?\s+(?:grooming|harm|sextortion|bullying|abuse)/gi,
  },
  { label: "never worry again", re: /\bnever\s+worry\s+again\b/gi },
  { label: "coach / coaching", re: /\bcoach(?:ing)?\b/gi },
  // Semantic expansion (2026-07-05, build-plan critique adjudication): the
  // implied-outcome claims a literal-string list misses. Negation-aware
  // exemption + allow-list apply as above.
  { label: "protects your child/family", re: /\bprotects?\s+your\s+(?:child(?:ren)?|kids?|family)\b/gi },
  { label: "blocks harmful content", re: /\bblocks?\s+harmful\s+content\b/gi },
  { label: "predator-proof", re: /\bpredator[-\s]?proof\b/gi },
  { label: "expert-approved", re: /\bexpert[-\s]approved\b/gi },
  { label: "guaranteed peace of mind", re: /\b(?:peace\s+of\s+mind\s+guaranteed|guaranteed\s+peace\s+of\s+mind)\b/gi },
  { label: "the safest way", re: /\bthe\s+safest\s+way\b/gi },
  { label: "we noticed (surveillance framing)", re: /\bwe\s+noticed\b/gi },
];

/** Negation markers (word-boundary). The n't contraction is matched separately. */
const NEGATION_RE =
  /\b(?:no|not|never|without|cannot|can't|won't|don't|doesn't|isn't|aren't|nor)\b|n't\b/i;

/**
 * Split text into sentences. Break ONLY on . ! ? — newlines are treated as
 * ordinary whitespace WITHIN a sentence. This matters: source copy (JSX/markdown)
 * wraps a single sentence across several physical lines, so a negation marker
 * ("we do not … guarantee safety") often sits on a different line from the banned
 * phrase. Splitting on newlines would sever the negation from its match and
 * FALSE-FAIL CI on the very disclaimers the guardrail requires.
 * @param {string} text
 * @returns {{ text: string, start: number }[]}
 */
export function splitSentences(text) {
  const sentences = [];
  const re = /[^.!?]*[.!?]|[^.!?]+$/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m[0].trim().length === 0) continue;
    sentences.push({ text: m[0], start: m.index });
  }
  return sentences;
}

/**
 * Is a phrase allow-listed for a given file?
 * @param {{file: string, phrase: string}[]} allow
 * @param {string} filePath
 * @param {string} matched
 */
function isAllowListed(allow, filePath, matched) {
  const lowerMatch = matched.toLowerCase();
  return allow.some((entry) => {
    const fileMatches =
      !entry.file ||
      filePath === entry.file ||
      filePath.endsWith(entry.file) ||
      filePath.includes(entry.file);
    const phraseMatches =
      !entry.phrase || lowerMatch.includes(entry.phrase.toLowerCase());
    return fileMatches && phraseMatches;
  });
}

/**
 * Lint a single block of text. Returns the list of real violations (after
 * negation + allow-list exemptions).
 * @param {string} text
 * @param {{ filePath?: string, allow?: {file: string, phrase: string}[] }} [opts]
 * @returns {{ pattern: string, match: string, line: number, sentence: string }[]}
 */
export function lintText(text, opts = {}) {
  const filePath = opts.filePath ?? "";
  const allow = opts.allow ?? [];
  /** @type {{ pattern: string, match: string, line: number, sentence: string }[]} */
  const violations = [];
  const sentences = splitSentences(text);

  // Trust notes are plain text. An endorsement or logo here is never a disclaimer.
  if (/(?:^|\/)(?:components\/(?:TrustNotes|BuyBox)\.tsx|lib\/offer\.ts|app\/(?:privacy|pricing)\/page\.tsx)$/.test(filePath)) {
    const forbidden = /\b(?:accredited|approved[\s-]+by|certified|endorsed|NCSC[\s-]+approved)\b|<(?:img|image|svg|picture|[\w.]*logo[\w.]*)\b|url\s*\(/gi;
    for (const match of text.matchAll(forbidden)) {
      const line = text.slice(0, match.index).split("\n").length;
      violations.push({ pattern: "trust endorsement or logo", match: match[0], line, sentence: text.split("\n")[line - 1] });
    }
  }

  for (const { label, re } of BANNED_PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      const matchIndex = m.index;
      const matched = m[0];

      // Find the sentence containing this match.
      const sentence =
        sentences.find(
          (s) => matchIndex >= s.start && matchIndex < s.start + s.text.length,
        ) ?? { text: matched, start: matchIndex };

      // Text of the sentence BEFORE the match.
      const before = text.slice(sentence.start, matchIndex);
      if (NEGATION_RE.test(before)) continue; // negated → exempt

      if (isAllowListed(allow, filePath, matched)) continue; // allow-listed → exempt

      const line = text.slice(0, matchIndex).split("\n").length;
      violations.push({ pattern: label, match: matched.trim(), line, sentence: sentence.text.trim() });

      if (m.index === re.lastIndex) re.lastIndex++; // guard zero-width
    }
  }
  return violations;
}
