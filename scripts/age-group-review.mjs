/**
 * Course and Academy claims (claims-check.mjs) need a review for each age group that sees the line, then Ben's own
 * approval on the same day or later (Ben, 21 Dec 2026). Either one alone leaves the line held (lib/held-claims.ts).
 *
 * "audienceReviews" lists the reviews: { "area": "course", "audience": ["12-14"], "review", "reviewer", "author", "on" }.
 * Each review file is in docs/reviews/ and names the same people and day as the record. Lines and ages can be split over
 * several reviews, but every string the claim publishes needs a verdict, word for word. Changed wording needs a new one.
 * The check knows which ages see an Academy page. It can't tell which course route shows a line, so there the reviewer
 * must name every age group that sees it.
 *     Reviewer: Claude reviewer B
 *     Author: Claude writer A
 *     Date: 2026-12-22
 *     - CLM-1234 approved for course 12-14, 15-18: Open Settings, then choose Family.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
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

/** Without invisible characters and odd spaces, which would make two identical lines look different. */
const clean = (text) => String(text).normalize("NFKC").replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, "").replace(/\s+/g, " ").trim();

const PERSON = /^[A-Za-z0-9][A-Za-z0-9 .,()'-]{2,}$/; // Plain letters, so a look-alike can't pass as a second person.
const name = (value) => String(value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const realDay = (day) => /^\d{4}-\d{2}-\d{2}$/.test(day ?? "") && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day);

/** Reads one review: problems with the record or its file, and its verdict on each string of this claim. */
function readReview(record, area, claim, root, today) {
  const problems = [];
  const passed = new Map(); // string -> ages
  const rejected = new Set();
  const audience = Array.isArray(record.audience) ? record.audience : [];
  if (!audience.length || audience.some((group) => !AUDIENCES[area].includes(group))) {
    problems.push(`audience must list one or more of ${AUDIENCES[area].join(", ")}`);
  }
  if (!PERSON.test(record.reviewer ?? "")) problems.push("name the reviewer");
  if (!PERSON.test(record.author ?? "")) problems.push("name the author");
  if (name(record.reviewer) === name(record.author)) problems.push("the reviewer is also the author");
  if (/\bben\b/.test(name(record.reviewer))) problems.push('Ben\'s own approval is approvedBy "Ben", not a review');
  if (!realDay(record.on) || record.on > today || record.on < RULE_DAY) problems.push(`"on" must be a real day from ${RULE_DAY} to today`);
  if (claim.approvedBy === "Ben" && !(claim.approvedOn >= record.on)) problems.push("Ben's approval must come after the review");
  const file = String(record.review ?? "");
  if (!/^docs\/reviews\/[\w-][\w.-]*\.md$/.test(file)) problems.push("the review must be a file in docs/reviews/");
  else if (!existsSync(join(root, file))) problems.push(`the review file ${file} does not exist`);
  else {
    const lines = readFileSync(join(root, file), "utf8").replace(/<!--[\s\S]*?(?:-->|$)/g, "").split("\n").map(clean);
    for (const [label, value] of [["Reviewer", record.reviewer], ["Author", record.author], ["Date", record.on]]) {
      const found = lines.filter((line) => line.startsWith(`${label}: `));
      if (found.length !== 1 || found[0] !== `${label}: ${value}`) problems.push(`${file} must say "${label}: ${value}" once`);
    }
    const mine = `- ${claim.id} `;
    for (const line of lines) {
      if (!line.startsWith(mine)) continue;
      const verdict = line.slice(mine.length);
      if (verdict.startsWith("rejected: ")) rejected.add(verdict.slice("rejected: ".length).split(" Reason: ")[0]);
      const pass = /^approved for (\S+) ([\w, -]+): (.+)$/.exec(verdict);
      if (pass?.[1] === area) passed.set(pass[3], [...passed.get(pass[3]) ?? [], ...pass[2].split(", ").filter((group) => audience.includes(group))]);
    }
  }
  return { problems, passed, rejected };
}

/** The ages that must have a verdict on every string: a track page's own group, or all of them on a shared page. */
function agesNeeded(area, claim) {
  if (area !== "Academy") return [];
  return [...new Set((claim.surfaces ?? []).filter((surface) => /\/academy(?:\/|$)/.test(surface)).flatMap((surface) => {
    const track = /\/academy\/([^/]+)/.exec(surface)?.[1];
    return AUDIENCES.Academy.includes(track) ? [track] : AUDIENCES.Academy;
  }))];
}

/** Why a held area stays held, or an empty list when named audience reviews clear it. */
export function audienceReviewProblems(area, claim, { root, today }) {
  const records = Array.isArray(claim.audienceReviews) ? claim.audienceReviews.filter((record) => record?.area === area) : [];
  if (!Object.hasOwn(AUDIENCES, area) || !records.length) return ["no audience review"];
  if (claim.courseCopyFile) return [`its wording is in ${claim.courseCopyFile}, which this check can't match to a review`];
  const reviews = records.map((record) => readReview(record, area, claim, root, today));
  const problems = reviews.flatMap((review) => review.problems);
  if (claim.approvedBy !== "Ben") problems.unshift("Ben must give the approval, after the review");
  const needed = agesNeeded(area, claim);
  for (const text of claimText(claim).map(clean)) {
    if (reviews.some(({ rejected }) => rejected.has(text))) problems.push(`a listed review rejects "${text}"`);
    const ages = new Set(reviews.flatMap(({ passed }) => passed.get(text) ?? []));
    const missing = needed.filter((group) => !ages.has(group));
    if (!ages.size) problems.push(`no listed review passes this exact line: "${text}"`);
    else if (missing.length) problems.push(`no listed review passes "${text}" for ages ${missing.join(", ")}`);
  }
  return [...new Set(problems)];
}
