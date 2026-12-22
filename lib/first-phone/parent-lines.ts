/**
 * /sample and the free /plan are read by parents deciding what to do (red-team review, 18 Dec 2026, F3). The fact file
 * (lib/first-phone/facts.ts) records where the makers' own pages disagree or say nothing; those research notes stay in
 * the fact file and the member pages, but /sample and /plan show only what a parent can act on. Sentences that only report on the makers'
 * pages are dropped here; nothing is reworded or added, so no device instruction is invented.
 */
const SOURCE_NOTES = [
  /\bpages? (?:do|does) not (?:say|describe|fully agree)\b/i,
  /\bpages give (?:three|two) different answers\b/i,
  /\bpages checked give no\b/i,
  /\b(?:disagree|do not fully agree)\b/i,
  /^Its [\w-]+ page (?:says|is the one)\b/,
  /\bFAQ says nearly all\b/,
  /\ba separate Google page says\b/,
  /^Google's dedicated page and its FAQ say\b/,
];

/** True for a sentence that reports on the makers' pages rather than telling a parent what to do. */
export function isSourceNote(sentence: string): boolean {
  return SOURCE_NOTES.some((pattern) => pattern.test(sentence));
}

/** The line with its source-note sentences removed, or null when nothing a parent can act on is left. */
export function parentLine(line: string): string | null {
  // Split only where a sentence ends and a new one starts, so "familylink.google.com" stays whole.
  const sentences = line.split(/(?<=[.!?]["”]?)\s+(?=[A-Z"“])/);
  const kept: string[] = [];
  let dropped = false;
  for (const sentence of sentences.map((s) => s.trim()).filter(Boolean)) {
    // A sentence that carries on from a dropped note ("They ...", "Its ...") goes with it.
    dropped = isSourceNote(sentence) || (dropped && /^(?:They|It|Its|This)\b/.test(sentence));
    if (!dropped) kept.push(sentence);
  }
  return kept.length ? kept.join(" ") : null;
}

/** Parent-facing lines only, in order. */
export function parentLines(lines: readonly string[]): string[] {
  return lines.map(parentLine).filter((line): line is string => line !== null);
}

/**
 * Shown where the source conflicts were. Grounded in the fact file: the parent gets Family Link from the App Store
 * (pairing "where"), and every step already links to the maker's page.
 */
export const CHECK_ON_YOUR_PHONE =
  "Where your phone's screens look different from these steps, check the setting on the phone itself or open Google's own page for that step.";

/** The same line for either maker. */
export function checkOnYourPhone(maker: "Apple" | "Google"): string {
  return CHECK_ON_YOUR_PHONE.replace("Google's", `${maker}'s`);
}
