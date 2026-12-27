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
  /** Rows that aren't a step with a resolved result, and tables that aren't step tables. Any at all confirms nothing. */
  openSteps: number;
  /** Steps with a resolved product result (Advice rows not counted). */
  steps: number;
}

/**
 * A review confirms a date only in this exact shape (Astra Q08). Every table is a step table whose header names a
 * "Step" and a "Result" column; notes go in their own column. Each row has a step and a result that is exactly one
 * resolved status, nothing added. Anything else, including a table of another kind, means the review confirms nothing.
 */
const RESOLVED = new Set(["match", "corrected", "removed", "reworded", "restored", "rewritten", "added"]);
const ADVICE = "advice";
const PASSED = /^PASS(?: after corrections)?\.?$/;
const AI_REVIEWER = /^AI model \(Claude [A-Za-z]+ \d+(?:\.\d+)?\), reading official (?:help )?pages(?: and legislation)? through a web reader\.?$/;

/** Splits a GFM table row, with or without its outer pipes. */
function cells(line: string): string[] {
  let row = line.trim();
  if (row.startsWith("|")) row = row.slice(1);
  if (row.endsWith("|") && !row.endsWith("\\|")) row = row.slice(0, -1);
  return row.split(/(?<!\\)\|/).map((c) => c.trim());
}
/** A GFM delimiter row: cells of hyphens with optional colons, such as | :-: | --- | (GFM example 199). */
const isDelimiter = (line: string) => line.includes("|") && cells(line).every((c) => /^:?-+:?$/.test(c));
/** A line that starts another block ends a table (GFM); any other non-blank line is a row. */
const endsTable = (line: string) => !line.trim() || /^\s*(?:#|>|```|~~~|[-*+] |\d+[.)] )/.test(line);
const plain = (text: string) => text.replace(/\*\*|__|[*_`]/g, "").trim();

/** Reads the header lines and every table of one review record. */
export function parseReview(markdown: string): SourceReview {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  // A header field counts only when it is named once, as "- Name: value" on one line, and the next line starts
  // something new (blank, another "- " item, a heading or a table). A repeated field or a continuation line makes it
  // unreadable, so the review confirms nothing (review of 5f9e0a5f).
  const field = (name: string) => {
    const named = lines.map((line, i) => ({ line, i }))
      .filter(({ line }) => new RegExp(`^[\\s>*+\\-]*(?:\\*\\*|__)?${name}(?:\\*\\*|__)?[ \\t]*:`, "i").test(line));
    if (named.length !== 1) return null;
    const { line, i } = named[0];
    const m = new RegExp(`^-[ \\t]+${name}:[ \\t]*(.*)$`).exec(line);
    const next = lines[i + 1] ?? "";
    if (!m || !(next.trim() === "" || /^(?:- |#|\|)/.test(next))) return null;
    return plain(m[1]) || null;
  };
  const date = field("Date");
  const result = field("Result");
  const reviewer = field("Reviewer");
  const fingerprint = /^sha256 ([0-9a-f]{64})$/.exec(field("Guide text") ?? "")?.[1] ?? null;

  let steps = 0;
  // A fenced or indented code block, or an HTML comment, can hide or fake a step table: treat it as unresolved.
  let openSteps = lines.filter((line) => /^\s*(?:```|~~~)|<!--/.test(line) || (/^(?: {4}|\t)/.test(line) && line.includes("|"))).length;
  for (let i = 1; i < lines.length; i++) {
    if (!isDelimiter(lines[i]) || endsTable(lines[i - 1])) continue;
    const header = cells(lines[i - 1]).map((c) => plain(c).toLowerCase());
    const step = header.indexOf("step");
    const at = header.indexOf("result");
    if (step < 0 || at < 0 || header.length !== cells(lines[i]).length) {
      openSteps++; // A table that isn't a step table, or whose header doesn't match its columns.
      continue;
    }
    let rows = 0;
    for (let j = i + 1; j < lines.length && !endsTable(lines[j]); j++) {
      const row = cells(lines[j]).map(plain);
      const status = row[at]?.replace(/\.$/, "").toLowerCase() ?? "";
      rows++;
      if (!row[step] || !(RESOLVED.has(status) || status === ADVICE)) openSteps++;
      else if (status !== ADVICE) steps++;
    }
    if (rows === 0) openSteps++;
  }
  const aiOnly = !!reviewer && AI_REVIEWER.test(reviewer);
  return { date: date ? isoDay(date) : null, passed: PASSED.test(result ?? ""), reviewer, aiOnly, fingerprint, openSteps, steps };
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
