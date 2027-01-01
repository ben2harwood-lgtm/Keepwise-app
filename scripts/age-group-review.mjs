/**
 * Course and Academy claims (claims-check.mjs) need a review for each age group that sees the line, then Ben's own
 * approval on the same day or later (Ben, 21 Dec 2026). Astra's check can take the place of Ben's for lines Ben doesn't
 * read (Ben, 22 Dec 2026, astra-approval.mjs). Either one alone leaves the line held (lib/held-claims.ts).
 *
 * "audienceReviews" lists the reviews: { "area": "course", "audience": ["12-14"], "review", "reviewer", "author", "on" }.
 * Each review file is in docs/reviews/ and names the same people and day as the record. Lines and ages can be split over
 * several reviews, but every string the claim publishes needs a verdict, word for word. Changed wording needs a new one.
 * The check knows which ages see an Academy page. It can't tell which course route shows a line, so there every line needs a
 * pass for every age that any of the claim's reviews lists. Give lines that only some ages see a claim of their own.
 *
 * A rejection in any file in docs/reviews/ blocks those words. If a later review passes the same words, because something
 * around them changed, its record lists the earlier file: "replaces": ["docs/reviews/<earlier file>.md"]. Together the
 * later reviews must cover every age the claim lists, and none may be older. Write a rejection as: - CLM-1234 rejected: <the words> Reason: <why>
 *     Reviewer: Claude reviewer B
 *     Author: Claude writer A
 *     Date: 2026-12-22
 *     - CLM-1234 approved for course 12-14, 15-18: Open Settings, then choose Family.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { canApprove } from "../lib/trust/approver.mjs";
import { claimText } from "./approved-wording.mjs";

const RULE_DAY = "2026-12-21";
/**
 * Areas an audience review can clear, with the ages each is written for: the Academy tracks, and the course's Together,
 * Alongside and Hard cases routes. Device checks need real devices, so nothing here clears them.
 */
export const AUDIENCES = {
  Academy: ["8-10", "11-12", "13-14", "15-16", "17-18", "adults"],
  course: ["8-11", "12-14", "15-18", "adults"],
};

// Shown to these ages (lib/academy/advanced.ts): a parent with a teenager, then two tracks for adults.
const ADVANCED_TRACKS = { teens: ["13-14", "15-16", "17-18", "adults"], "ai-at-work": ["adults"], grandparent: ["adults"] };
const REVIEW_FILE = /^docs\/reviews\/[\w-][\w.-]*\.md$/;

/** Without invisible characters and odd spaces, which would make two identical lines look different. */
const clean = (text) => String(text).normalize("NFKC").replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, "").replace(/\s+/g, " ").trim();

