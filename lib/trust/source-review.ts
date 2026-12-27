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
  fingerprint: string | null;
  openSteps: number;
}

/** Reads the header lines and step table of one review record. */
export function parseReview(markdown: string): SourceReview {
  const field = (name: string) => new RegExp(`^- ${name}:\\s*(.+)$`, "m").exec(markdown)?.[1].trim() ?? null;
  const date = field("Date");
  const result = field("Result");
  const fingerprint = /^sha256 ([0-9a-f]{64})$/.exec(field("Guide text") ?? "")?.[1] ?? null;
  // A row whose result cell opens with "Open" or "Unverified" is a step the review couldn't confirm.
  const openSteps = markdown.split("\n").filter((line) => {
    const cells = line.split("|").map((c) => c.trim()).filter(Boolean);
    return line.trim().startsWith("|") && cells.length > 1 && /^(?:open|unverified)\b/i.test(cells[cells.length - 1]);
  }).length;
  return { date: date ? isoDay(date) : null, passed: /^PASS\b/.test(result ?? ""), reviewer: field("Reviewer"), fingerprint, openSteps };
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
  if (review.date !== claimed || !review.passed || !review.reviewer || review.openSteps > 0) return undefined;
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
