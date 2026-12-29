import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { validDay } from "../../contracts/primitives";

/**
 * Evidence for a guide's full source check (Astra B61, J01-2; Astra Q22). A date in a guide's frontmatter is not enough: it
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

export interface ReviewRow {
  step: string;
  says: string;
  advice: boolean;
  /** The row's result, lower case without a final full stop: "match", "corrected", "removed" and so on. */
  result: string;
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
  /** Each step's "Says" cell, in order (Advice rows included). */
  says: string[];
  /**
   * Every readable row (Advice included): its Step cell, its Says cell and whether it is Advice. confirmedCheck pairs
   * each row with exactly one of the guide's steps, by number and full text (Astra Q22, J01-5 and J01-6).
   */
  rows: ReviewRow[];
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
/**
 * A step number such as 3 or 3a, "—" for a block with no number (the intro or an unnumbered section, Astra Q22), or
 * "Title" or "Summary" for the guide's title and summary, which the guide page shows above the body (Astra roll-65 Q02,
 * J01-1).
 */
const STEP = /^(?:\d+[a-z]?|—|Title|Summary)$/;
/** The rows for the guide's title and summary: their Says cell must be the whole frontmatter value, exactly. */
const SHOWN_FIELDS = ["Title", "Summary"] as const;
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
  const reviewRows: ReviewRow[] = [];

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
          // A title or summary row must quote the whole value exactly (confirmedCheck), so nothing can hang on a colon
          // there, and titles have them ("WhatsApp: the settings to check together").
          !sourceOk || !quoted || (!SHOWN_FIELDS.some((f) => f === row[step]) && SAYS_BANNED.test(quoted))) unreadable++;
        else {
          says.push(quoted);
          reviewRows.push({ step: row[step], says: quoted, advice, result: status });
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
  return { date: date ? isoDay(date) : null, passed: PASSED.test(value("Result") ?? ""), reviewer, aiOnly, fingerprint, openSteps: unreadable, steps, says, sources, rows: reviewRows };
}

/**
 * The guide's text as a reader sees it, for matching a review against: Windows line endings made "\n", a leading
 * byte-order mark dropped and the frontmatter removed. Null when the file opens a frontmatter block that never closes,
 * so the body can't be told apart from it (fails closed). Astra Q22, J01-7.
 */
export function guideBody(raw: string): string | null {
  const text = raw.replace(/\r\n?/g, "\n").replace(/^\uFEFF/, "");
  if (!/^---\n/.test(text)) return text;
  const m = /^---\n[\s\S]*?\n---[ \t]*(?:\n|$)/.exec(text);
  return m ? text.slice(m[0].length) : null;
}

/** One step of a guide: the number it shows and its full text. */
export interface GuideStep {
  number: string;
  text: string;
}

/**
 * A step's text as a reader sees it, or null when that can't be told for sure (Astra roll-20 Q02, J01-1). Only genuine
 * formatting is taken out: **bold**, *italics* and a link written [words](https://address), which reads as its words.
 * Runs of whitespace become one space and one full stop at the end is dropped. Anything else that Markdown could
 * read as formatting, or as text, depending on the renderer gives null, so the step can't be matched and the guide
 * gets no date: a bracket left over (such as [Allow](only on your own device), which shows as typed), a backslash
 * escape (@school\_help), a backtick, a tilde, an angle bracket, an HTML entity, a * left over, or an underscore that
 * isn't between two letters or digits. Every visible character otherwise stays, so a dropped "not", a dropped
 * condition or a changed handle no longer matches (Astra Q22, J01-6).
 */
/**
 * Emphasis taken out only where CommonMark certainly renders it (Astra roll-25 Q01, J01-1): the opening marker
 * follows the start, a space or an opening quote or bracket and comes before a character that isn't a space or *,
 * and the closing marker comes after such a character and before the end, a space or closing punctuation. Anything
 * else, such as the literal asterisks in 12*#*34, is left in, and a * left in means the step can't be matched.
 */