/** Letters and digits only, so quote marks or dashes can't hide a rejection. */
const letters = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
const PERSON = /^[A-Za-z0-9][A-Za-z0-9 .,()'-]{2,}$/; // Plain letters, so a look-alike can't pass as a second person.
const name = (value) => String(value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const realDay = (day) => /^\d{4}-\d{2}-\d{2}$/.test(day ?? "") && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day);

/** Every line of a review file that names this claim, with invisible characters gone. */
function linesOf(path, files) {
  if (!files.has(path)) files.set(path, readFileSync(path, "utf8").split("\n").map(clean));
  return files.get(path);
}

/** The day a review file gives. No day counts as later than every review. */
const dateOf = (path, files) => {
  const day = linesOf(path, files).find((line) => line.startsWith("Date: "))?.slice(6);
  return realDay(day) ? day : "9999";
};

/** This claim's verdicts in one review file. A line that names the claim in any other shape is a problem, not ignored. */
function verdictsIn(path, claim, files) {
  const found = { passed: [], rejected: [], unclear: [] };
  for (const line of linesOf(path, files)) {
    // Any dash or space in the id counts, so a mistyped id is unclear and not ignored.
    if (!new RegExp(`${claim.id.split("-").join("\\W*")}(?![\\w-])`, "i").test(line)) continue;
    const verdict = line.startsWith(`- ${claim.id} `) ? line.slice(claim.id.length + 3) : "";
    const pass = /^approved for (Academy|course) ([\w, -]+): (.+)$/.exec(verdict);
    if (pass) found.passed.push({ area: pass[1], ages: pass[2].split(", "), text: pass[3] });
    else if (/^rejected: .+ Reason: ./.test(verdict)) found.rejected.push(verdict.slice("rejected: ".length));
    else found.unclear.push(line);
  }
  return found;
}

/** Problems with the record itself, and with the head of its file. */
function recordProblems(record, area, claim, { root, today, files }) {
  const problems = [];
  const audience = Array.isArray(record.audience) ? record.audience : [];
  if (!audience.length || audience.some((group) => !AUDIENCES[area].includes(group))) {
    problems.push(`audience must list one or more of ${AUDIENCES[area].join(", ")}`);
  }
  if (!PERSON.test(record.reviewer ?? "")) problems.push("name the reviewer");
  if (!PERSON.test(record.author ?? "")) problems.push("name the author");
  if (name(record.reviewer) === name(record.author)) problems.push("the reviewer is also the author");
  if (/\bben\b/.test(name(record.reviewer))) problems.push('Ben\'s own approval is approvedBy "Ben", not a review');
  if (!realDay(record.on) || record.on > today || record.on < RULE_DAY) problems.push(`"on" must be a real day from ${RULE_DAY} to today`);
  if (canApprove(claim.approvedBy) && !(claim.approvedOn >= record.on)) problems.push(`${claim.approvedBy}'s approval must come after the review`);
  const file = String(record.review ?? "");
  if (!REVIEW_FILE.test(file)) return [...problems, "the review must be a file in docs/reviews/"];
  if (!existsSync(join(root, file))) return [...problems, `the review file ${file} does not exist`];
  const lines = linesOf(join(root, file), files);
  for (const [label, value] of [["Reviewer", record.reviewer], ["Author", record.author], ["Date", record.on]]) {
    const found = lines.filter((line) => line.startsWith(`${label}: `));
    if (found.length !== 1 || found[0] !== `${label}: ${value}`) problems.push(`${file} must say "${label}: ${value}" once`);
  }
  if (lines.some((line) => line.includes("<!--") || /^(?:```|~~~)/.test(line))) problems.push(`${file} must not hold comments or code blocks`);
  return problems;
}

/** The ages that must have a verdict on every string: a track page's own group, or all of them on any shared page. */
function agesNeeded(area, claim, records) {
  if (area !== "Academy") return [...new Set(records.flatMap((record) => record.audience))];
  const surfaces = claim.surfaces?.length ? claim.surfaces : [""];
  return [...new Set(surfaces.flatMap((surface) => {
    const [, section, track] = /^\/library\/(academy|advanced)\/([^/]+)/.exec(surface) ?? [];
    if (section === "academy" && AUDIENCES.Academy.includes(track)) return [track];
    return (section === "advanced" && Object.hasOwn(ADVANCED_TRACKS, track)) ? ADVANCED_TRACKS[track] : AUDIENCES.Academy;
  }))];
}

/** Why a held area stays held, or an empty list when named audience reviews clear it. `files` caches the review files. */
export function audienceReviewProblems(area, claim, { root, today, files = new Map() }) {
  const all = Array.isArray(claim.audienceReviews) ? claim.audienceReviews : [];
  const records = all.filter((record) => record?.area === area);
  if (!Object.hasOwn(AUDIENCES, area) || !records.length) return ["no audience review"];
  if (claim.courseCopyFile) return [`its wording is in ${claim.courseCopyFile}, which this check can't match to a review`];
  const problems = [];
  if (all.some((record) => !Object.hasOwn(AUDIENCES, record?.area))) problems.push('the area must be "course" or "Academy"');
  if (!canApprove(claim.approvedBy)) problems.push("Ben or Astra must give the approval, or Claude Sonnet 5.6 for an ordinary line, after the review");
  for (const record of records) problems.push(...recordProblems(record, area, claim, { root, today, files }));
  if (problems.length) return [...new Set(problems)];

  // Every review file counts, listed or not, so a rejection can't be left out.
  const names = readdirSync(join(root, "docs/reviews"));
  const odd = names.filter((file) => !REVIEW_FILE.test(`docs/reviews/${file}`));
  if (odd.length) return [`docs/reviews/ must hold only review files named like course-session-01.md, not ${odd.join(", ")}`];
  const verdicts = new Map(names.map((file) => [`docs/reviews/${file}`, verdictsIn(join(root, "docs/reviews", file), claim, files)]));
  for (const [file, { unclear }] of verdicts) for (const line of unclear) problems.push(`${file} has an unclear verdict: "${line}"`);
  const needed = agesNeeded(area, claim, records);
  for (const text of claimText(claim).map(clean)) {
    const passing = records.map((record) => ({ record, ages: verdicts.get(record.review).passed
      .filter((pass) => pass.area === area && pass.text === text).flatMap((pass) => pass.ages).filter((group) => record.audience.includes(group)) }))
      .filter(({ ages }) => ages.length);
    for (const [file, { rejected }] of verdicts) {
      if (!rejected.some((other) => other.split(" Reason: ").some((_part, i, parts) => letters(parts.slice(0, i).join(" Reason: ")) === letters(text)))) continue;
      // The words can be right once something around them has changed. Later reviews for every age must say so.
      const replacing = new Set(passing.filter(({ record }) => record.review !== file && Array.isArray(record.replaces) &&
        record.replaces.includes(file) && record.on >= dateOf(join(root, file), files)).flatMap(({ ages }) => ages));
      const everyAge = [...needed, ...records.flatMap((record) => record.audience), ...verdicts.get(file).passed.flatMap((pass) => pass.area === area ? pass.ages : [])];
      if (!everyAge.every((group) => replacing.has(group))) problems.push(`${file} rejects "${text}"`);
    }
    const ages = new Set(passing.flatMap((pass) => pass.ages));
    const missing = needed.filter((group) => !ages.has(group));
    if (!ages.size) problems.push(`no listed review passes this exact line: "${text}"`);
    else if (missing.length) problems.push(`no listed review passes "${text}" for ages ${missing.join(", ")}`);
  }
  return [...new Set(problems)];
}
