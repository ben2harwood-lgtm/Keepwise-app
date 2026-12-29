/**
 * The named approval that unlocks confirmed guide check dates (Astra roll-25 Q01). GUIDE_CHECK_DATES_OPEN in
 * lib/launch.ts is true only while this record is valid; while it is null, dates stay hidden everywhere (fails closed).
 *
 * Fill it in only in its own commit, after an Astra run passes the date-earning checker (lib/trust/source-review.ts)
 * on this full version with no open findings and Ben agrees. See docs/content/source-reviews/README.md.
 *
 * The record names the exact checker it approves (Astra roll-65 Q01, J01-3): `commit` is the full hash of the commit
 * Astra passed, and `checker` the fingerprint of the checker files (CHECKER_FILES) at that commit. The build gives no
 * guide a date unless the checker files it runs still have that fingerprint (scripts/generate-mdx.mjs), and the release
 * test (tests/trust/guide-check-dates-lock.test.ts, part of npm run release:ready) fails unless the commit is in this
 * version's history and the checker files are unchanged since it. A copied example therefore unlocks nothing.
 *
 * The run must be real too (Astra roll-101 Q01, J01-3): its answer is saved word for word in
 * docs/content/source-reviews/approvals/<run>.md, with verdict PASS, no findings and the record's commit as the version
 * it checked, and `answer` is that file's sha256 (lib/trust/approval-answer.mjs). The build gives no date and the
 * release test fails while the file is missing or says anything else.
 *
 * Plain JavaScript so lib/launch.ts loads it under Node as well as in the build.
 *
 * @typedef {object} GuideCheckDatesApproval
 * @property {string} astraRun The Astra run that passed the checker, such as "roll-31/Q01".
 * @property {"PASS"} verdict Astra's verdict on that run: only a pass unlocks.
 * @property {string} commit The commit Astra passed, as its full 40 character hash.
 * @property {string} checker sha256 of the checker files (CHECKER_FILES) at that commit (checkerFingerprint), 64 hex characters.
 * @property {string} answer sha256 of the run's saved answer (answerFingerprint in lib/trust/approval-answer.mjs).
 * @property {string} passedOn The day Astra passed it, YYYY-MM-DD, a real calendar day and not after today.
 * @property {string} benAgreedOn The day Ben agreed to switch dates on, YYYY-MM-DD, a real calendar day, not before
 *   passedOn and not after today.
 */

/** @type {GuideCheckDatesApproval | null} */
export const GUIDE_CHECK_DATES_APPROVAL = null;

/**
 * The files that decide which guides get a date and what the date means: the checker and the rule, the calendar-day
 * test the checker uses, the windows the rule counts, and the build step that runs the checker over the guides. A
 * change to any of them after the approved commit locks dates again until a new approval names it.
 */
export const CHECKER_FILES = [
  "lib/trust/source-review.ts",
  "lib/trust/check-rule.ts",
  "contracts/primitives.ts",
  "lib/trust/freshness.ts",
  "scripts/generate-mdx.mjs",
  "lib/trust/approval-answer.mjs",
];

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const KEYS = ["astraRun", "verdict", "commit", "checker", "answer", "passedOn", "benAgreedOn"];

/** Whether `day` is a real calendar day (no 31 February). */
function calendarDay(day) {
  if (!DAY.test(day)) return false;
  const d = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === day;
}

/**
 * Whether a record is a complete, named approval on `today` (YYYY-MM-DD, UTC; the real day unless a test gives one).
 * Anything else, null included, is not: a short or made-up hash, an impossible day, or an approval dated after today.
 * @param {unknown} record
 * @param {string} [today]
 * @returns {boolean}
 */
export function guideCheckDatesApproved(record, today = new Date().toISOString().slice(0, 10)) {
  if (!record || typeof record !== "object" || Array.isArray(record)) return false;
  const r = /** @type {Record<string, unknown>} */ (record);
  const text = (/** @type {string} */ key) => (typeof r[key] === "string" ? /** @type {string} */ (r[key]) : "");
  const keys = Object.keys(r);
  return keys.length === KEYS.length && KEYS.every((key) => keys.includes(key)) &&
    /^roll-\d+\/Q\d+$/.test(text("astraRun")) && r.verdict === "PASS" &&
    /^[0-9a-f]{40}$/.test(text("commit")) && /^[0-9a-f]{64}$/.test(text("checker")) && /^[0-9a-f]{64}$/.test(text("answer")) &&
    calendarDay(text("passedOn")) && calendarDay(text("benAgreedOn")) && calendarDay(today) &&
    text("passedOn") <= text("benAgreedOn") && text("benAgreedOn") <= today;
}
