/**
 * Who can approve wording: Ben, or Astra for the lines Ben has handed over. scripts/claims-check.mjs decides which lines
 * those are and what proof each approval needs, so a page only has to know that one of them approved it.
 * @param {unknown} by a claim's approvedBy
 */
export const canApprove = (by) => by === "Ben" || by === "Astra";
