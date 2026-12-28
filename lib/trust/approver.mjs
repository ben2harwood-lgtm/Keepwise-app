/**
 * Who can approve wording: Ben, or Astra for the lines Ben has handed over. scripts/claims-check.mjs decides which lines
 * those are and what proof each approval needs, so a page only has to know that one of them approved it.
 * @param {unknown} by a claim's approvedBy
 */
export const canApprove = (by) => by === "Ben" || by === "Astra";

/** Whether a claim's end date, if it has one, is still to come. A date that can't be read counts as passed. */
export function inDate(claim, today = new Date().toISOString().slice(0, 10)) {
  if (!("endsOn" in claim)) return true;
  const day = String(claim.endsOn);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day) && day >= today;
}

/**
 * Whether these words only hold a place, such as "PLACEHOLDER, NOT FOR RELEASE: …". No approval can release them: the
 * register check refuses one, the list the site reads leaves it out, and the pages below check again.
 * @param {unknown} words
 */
export const holdsPlace = (words) => typeof words === "string" && (/\bPLACEHOLDER\b/.test(words) || /\bnot\s+for\s+release\b/i.test(words));

/**
 * Whether anything a claim lets a page show only holds a place. The fields are those scripts/approved-wording.mjs ties approval to.
 * @param {{ wording?: unknown, lines?: unknown, fixedParts?: unknown, scenes?: unknown, copy?: unknown }} claim
 */
export const claimHoldsPlace = ({ wording, lines, fixedParts, scenes, copy }) => [wording, lines, fixedParts, scenes, copy].flat().some(holdsPlace);
