/**
 * Who can approve wording: Ben, or for the lines Ben has handed over, Astra, and Claude Sonnet 5.6 for the ordinary ones. scripts/claims-check.mjs decides which lines
 * those are and what proof each approval needs, so a page only has to know that one of them approved it.
 * @param {unknown} by a claim's approvedBy
 */
export const canApprove = (by) => by === "Ben" || by === "Astra" || by === "Claude Sonnet 5.6";

/** Whether a claim's end date, if it has one, is still to come. A date that can't be read counts as passed. */
export function inDate(claim, today = new Date().toISOString().slice(0, 10)) {
  if (!("endsOn" in claim)) return true;
  const day = String(claim.endsOn);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day) && day >= today;
}
