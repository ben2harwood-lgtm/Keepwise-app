/**
 * Wording that Astra, the outside reviewer, has checked can go live without Ben reading it (Ben, 22 Dec 2026: "get Astra
 * to check everything"). Such a claim says approvedBy "Astra", so nothing ever suggests that Ben read it:
 *     "status": "approved", "approvedBy": "Astra", "approvedOn": "2026-12-23", "astraReview": "docs/astra/<file>.md"
 *
 * Ben still reads the lines in BEN_READS, after Astra. Course and Academy lines also need their age-group review
 * (age-group-review.mjs). Only Astra's own answer counts here. A Claude review never does.
 *
 * The file in docs/astra/ gives Astra's verdict on every string the claim publishes, word for word. Changed wording
 * needs a new check. "Sent" and "Answer" name the saved batch and Astra's saved answer, each with the start of its
 * SHA-256, so anyone can compare them. This check can't, because those files are not in the repository.
 *     Checker: Astra
 *     Date: 2026-12-23
 *     Sent: a-main-pages.md da98952f8c25
 *     Answer: file-1-answer.md 0123456789ab
 *     Replaces: docs/astra/<earlier file>.md      (only when this is a recheck of lines that failed there)
 *     - passed: Open Settings, then choose Family.
 *     - failed: Open Settings, then choose Screen Time. Reason: the menu has moved.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { realDay } from "./age-group-review.mjs";
import { claimText } from "./approved-wording.mjs";

const DIR = "docs/astra";
const FILE = /^docs\/astra\/[\w-][\w.-]*\.md$/;
const RULE_DAY = "2026-12-22";

/** To change what Ben reads, change this list. It errs towards Ben. It can't judge meaning, so people must too. */
export const BEN_READS = [
  { why: "emergency wording", words: /\b(?:999|112|101|111|159|116 ?123|0800|0808|emergenc\w*|ambulance|police|childline|samaritans|shout|nspcc|ceop|stop it now|report remove|report fraud|helplines?|crisis|in danger|immediate danger)\b/i },
  { why: "child-safety wording", words: /\b(?:abus\w*|groom\w*|sextort\w*|blackmail\w*|nudes?|naked|sexual\w*|sext\w*|intimate|porn\w*|nudif\w*|suicid\w*|self[ -]?harm\w*|overdos\w*|kill\w*|violen\w*|threat\w*|exploit\w*|radicali\w*|safeguard\w*|bull(?:y|ies|ied|ying)|predator\w*|traffick\w*|weapons?|eating disorder\w*|strangers?|unsafe|harass\w*|coerc\w*)\b/i },
  { why: "wording about Ben", words: /\b(?:ben|founder)\b/i },
  { why: "a final legal, emergency or privacy page", places: /^\/(?:privacy|terms|emergency|first-hour|offline)(?:\/|$)|^app\/(?:privacy|terms|emergency|first-hour|offline)\/|^(?:lib\/signpost\.ts|mobile\/www\/emergency\.html)$/ },
  // Ben held these five by name.
  { why: "a line Ben held by name", ids: new Set(["CLM-853", "CLM-854", "CLM-863", "CLM-864", "CLM-869"]) },
];

/** Without invisible characters and odd spaces, which would hide a word or make identical lines look different. */
const clean = (text) => String(text ?? "").normalize("NFKC").replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, "").replace(/\s+/g, " ").trim();
const letters = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** Why Ben must read this claim, or null. */
export function benReads(claim) {
  if (!claim.surfaces?.length) return "it doesn't say where it appears";
  const text = claimText(claim).map(clean).join("\n");
  const rule = BEN_READS.find(({ words, places, ids }) => words?.test(text) || ids?.has(claim.id)
    || (places && [...claim.surfaces, ...(claim.sources ?? [])].some((place) => places.test(place))));
  return rule ? `it is ${rule.why}` : null;
}

function read(path) {
  const lines = readFileSync(path, "utf8").split("\n").map(clean);
  const head = (label) => lines.filter((line) => line.startsWith(`${label}: `)).map((line) => line.slice(label.length + 2));
  return { lines, head, passed: new Set(head("- passed")), failed: head("- failed") };
}

/** Problems with a claim that says Astra approved it. */
export function astraProblems(claim, { root, today }) {
  const problems = [];
  if (!realDay(claim.approvedOn) || claim.approvedOn > today || claim.approvedOn < RULE_DAY) problems.push(`approvedOn must be a real day from ${RULE_DAY} to today`);
  const reason = benReads(claim);
  if (reason) problems.push(`Ben must read this one: ${reason}`);
  if (claim.courseCopyFile) problems.push(`its wording is in ${claim.courseCopyFile}, which this check can't match to Astra's answer`);
  const file = String(claim.astraReview ?? "");
  if (!FILE.test(file)) return [...problems, `astraReview must name a file in ${DIR}/`];
  if (!existsSync(join(root, file))) return [...problems, `${file} does not exist`];
  const review = read(join(root, file));
  const only = (label, ok) => review.head(label).length === 1 && ok(review.head(label)[0]);
  if (!only("Checker", (value) => value === "Astra")) problems.push(`${file} must say "Checker: Astra" once`);
  if (!only("Date", (value) => value === claim.approvedOn)) problems.push(`${file} must say "Date: ${claim.approvedOn}" once`);
  for (const label of ["Sent", "Answer"]) {
    if (!only(label, (value) => /^\S+ [0-9a-f]{12}$/.test(value))) problems.push(`${file} must name the ${label === "Sent" ? "text sent" : "saved answer"} once, as "${label}: <file> <first 12 characters of its SHA-256>"`);
  }
  if (review.lines.some((line) => line.includes("<!--") || /^(?:```|~~~)/.test(line))) problems.push(`${file} must not hold comments or code blocks`);
  // Every answer counts, named or not, so a failure can't be left out.
  const others = readdirSync(join(root, DIR)).map((name) => `${DIR}/${name}`);
  for (const text of claimText(claim).map(clean)) {
    if (!review.passed.has(text)) problems.push(`${file} needs this exact line: "- passed: ${text}"`);
    for (const other of others) {
      const { failed } = other === file ? review : read(join(root, other));
      const fails = failed.some((line) => line.split(" Reason: ").some((_part, i, parts) => letters(parts.slice(0, i + 1).join(" Reason: ")) === letters(text)));
      if (fails && (other === file || !review.head("Replaces").includes(other))) problems.push(`${other} fails "${text}"`);
    }
  }
  return problems;
}
