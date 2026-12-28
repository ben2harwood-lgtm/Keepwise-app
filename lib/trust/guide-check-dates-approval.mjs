/**
 * The named approval that unlocks confirmed guide check dates (Astra roll-25 Q01). GUIDE_CHECK_DATES_OPEN in
 * lib/launch.ts can only be true while this record is valid; with the switch on and no valid record the build stops.
 *
 * Fill it in only in its own commit, after an Astra run passes the date-earning checker (lib/trust/source-review.ts)
 * with no open findings and Ben agrees. Findings still open when it was locked: J01-1 (literal asterisks), J01-2
 * (uneven sibling indentation) and J01-4 (a review citation must be a source carrying the claimed date). See
 * docs/content/source-reviews/README.md.
 *
 * Plain JavaScript so lib/launch.ts loads it under Node as well as in the build.
 *
 * @typedef {object} GuideCheckDatesApproval
 * @property {string} astraRun The Astra run that passed the checker, such as "roll-31/Q01".
 * @property {"PASS"} verdict Astra's verdict on that run: only a pass unlocks.
 * @property {string} commit The commit Astra passed, as an 8 to 40 character hash.
 * @property {string} passedOn The day Astra passed it, YYYY-MM-DD.
 * @property {string} benAgreedOn The day Ben agreed to switch dates on, YYYY-MM-DD, not before passedOn.
 */

/** @type {GuideCheckDatesApproval | null} */
export const GUIDE_CHECK_DATES_APPROVAL = null;

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/**
 * Whether a record is a complete, named approval. Anything else, null included, is not.
 * @param {unknown} record
 * @returns {boolean}
 */
export function guideCheckDatesApproved(record) {
  if (!record || typeof record !== "object") return false;
  const r = /** @type {Record<string, unknown>} */ (record);
  const text = (/** @type {string} */ key) => (typeof r[key] === "string" ? /** @type {string} */ (r[key]) : "");
  return /^roll-\d+\/Q\d+$/.test(text("astraRun")) && r.verdict === "PASS" && /^[0-9a-f]{8,40}$/.test(text("commit")) &&
    DAY.test(text("passedOn")) && DAY.test(text("benAgreedOn")) && text("benAgreedOn") >= text("passedOn") &&
    Object.keys(r).length === 5;
}
