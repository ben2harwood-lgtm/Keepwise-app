import { vi } from "vitest";

/**
 * Every string the held course can show, rendered from the sessions themselves: the core build and the full build
 * (every learning feature on), the player, the paper, speech and every post-choice reply. There is no stored copy to
 * drift from the real render: both course tests read this.
 */
export async function liveCourseCopy() {
  vi.stubEnv("NEXT_PUBLIC_COURSE_FULL", "0");
  vi.resetModules();
  const base = await import("./draft-copy");
  const core = await base.courseCopy();
  const scenes = base.baseScenes();
  vi.stubEnv("NEXT_PUBLIC_COURSE_FULL", "1");
  vi.resetModules();
  const full = await import("./draft-copy");
  const copy = full.bundleCopy(core, await full.courseCopy());
  vi.unstubAllEnvs();
  vi.resetModules();
  return { copy, scenes };
}

const SKIP = new Set(["outcome", "kind", "href", "id", "route", "fingerprint", "coreFingerprint", "source", "surfaces"]);

/** The text in one session's copy, without ids, fingerprints and addresses. */
export function copyStrings(value: unknown, key?: string): string[] {
  if (typeof value === "string") return SKIP.has(key ?? "") ? [] : [value];
  if (Array.isArray(value)) return value.flatMap(v => copyStrings(v, key));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => copyStrings(v, k));
  return [];
}

/** Every line one session can show or read aloud, in any build, core-only wording included. Lines with no words are left out. */
export const shownLines = (session: unknown) => [...new Set(copyStrings(session))].filter(line => /\p{L}{2}/u.test(line));

export const clean = (text: string) => text.normalize("NFKC").replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, "").replace(/\s+/g, " ").trim();
export const quotes = (text: string) => text.replace(/'/g, "’").replace(/"/g, "”");

const word = (ch: string | undefined) => ch !== undefined && /[\p{L}\p{N}]/u.test(ch);

/** Separators between held texts: spaces, punctuation, quotation marks, blanks to fill in and numbering. */
const SEP = /(?:[_\s·:,.—–\-()“”‘’"!?]|\d+\.(?!\d)|\[\d+\])*/y;
const RUNS = /(?:[_\s·:,.—–\-()“”‘’"!?]|\d+\.(?!\d)|\[\d+\])+/g;
// A run that ends a sentence, a label or a quotation. Commas, hyphens and spaces alone join words inside one part.
const STRONG = /[_·:.—–()“”"!?]|\d+\.|\[\d+\]/;

/**
 * The parts a held text is made of: its sentences, labels, quotations and blanks, cut at separators that end one.
 * "Don’t pay while you check." is one part, so "pay while you check" is not held by it.
 */
export function parts(text: string) {
  const out: string[] = [];
  let last = 0;
  for (const m of text.matchAll(RUNS)) {
    const at = m.index!, end = at + m[0].length;
    // "e.g." or "07700.900" inside one word, with no space, does not end a part.
    if (!STRONG.test(m[0]) || (word(text[at - 1]) && word(text[end]) && !/\s/.test(m[0]))) continue;
    out.push(text.slice(last, at));
    last = end;
  }
  out.push(text.slice(last));
  return out.filter(part => /[\p{L}\p{N}]/u.test(part));
}

/**
 * Held texts keyed by what holds them (claim ids, for example), in the form they are compared: each whole text and each
 * of its parts, a numbered line without its number, and a short label without its full stop.
 */
export function heldTexts(entries: Iterable<[text: string, key: string]>) {
  const held = new Map<string, string[]>();
  const put = (text: string, key: string) => { if (text && !held.get(text)?.includes(key)) held.set(text, [...(held.get(text) ?? []), key]); };
  // Single quotation marks are separators too, so a text is also held without the ones it starts or ends with.
  const add = (text: string, key: string) => { put(text, key); put(text.replace(/^[‘’]+|[‘’]+$/g, ""), key); };
  for (const [raw, key] of entries) {
    const line = quotes(clean(raw));
    add(line, key);
    for (const part of parts(line)) add(part, key);
    // A numbered title is also read without its number, which the separators skip.
    if (/^\d+\. /.test(line)) add(line.replace(/^\d+\. /, ""), key);
    // A short label can be read with or without its full stop.
    if (line.length < 12 && line.endsWith(".")) add(line.slice(0, -1), key);
  }
  return held;
}

/**
 * Finds what holds a shown line. A line is held when it is a held text, or when it is made only of held texts (whole
 * texts or whole parts of them) and separators, joined only where a word ends. No text is cut inside a part, so a
 * line can't be held by stitching fragments together. Whole short sentences can still be joined in a new order, or one
 * left out, so this is looser than an exact copy: the age-group review and approval of each claim still read the words. Returns the keys of the texts the line was built from, or null
 * when some part of the line is held by none.
 */
export function holder(held: Map<string, string[]>) {
  const byStart = new Map<string, string[]>();
  for (const text of held.keys()) byStart.set(text.slice(0, 2), [...(byStart.get(text.slice(0, 2)) ?? []), text]);
  // Longest first, so a whole sentence is preferred to its opening words.
  for (const list of byStart.values()) list.sort((a, b) => b.length - a.length);
  const skip = (text: string, i: number) => { SEP.lastIndex = i; SEP.exec(text); return SEP.lastIndex; };
  return (raw: string): string[] | null => {
    const text = quotes(clean(raw));
    if (held.has(text)) return held.get(text)!;
    const memo = new Map<number, string[] | null>();
    const from = (start: number): string[] | null => {
      const i = skip(text, start);
      if (i >= text.length) return [];
      // Held texts join only where words end: "You" does not hold the start of "Young".
      if (word(text[i - 1]) && word(text[i])) return null;
      if (memo.has(i)) return memo.get(i)!;
      memo.set(i, null);
      let found: string[] | null = null;
      for (const line of byStart.get(text.slice(i, i + 2)) ?? []) {
        const rest = text.startsWith(line, i) ? from(i + line.length) : null;
        if (rest) { found = [...new Set([...held.get(line)!, ...rest])]; break; }
      }
      memo.set(i, found);
      return found;
    };
    return from(0);
  };
}

type Claim = { id: string; status: string; owner?: string; sources: string[]; wording: string; lines?: string[]; fixedParts?: string[]; scenes?: string[] };
const COURSE_SOURCE = /^(components\/course|app\/course|lib\/course)\//;

/** The course's own claims that can hold wording: not withdrawn, and from the course team or course files. A guide's or a membership page's words don't count. */
export const courseClaims = <C extends Claim>(claims: readonly C[]) => claims.filter(c => c.status !== "withdrawn" && (c.id === "CLM-232" ||
  c.id.startsWith("CLM-349-") || ["Team 8 Content", "KW-EDU-Course"].includes(c.owner ?? "") || c.sources.some(file => COURSE_SOURCE.test(file))));

/** Every text a claim holds, keyed by its id. */
export const claimEntries = (claims: readonly Claim[]) => claims.flatMap(c =>
  [c.wording, ...(c.lines ?? []), ...(c.fixedParts ?? []), ...(c.scenes ?? [])].map(text => [text, c.id] as [string, string]));
