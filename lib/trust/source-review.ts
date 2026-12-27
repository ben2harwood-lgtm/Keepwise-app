import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { validDay } from "../../contracts/primitives";

/**
 * Evidence for a guide's full source check (Astra B61, J01-2). A date in a guide's frontmatter is not enough: it
 * counts only when docs/content/source-reviews/<slug>.md records a passing review, on that same day, of this exact
 * version of the guide, with no step left open, and every dated source link in the guide was read that day.
 * Anything missing or different and the guide has no confirmed check. It fails closed, so a build that can't read
 * the review file shows no date.
 */

export const REVIEWS_DIR = path.join(process.cwd(), "docs", "content", "source-reviews");

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

/**
 * The version of a guide a review covers: the whole file, except the lines that record dates about it (the edit
 * date and the check date itself). Any change to the steps, the summary or the source links gives a new value.
 */
export function guideFingerprint(raw: string): string {
  const text = raw.replace(/\r\n/g, "\n").split("\n").filter((line) => !/^(?:updatedAt|sourcesCheckedOn):/.test(line)).join("\n");
  return createHash("sha256").update(text).digest("hex");
}

/** "21 December 2026" → "2026-12-21". */
function isoDay(text: string): string | null {
  const m = /^(\d{1,2}) ([A-Za-z]+) (\d{4})$/.exec(text.trim());
  if (!m) return null;
  const month = MONTHS.indexOf(m[2].toLowerCase());
  if (month < 0) return null;
  const day = `${m[3]}-${String(month + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return validDay(day) ? day : null;
}

export interface SourceReview {
  date: string | null;
  /** The overall result is exactly "PASS" or "PASS after corrections": nothing qualified or pending. */
  passed: boolean;
  reviewer: string | null;
  /** True only for the one reviewer wording an AI-only review uses (Astra Q08, J01-3). */
  aiOnly: boolean;
  fingerprint: string | null;
  /** Lines this parser can't read as a resolved step, a header field, a heading or plain prose. Any at all confirms nothing. */
  openSteps: number;
  /** Steps with a resolved product result (Advice rows not counted). */
  steps: number;
}

/**
 * A review confirms a date only in one exact shape, read line by line, and anything else confirms nothing (Astra Q08
 * and two reviews of the fix). Allowed lines:
 * - the four header fields, each once, as "- Name: value", together in one block followed by a blank line;
 * - step tables: a "| … |" header naming Step and Result (other columns only Says, What the guide says, Source,
 *   Source read or Notes, none twice), its delimiter on the very next line, then rows with exactly as many cells,
 *   each with a step and a result that is exactly one resolved status;
 * - headings and plain prose lines that say nothing about results, status or open questions;
 * - blank lines.
 * Lists, quotes, code, HTML, comments, a stray "|" or any other form of a field make the review unreadable.
 */
const FIELDS = ["Date", "Reviewer", "Result", "Guide text"] as const;
const RESOLVED = new Set(["match", "corrected", "removed", "reworded", "restored", "rewritten", "added"]);
const ADVICE = "advice";
const COLUMNS = new Set(["step", "says", "what the guide says", "source", "source read", "result", "notes"]);
const PASSED = /^PASS(?: after corrections)?\.?$/;
const AI_REVIEWER = /^AI model \(Claude [A-Za-z]+ \d+(?:\.\d+)?\), reading official (?:help )?pages(?: and legislation)? through a web reader\.?$/;
/** Words that can only belong in a header field or a result cell. Anywhere else they make the review unreadable. */
const LOADED = /\b(?:results?|status(?:es)?|verdicts?|outcomes?|pending|review date|reviewers?|reviewed by|guide text|unverified|unresolved|unread(?:able)?|not readable|not checked|unchecked|open|fail(?:s|ed|ure)?|todo)\b/i;
const ROW = /^\|.*\|$/;
const DELIMITER = /^\|(?:[ \t]*:?-+:?[ \t]*\|)+$/;

function cells(line: string): string[] {
  return line.slice(1, -1).split("|").map((c) => c.trim());
}
const plain = (text: string) => text.replace(/\*\*|__|[*_`]/g, "").trim();
const isProse = (line: string) => !/^[\s\-*+>#|<`~]|^\d+[.)]/.test(line) && !/[|<>]/.test(line) && !LOADED.test(line);

/** Reads one review record. */
export function parseReview(markdown: string): SourceReview {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n").map((line) => line.replace(/[ \t]+$/, ""));
  let unreadable = 0;
  let steps = 0;
  const values = new Map<string, string | null>();
  const fieldAt: number[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line === "") continue;
    const field = /^- (Date|Reviewer|Result|Guide text): (.+)$/.exec(line);
    if (field) {
      // A field named twice is unreadable.
      values.set(field[1], values.has(field[1]) ? null : plain(field[2]) || null);
      if (values.get(field[1]) === null) unreadable++;
      fieldAt.push(i);
      continue;
    }
    if (/^#{1,3} [^|<>]+$/.test(line) && !LOADED.test(line.replace(/^# Source review:.*$/, "#"))) continue;
    if (ROW.test(line)) {
      const header = cells(line).map((c) => plain(c).toLowerCase());
      const delimiter = lines[i + 1] ?? "";
      const step = header.indexOf("step");
      const result = header.indexOf("result");
      const notes = header.indexOf("notes");
      if (!DELIMITER.test(delimiter) || cells(delimiter).length !== header.length || step < 0 || result < 0 ||
        new Set(header).size !== header.length || header.some((c) => !COLUMNS.has(c))) {
        unreadable++;
        continue;
      }
      let rows = 0;
      let j = i + 2;
      for (; j < lines.length && lines[j] !== ""; j++) {
        rows++;
        const row = ROW.test(lines[j]) ? cells(lines[j]).map(plain) : [];
        const status = row[result]?.replace(/\.$/, "").toLowerCase() ?? "";
        if (row.length !== header.length || !row[step] || /[<>]/.test(lines[j]) ||
          (notes >= 0 && LOADED.test(row[notes])) || !(RESOLVED.has(status) || status === ADVICE)) unreadable++;
        else if (status !== ADVICE) steps++;
      }
      if (rows === 0) unreadable++;
      i = j - 1;
      continue;
    }
    if (isProse(line)) continue;
    unreadable++;
  }

  // The header fields sit together in one block, each once, with a blank line after it.
  const block = fieldAt.length === FIELDS.length && fieldAt.every((at, k) => k === 0 || at === fieldAt[k - 1] + 1) &&
    (lines[fieldAt[fieldAt.length - 1] + 1] ?? "") === "";
  if (!block) unreadable++;
  const value = (name: (typeof FIELDS)[number]) => values.get(name) ?? null;
  const date = value("Date");
  const reviewer = value("Reviewer");
  const fingerprint = /^sha256 ([0-9a-f]{64})$/.exec(value("Guide text") ?? "")?.[1] ?? null;
  const aiOnly = !!reviewer && AI_REVIEWER.test(reviewer);
  return { date: date ? isoDay(date) : null, passed: PASSED.test(value("Result") ?? ""), reviewer, aiOnly, fingerprint, openSteps: unreadable, steps };
}

/**
 * The confirmed full-check day for a guide, or undefined. `claimed` is the guide's own sourcesCheckedOn; `raw` its
 * whole file; `links` its source links.
 */
export function confirmedCheck(
  slug: string,
  claimed: unknown,
  raw: string,
  links: { consultedOn?: string }[],
  readReview: (slug: string) => string | null = readReviewFile,
): string | undefined {
  if (!validDay(claimed)) return undefined;
  const markdown = readReview(slug);
  if (!markdown) return undefined;
  const review = parseReview(markdown);
  if (review.date !== claimed || !review.passed || !review.aiOnly || review.steps === 0 || review.openSteps > 0) return undefined;
  if (review.fingerprint !== guideFingerprint(raw)) return undefined;
  const dated = links.filter((l) => l.consultedOn);
  if (!dated.length || !dated.every((l) => l.consultedOn === claimed)) return undefined;
  return claimed;
}

function readReviewFile(slug: string): string | null {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  const file = path.join(REVIEWS_DIR, `${slug}.md`);
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }
}