const BOLD = /(^|[\s(\[“‘"'])\*\*([^\s*][^*\n]*?(?<=[^\s*]))\*\*(?=$|[\s.,;:!?)\]’'"”])/gu;
const ITALIC = /(^|[\s(\[“‘"'])\*([^\s*][^*\n]*?(?<=[^\s*]))\*(?=$|[\s.,;:!?)\]’'"”])/gu;

export function stepText(text: string): string | null {
  // A * inside a link's words can't be emphasis with a * outside it (CommonMark: links bind first), so taking the link
  // syntax out first would let *[123*](https://…) read as emphasised 123 while the family sees *123*. Refuse it
  // (Astra roll-65 Q01, J01-1).
  if (/\[[^\[\]\n]*\*[^\[\]\n]*\]\(/.test(text)) return null;
  const shown = text
    .replace(/\[([^\[\]\n]+)\]\((https:\/\/[^\s()<>]+)\)/g, "$1")
    .replace(BOLD, "$1$2")
    .replace(ITALIC, "$1$2");
  if (/[\[\]\\`~<>*]|&[#a-zA-Z0-9]+;/.test(shown)) return null;
  if (/(?:^|[^\p{L}\p{N}])_|_(?:$|[^\p{L}\p{N}])/u.test(shown)) return null;
  return shown
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\.$/, "")
    .trim();
}

const HEADING = /^ {0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/;
const NUMBERED = /^(\d{1,9})[.)](?:[ \t]+(.*))?$/;
/** A numbered item: its indent, number, marker, the spaces after the marker and its words. */
const ITEM = /^([ \t]*)(\d{1,9})([.)])(?:([ \t]+)(.*))?$/;
const BULLET = /^[ \t]{0,3}[-*+][ \t]/;
const FENCE = /^[ \t]{0,3}(```|~~~)/;

/**
 * The guide's steps (docs/content/source-reviews/README.md, "Which lines are steps"). Every line of the body belongs
 * to at least one step, so nothing a family reads goes unreviewed (Astra Q22, second review). A step is
 * - the intro: everything before the first heading, if it has any words. Its number is "—";
 * - an unnumbered section, "## What this does and doesn't do": the heading words and every line under it up to the
 *   next heading. Its number is "—";
 * and, outside fenced code,
 * - a numbered heading, "## 2. Turn off guest browsing" (any level, "2." or "2)"): its text is the heading words and
 *   every line under it up to the next heading; or
 * - a numbered list item, "3. Turn off Guest browsing." (or "3)"): its text is the item's words and every line that
 *   belongs to it, that is lines straight after it (no blank line between) and indented lines, up to the next
 *   numbered item at its own level, a bullet that isn't indented, a heading, or an unindented line after a blank line.
 * A numbered list nested inside a step belongs to that step's text. Numbers can repeat when each section restarts its
 * list, so a step is the pair of its number and its text. Null when two steps have the same number and the same text,
 * because a review row could not say which one it covers (fails closed).
 */
export function guideSteps(body: string): GuideStep[] | null {
  const lines = body.replace(/\r\n?/g, "\n").split("\n");
  const steps: { number: string; lines: string[] }[] = [];
  // The intro is a block of its own; it is dropped at the end only if it has no words.
  const intro = { number: "—", lines: [] as string[] };
  let section: { number: string; lines: string[] } | null = intro;
  steps.push(intro);
  // `content` is the column where the item's words start (indent, marker and the spaces after it). A line belongs to
  // the item only when it is indented at least that far (Astra roll-25 Q01, J01-2, after CommonMark's list items).
  let item: { number: string; content: number; lines: string[] } | null = null;
  let blank = false;
  let fence: string | null = null;

  for (const line of lines) {
    if (fence) {
      section?.lines.push(line);
      item?.lines.push(line);
      if (line.trim().startsWith(fence)) fence = null;
      continue;
    }
    const fenced = FENCE.exec(line);
    if (fenced) {
      fence = fenced[1];
      section?.lines.push(line);
      if (item && (/^[ \t]*/.exec(line)![0].length < item.content)) item = null;
      item?.lines.push(line);
      blank = false;
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      item = null;
      blank = false;
      const numbered = NUMBERED.exec(heading[2]);
      // Every heading opens a block: numbered ones carry their number, the rest "—".
      section = numbered ? { number: numbered[1], lines: [numbered[2] ?? ""] } : { number: "—", lines: [heading[2]] };
      steps.push(section);
      continue;
    }
    if (!section) return null; // A line outside every block: never the case, but fail closed if it were.
    section.lines.push(line);
    if (line.trim() === "") {
      blank = true;
      item?.lines.push(line);
      continue;
    }
    const lead = /^[ \t]*/.exec(line)![0];
    // A tab in the indent leaves the nesting uncertain, so the guide can't be matched (refuse rather than interpret).
    if (lead.includes("\t")) return null;
    const numberedItem = ITEM.exec(line);
    if (item && lead.length >= item.content) {
      item.lines.push(line); // Indented to the item's words: nested lists included, it belongs to the open step.
    } else if (numberedItem) {
      // Any numbered item not indented to the open item's words is a new step, at whatever indent (J01-1 roll-20 Q02,
      // J01-2 roll-25 Q01). Five or more spaces after the marker would make code, not words: refuse.
      const gap = numberedItem[4] ?? "";
      if (gap.includes("\t") || gap.length > 4) return null;
      const content = lead.length + numberedItem[2].length + 1 + (numberedItem[5] ? gap.length : 1);
      item = { number: numberedItem[2], content, lines: [numberedItem[5] ?? ""] };
      steps.push(item);
    } else if (item && !blank && !BULLET.test(line)) {
      item.lines.push(line); // A line straight after the item continues it (CommonMark's lazy continuation).
    } else {
      item = null;
    }
    blank = false;
  }

  const texts = steps.map((s) => ({ number: s.number, text: stepText(s.lines.join("\n")) }));
  // A step whose text can't be read for sure means the guide can't be matched at all (fails closed).
  if (texts.some((s) => s.text === null)) return null;
  const result = (texts as GuideStep[]).filter((s, k) => !(k === 0 && s.text === "")); // No intro.
  const seen = new Set<string>();
  for (const s of result) {
    const key = `${s.number}\n${s.text}`;
    if (seen.has(key)) return null;
    seen.add(key);
  }
  return result;
}

/**
 * The guide's title or summary as the page shows it, for matching: plain text (the page doesn't read it as Markdown),
 * with runs of whitespace as one space and one final full stop dropped. Null when it isn't a non-empty string, or when
 * it has anything stepText would read as formatting, so the plain words and a review's quote could differ (fails
 * closed).
 */
export function shownFieldText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const literal = value.replace(/\s+/g, " ").trim().replace(/\.$/, "").trim();
  return literal && stepText(value) === literal ? literal : null;
}

/**
 * The confirmed full-check day for a guide, or undefined. `claimed` is the guide's own sourcesCheckedOn; `raw` its
 * whole file; `links` its source links; `body` the guide's content as gray-matter parsed it (frontmatter removed);
 * `front` its frontmatter as gray-matter parsed it, for the title and summary the page shows. Without `body`, the body
 * is worked out from `raw` (guideBody). Without `front`, there is no date.
 */
export function confirmedCheck(
  slug: string,
  claimed: unknown,
  raw: string,
  links: { url?: string; consultedOn?: string }[],
  read: (slug: string) => string | null = readReview,
  body?: string,
  front?: { title?: unknown; summary?: unknown },
): string | undefined {
  if (!validDay(claimed)) return undefined;
  const markdown = read(slug);
  if (!markdown) return undefined;
  const review = parseReview(markdown);
  if (review.date !== claimed || !review.passed || !review.aiOnly || review.steps === 0 || review.openSteps > 0) return undefined;
  if (review.fingerprint !== guideFingerprint(raw)) return undefined;
  // The review covers every step of the guide, once each, quoting the step's whole text (Astra Q22, J01-5 to J01-7):
  // each row names one step by its number and full text, and each step has exactly one row. A missing step, a
  // repeated row, a row that quotes only part of a step or a step that is not there gives no date.
  // gray-matter's content has no frontmatter left in it, so only its line endings are made "\n".
  const text = body === undefined ? guideBody(raw) : body.replace(/\r\n?/g, "\n");
  if (text === null) return undefined;
  const bodySteps = guideSteps(text);
  if (!bodySteps || bodySteps.length === 0) return undefined;
  // The page shows the title and summary above the body, so each needs its own row quoting it in full, against a
  // source, like any step (Astra roll-65 Q02, J01-1). A caller that doesn't pass the frontmatter, a guide whose title or
  // summary can't be read, or one with no row for either, gets no date.
  if (!front || typeof front !== "object") return undefined;
  const title = shownFieldText(front.title);
  const summary = shownFieldText(front.summary);
  if (title === null || summary === null) return undefined;
  const steps: GuideStep[] = [{ number: "Title", text: title }, { number: "Summary", text: summary }, ...bodySteps];
  if (review.rows.length !== steps.length) return undefined;
  // The guide doesn't mark which blocks are advice, so an Advice row can't stand in for a step: every block, intro
  // and unnumbered sections included, is checked against a source (fails closed, Astra Q22 second review).
  if (review.rows.some((row) => row.advice)) return undefined;
  // Every row stands for a step that is still in the guide, so a Removed row confirms nothing: a forgotten deletion
  // would otherwise be dated (Astra roll-20 Q02, J01-3).
  if (review.rows.some((row) => row.result === "removed")) return undefined;
  const covered = new Array<number>(steps.length).fill(0);
  for (const row of review.rows) {
    const says = stepText(row.says);
    if (says === null) return undefined;
    const at = steps.flatMap((s, k) => (s.number === row.step && s.text === says ? [k] : []));
    if (at.length !== 1) return undefined;
    covered[at[0]]++;
  }
  if (!covered.every((n) => n === 1)) return undefined;
  // Every source read is one of the guide's own source links, exactly as its frontmatter lists it, and one that carries
  // the claimed day as its consultation date: an unrelated dated link can't vouch for another row (Astra roll-25 Q01,
  // J01-4).
  const consulted = new Set(links.filter((l) => l.url && l.consultedOn === claimed).map((l) => l.url));
  if (!review.sources.every((url) => consulted.has(url))) return undefined;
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
