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
  /** Each step's "Says" cell. confirmedCheck requires every one to appear word for word in the guide. */
  says: string[];
  /** Each step's Source link. confirmedCheck requires every one to be among the guide's own source links. */
  sources: string[];
}

/**
 * A review confirms a date only in one exact shape, read line by line. It is a pure allow-list (Astra Q08 and three
 * reviews of the fix): the only lines allowed are
 * - one title, "# Source review: <slug>", before the header fields;
 * - the four header fields, each once, as "- Name: value", together in one block followed by a blank line;
 * - step tables: a "| … |" header naming Step and Result (other columns only Says, What the guide says, Source,
 *   Source read or Notes, none twice), its delimiter on the very next line, then rows with exactly as many cells,
 *   each with a step number such as 3 or 3a, a result that is exactly one resolved status, and a Notes cell, if
 *   there is one, that is empty or "—";
 * - blank lines.
 * Any other line, prose and headings included, means the record confirms nothing.
 */
const FIELDS = ["Date", "Reviewer", "Result", "Guide text"] as const;
const RESOLVED = new Set(["match", "corrected", "removed", "reworded", "restored", "rewritten", "added"]);
const ADVICE = "advice";
const COLUMNS = new Set(["step", "says", "what the guide says", "source", "source read", "result", "notes"]);
const PASSED = /^PASS(?: after corrections)?\.?$/;
const AI_REVIEWER = /^AI model \(Claude [A-Za-z]+ \d+(?:\.\d+)?\), reading official (?:help )?pages(?: and legislation)? through a web reader\.?$/;
const TITLE = /^# Source review: [a-z0-9-]+$/;
const STEP = /^\d+[a-z]?$/;
/** The Source cell is one bare https link and nothing else; it must be one of the guide's own source links. */
const SOURCE = /^https:\/\/\S+$/;
/** The Says cell quotes the guide: no brackets, semicolons or colons to hang a qualification on. */
const SAYS_BANNED = /[();:]/;
const ROW = /^\|.*\|$/;
const DELIMITER = /^\|(?:[ \t]*:?-+:?[ \t]*\|)+$/;

function cells(line: string): string[] {
  return line.slice(1, -1).split("|").map((c) => c.trim());
}
const plain = (text: string) => text.replace(/\*\*|__|[*_`]/g, "").trim();

/** Reads one review record. */
export function parseReview(markdown: string): SourceReview {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n").map((line) => line.replace(/[ \t]+$/, ""));
  let unreadable = 0;
  let steps = 0;
  const values = new Map<string, string | null>();
  const fieldAt: number[] = [];
  let titled = false;
  let tables = 0;
  const says: string[] = [];
  const sources: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line === "") continue;
    const field = /^- (Date|Reviewer|Result|Guide text): (.+)$/.exec(line);
    if (field) {
      if (tables > 0) unreadable++; // The fields come before any table.
      // A field named twice is unreadable.
      values.set(field[1], values.has(field[1]) ? null : plain(field[2]) || null);
      if (values.get(field[1]) === null) unreadable++;
      fieldAt.push(i);
      continue;
    }
    if (TITLE.test(line) && !titled && fieldAt.length === 0 && tables === 0) {
      titled = true;
      continue;
    }
    if (ROW.test(line)) {
      const header = cells(line).map((c) => plain(c).toLowerCase());
      const delimiter = lines[i + 1] ?? "";
      const step = header.indexOf("step");
      const result = header.indexOf("result");
      const notes = header.indexOf("notes");
      const quote = Math.max(header.indexOf("says"), header.indexOf("what the guide says"));
      const source = Math.max(header.indexOf("source"), header.indexOf("source read"));
      tables++;
      // Every step table names the step, what the guide says, the source read and the result.
      if (!DELIMITER.test(delimiter) || cells(delimiter).length !== header.length || step < 0 || result < 0 ||
        quote < 0 || source < 0 || (header.includes("says") && header.includes("what the guide says")) ||
        (header.includes("source") && header.includes("source read")) ||
        new Set(header).size !== header.length || header.some((c) => !COLUMNS.has(c))) {
        unreadable++;
        continue;
      }
      let rows = 0;
      let j = i + 2;
      for (; j < lines.length && lines[j] !== ""; j++) {
        rows++;
        const rawRow = ROW.test(lines[j]) ? cells(lines[j]) : [];
        const row = rawRow.map(plain);
        const status = row[result]?.replace(/\.$/, "").toLowerCase() ?? "";
        const advice = status === ADVICE;
        // Advice has no source: its cell is exactly "—". Every other row names one bare link.
        const sourceOk = advice ? rawRow[source] === "—" : SOURCE.test(rawRow[source] ?? "");
        const quoted = rawRow[quote] ?? "";
        if (row.length !== header.length || !STEP.test(row[step] ?? "") || /[<>]/.test(lines[j]) ||
          (notes >= 0 && row[notes] !== "" && row[notes] !== "—") || !(RESOLVED.has(status) || advice) ||
          !sourceOk || !quoted || SAYS_BANNED.test(quoted)) unreadable++;
        else {
          says.push(quoted);
          if (!advice) sources.push(rawRow[source]);
          if (!advice) steps++;
        }
      }
      if (rows === 0) unreadable++;
      i = j - 1;
      continue;
    }
    unreadable++; // Anything else: prose, headings, lists, quotes, code, HTML.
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
  return { date: date ? isoDay(date) : null, passed: PASSED.test(value("Result") ?? ""), reviewer, aiOnly, fingerprint, openSteps: unreadable, steps, says, sources };
}

/**
 * The confirmed full-check day for a guide, or undefined. `claimed` is the guide's own sourcesCheckedOn; `raw` its
 * whole file; `links` its source links.
 */
export function confirmedCheck(
  slug: string,
  claimed: unknown,
  raw: string,
  links: { url?: string; consultedOn?: string }[],
  read: (slug: string) => string | null = readReview,
): string | undefined {
  if (!validDay(claimed)) return undefined;
  const markdown = read(slug);
  if (!markdown) return undefined;
  const review = parseReview(markdown);
  if (review.date !== claimed || !review.passed || !review.aiOnly || review.steps === 0 || review.openSteps > 0) return undefined;
  if (review.fingerprint !== guideFingerprint(raw)) return undefined;
  // Each step quotes the guide word for word, so the table can't describe a different or unfinished check.
  // Quotes come from the guide's body, not its frontmatter.
  const words = (text: string) => text.replace(/\s+/g, " ");
  const body = words(raw.replace(/^---\n[\s\S]*?\n---\n/, ""));
  if (!review.says.every((quoted) => body.includes(words(quoted)))) return undefined;
  // Every source read is one of the guide's own source links, exactly as its frontmatter lists it.
  const urls = new Set(links.map((l) => l.url).filter(Boolean));
  if (!review.sources.every((url) => urls.has(url))) return undefined;
  const dated = links.filter((l) => l.consultedOn);
  if (!dated.length || !dated.every((l) => l.consultedOn === claimed)) return undefined;
  return claimed;
}

/** A guide's review record, or null. */
export function readReview(slug: string, dir = REVIEWS_DIR): string | null {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  const file = path.join(dir, `${slug}.md`);
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }
}
