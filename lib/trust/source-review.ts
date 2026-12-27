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
  passed: boolean;
  reviewer: string | null;
  /** True only when the reviewer is named as an AI model and no human (the public lines say so). */
  aiOnly: boolean;
  fingerprint: string | null;
  /** Step rows whose result isn't a recognised, resolved one. Any at all and the review confirms nothing. */
  openSteps: number;
  steps: number;
}

/** Resolved results a step can have. Anything else, or any mention of an open question, is unresolved (Astra R21, J01-2). */
const RESOLVED = /^(?:match|matches|corrected|removed|reworded|restored|rewritten|added|detail added|advice|—|-)(?![a-z])/i;
const UNRESOLVED = /\b(?:open|unverified|unreadable|not readable|unconfirmed|unchecked|pending|todo|fail(?:ed)?)\b/i;

/** Splits a GFM table row, with or without its outer pipes. */
function cells(line: string): string[] {
  let row = line.trim();
  if (row.startsWith("|")) row = row.slice(1);
  if (row.endsWith("|") && !row.endsWith("\\|")) row = row.slice(0, -1);
  return row.split(/(?<!\\)\|/).map((c) => c.trim());
}
const DELIMITER = /^\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/;
const plain = (text: string) => text.replace(/\*\*|__|[*_`]/g, "").trim();

/** Reads the header lines and every step table of one review record. */
export function parseReview(markdown: string): SourceReview {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  // One field per line: [ \t] never runs on into the next line, so an empty field stays empty (J01-3).
  const field = (name: string) => {
    const m = new RegExp(`^-[ \\t]+${name}:[ \\t]*(.*)$`, "m").exec(markdown);
    const value = m ? plain(m[1]) : "";
    return value || null;
  };
  const date = field("Date");
  const result = field("Result");
  const reviewer = field("Reviewer");
  const fingerprint = /^sha256 ([0-9a-f]{64})$/.exec(field("Guide text") ?? "")?.[1] ?? null;

  let steps = 0;
  let openSteps = 0;
  for (let i = 1; i < lines.length; i++) {
    if (!DELIMITER.test(lines[i]) || !lines[i - 1].includes("|")) continue;
    const header = cells(lines[i - 1]).map((c) => plain(c).toLowerCase());
    const at = header.indexOf("result");
    const column = at >= 0 ? at : header.length - 1;
    for (let j = i + 1; j < lines.length && lines[j].trim() && lines[j].includes("|"); j++) {
      const cell = plain(cells(lines[j])[column] ?? "");
      steps++;
      if (!RESOLVED.test(cell) || UNRESOLVED.test(cell)) openSteps++;
    }
  }
  const aiOnly = !!reviewer && /^AI model\b/i.test(reviewer) && !/\b(?:human|person|editor|people)\b/i.test(reviewer);
  return { date: date ? isoDay(date) : null, passed: /^PASS\b/.test(result ?? ""), reviewer, aiOnly, fingerprint, openSteps, steps };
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
