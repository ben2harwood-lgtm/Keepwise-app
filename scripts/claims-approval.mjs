/**
 * How a register claim may be approved (claims-check.mjs).
 *
 * 1. Ben read it: approvedBy "Ben" and approvedOn. The only way for sensitive wording.
 * 2. Routine wording under the project rule of 21 Dec 2026, which starts only once Ben confirms it: no approvedBy, and
 *      "routineApproval": { "rule": "ben-2026-12-21-sensitive-only", "review": "docs/reviews/<file>.md",
 *                           "reviewer": "...", "author": "...", "on": "YYYY-MM-DD" }
 *    Ben has not read these lines, and the record must never suggest it.
 *
 * Academy and course claims need both (Ben, 21 Dec 2026): a review for that age group, then Ben's own approval. The
 * routine rule never covers them. They stay held (lib/held-claims.ts) until "audienceReviews" names a review for each
 * area: { "area": "course", "audience": ["12-14"], "review", "reviewer", "author", "on" }.
 *
 * A review file is in docs/reviews/. It names the same people and day as the record, and gives a verdict on every
 * string the claim publishes (wording, lines and fixedParts), word for word. Changed wording needs a new review.
 *     Reviewer: Claude reviewer B
 *     Author: Claude writer A
 *     Date: 2026-12-22
 *     - CLM-1234 approved, routine: Open Settings, then choose Family.
 *     - CLM-1234 approved for course 12-14, 15-18: ...        (an audience review)
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const ROUTINE_RULE = "ben-2026-12-21-sensitive-only";
const RULE_DAY = "2026-12-21";
/**
 * Areas an audience review can clear, with the ages each is written for: the Academy tracks, and the course's Together,
 * Alongside and Hard cases routes. Device checks need real devices, so nothing here clears them.
 */
export const AUDIENCES = {
  Academy: ["8-10", "11-12", "13-14", "15-16", "17-18", "adults"],
  course: ["8-11", "12-14", "15-18", "adults"],
};
// Ben held these by name.
const HELD_BY_BEN = new Set(["CLM-853", "CLM-854", "CLM-863", "CLM-864", "CLM-869"]);

// A backstop for a wrong "routine" label, on the side of asking Ben: emergency, safeguarding, legal, privacy, price,
// health and Ben. It can't judge meaning, so the reviewer must still check that each line is routine.
const SENSITIVE_WORDS = new RegExp([
  "999|101|111|112|116 ?123|159|0800|emergenc|ambulance|police|urgent|immediate|danger|crisis|childline|samaritans|nspcc|ceop|stop it now|report remove|internet watch|\\biwf\\b|helpline|hang up|suspicious|installed",
  "abus|groom|sextort|blackmail|nude|naked|sexual|intimate|porn|nudify|deepfake|suicid|self[ -]harm|overdose|violen|threat|exploit|radicali|safeguard|bully|bullied|predator|traffick",
  "safe\\b|safer|safety|safely|\\brisk|harm|\\bhurt|stranger|distress|upset|worr(?:y|ie)|password|passcode|report (?:it|them|the)|trusted adult|(?:ask|send|share|ask(?:s|ed|ing) for|a|the|an) (?:photo|picture|image|video)s?\\b|someone (?:asks|they don)|blocked?\\b",
  "\\blaws?\\b|legal|illegal|crime|criminal|offence|\\brights?\\b|consumer|contract|liab|terms|copyright|\\bico\\b|ofcom|online safety act|regulat|parliament|government|licen[cs]|minimum age|age (?:limit|rating|check)|under[ -]?1[3-8]|1[3-8] or over",
  "privacy|private|personal (?:data|information)|\\bdata\\b|gdpr|encrypt|track|cookies?\\b|we (?:keep|store|collect|share|delete|see)|location",
  "£|pence|price|pricing|\\bcosts?\\b|\\bfree\\b|refund|renew|subscri|membership|\\bpay|paid|payment|charge|cancel|discount|\\bbank|\\bscam|fraud|money|\\bspend|purchase",
  "health|medic|doctor|\\bgp\\b|\\bnhs\\b|therap|anxi|depress|addict|eating disorder|\\bdiet|sleep|overweight|obes|\\bweight|physical activity|\\bbrain|\\bmoods?\\b|symptom|self-esteem|body|happier|unhappy|lonel|gambl|loot box|sight|\\beyes?\\b|attention|hyperactiv|emotional|diagnos|disorder|autis|adhd|wellbeing|well-being",
  "\\bben\\b|founder|educator|teacher|published|\\bauthor|years? of experience",
].join("|"), "i");
// /research is mostly findings about children, so all of it goes to Ben.
const SENSITIVE_PLACES = /emergency|first-hour|offline|privacy|terms|account|checkout|pricing|gift|sign-in|refund|crisis|self-harm|grooming|sextortion|nudify|deepfake|bullying|companion|scam|parcel|hi-mum|gambling|whats-chang|research|\/trust|about/i;

/** Every string a claim lets a page show. */
const published = (claim) => [claim.wording, ...(claim.lines ?? []), ...(claim.fixedParts ?? [])].map((text) => clean(text ?? ""));
/** Without the invisible characters and odd spaces that could hide a word from the list above. */
const clean = (text) => String(text).normalize("NFKC").replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, "").replace(/\s+/g, " ").trim();

/** Why Ben must read this claim, or null. */
export function sensitiveReason(claim) {
  if (claim.sensitivity !== "routine") return claim.sensitivity === "sensitive" ? "it is marked sensitive" : 'it is not marked "sensitivity": "routine"';
  if (HELD_BY_BEN.has(claim.id)) return "Ben held it by name";
  if (claim.kind === "privacy" || claim.kind === "outcome" || claim.kind === "testing") return `its kind is ${claim.kind}`;
  for (const text of published(claim)) {
    const word = SENSITIVE_WORDS.exec(text);
    if (word) return `it mentions "${word[0]}"`;
  }
  if (!claim.surfaces?.length) return "it doesn't say where it appears";
  const place = [claim.surfaces, claim.sources, claim.scope].flat().find((where) => SENSITIVE_PLACES.test(where ?? ""));
  return place ? `it appears in ${place}` : null;
}

const PERSON = /^[A-Za-z0-9][A-Za-z0-9 .,()'-]{2,}$/; // Plain letters, so a look-alike can't pass as a second person.
const name = (value) => String(value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const realDay = (day) => /^\d{4}-\d{2}-\d{2}$/.test(day ?? "") && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day);

/** Problems with a named review: the file, who reviewed it, who wrote it, when, and its verdict on each string. */
function reviewProblems(record, verdict, claim, root, today) {
  const problems = [];
  if (!PERSON.test(record.reviewer ?? "")) problems.push("name the reviewer");
  if (!PERSON.test(record.author ?? "")) problems.push("name the author");
  if (name(record.reviewer) === name(record.author)) problems.push("the reviewer is also the author");
  if (/\bben\b/.test(name(record.reviewer))) problems.push('Ben\'s own approval is approvedBy "Ben", not a review');
  if (!realDay(record.on) || record.on > today || record.on < RULE_DAY) problems.push(`"on" must be a real day from ${RULE_DAY} to today`);
  const file = String(record.review ?? "");
  if (!/^docs\/reviews\/[\w-][\w.-]*\.md$/.test(file)) return [...problems, "the review must be a file in docs/reviews/"];
  if (!existsSync(join(root, file))) return [...problems, `the review file ${file} does not exist`];
  const lines = readFileSync(join(root, file), "utf8").replace(/<!--[\s\S]*?(?:-->|$)/g, "").split("\n").map(clean);
  for (const [label, value] of [["Reviewer", record.reviewer], ["Author", record.author], ["Date", record.on]]) {
    const found = lines.filter((line) => line.startsWith(`${label}: `));
    if (found.length !== 1 || found[0] !== `${label}: ${value}`) problems.push(`${file} must say "${label}: ${value}" once`);
  }
  for (const text of published(claim)) {
    const line = `- ${claim.id} ${verdict}: ${text}`;
    if (lines.some((other) => other.startsWith(`- ${claim.id} rejected`) && other.includes(text))) problems.push(`${file} also rejects ${claim.id}`);
    if (!lines.includes(line)) problems.push(`${file} needs this exact line: "${line}"`);
  }
  return problems;
}

/** Problems with how an approved claim was approved. */
export function approvalProblems(claim, { root, today }) {
  const routine = claim.routineApproval;
  if (routine === undefined) {
    return claim.approvedBy === "Ben" && realDay(claim.approvedOn) && claim.approvedOn <= today ? []
      : ['an approved claim needs approvedBy "Ben" and approvedOn YYYY-MM-DD, or a routineApproval'];
  }
  const problems = [];
  if (claim.approvedBy || claim.approvedOn) problems.push("a routine approval must not say Ben approved it");
  if (/\bben\b[^.]{0,40}\b(?:approv|read|sign|saw|said|chose)|(?:approv|read|sign)\w*[^.]{0,20}\bby ben\b/i.test(claim.evidence ?? "")) {
    problems.push("the evidence must not suggest Ben saw it");
  }
  if (routine?.rule !== ROUTINE_RULE) problems.push(`routineApproval.rule must be "${ROUTINE_RULE}"`);
  const reason = sensitiveReason(claim);
  if (reason) problems.push(`Ben must read this one: ${reason}`);
  return [...problems, ...reviewProblems(routine ?? {}, "approved, routine", claim, root, today)].map((problem) => `routine approval: ${problem}`);
}

/** Why a held area stays held, or an empty list when a named audience review clears it. */
export function audienceReviewProblems(area, claim, { root, today }) {
  const records = Array.isArray(claim.audienceReviews) ? claim.audienceReviews.filter((record) => record?.area === area) : [];
  if (!Object.hasOwn(AUDIENCES, area) || records.length !== 1) return ["no audience review"];
  const audience = Array.isArray(records[0].audience) ? records[0].audience : [];
  const problems = [];
  if (claim.approvedBy !== "Ben") problems.push("Ben must give the approval, after the review");
  else if (!(claim.approvedOn >= records[0].on)) problems.push("Ben's approval must come after the review");
  problems.push(...reviewProblems(records[0], `approved for ${area} ${audience.join(", ")}`, claim, root, today));
  if (!audience.length || audience.some((group) => !AUDIENCES[area].includes(group))) {
    problems.push(`audience must list one or more of ${AUDIENCES[area].join(", ")}`);
  }
  if (area === "Academy") {
    // A track page needs its own age group. Any other Academy page is shared, so it needs them all.
    for (const surface of claim.surfaces ?? []) {
      if (!/\/academy(?:\/|$)/.test(surface)) continue;
      const track = /\/academy\/([^/]+)/.exec(surface)?.[1];
      const missing = (AUDIENCES.Academy.includes(track) ? [track] : AUDIENCES.Academy).filter((group) => !audience.includes(group));
      if (missing.length) problems.push(`the review doesn't cover ages ${missing.join(", ")}`);
    }
  }
  return problems;
}
