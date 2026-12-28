import { claimSignedOff } from "./claims";

/**
 * /trust/freshness is shown whole or not at all (review of 56b8772f): its intro, summary, AI disclosure and table
 * each need Ben's sign-off, and a part-signed page left only a heading and a date. Until every line below is signed
 * the page is not served, and nothing links to it.
 */
export const FRESHNESS_PAGE_CLAIMS = [
  "CLM-8176", // intro and search description
  "CLM-433-008", // "As at [date]"
  "CLM-8177", "CLM-433-005", // no confirmed checks
  "CLM-8178", // guides without a confirmed check date
  "CLM-433-016", "CLM-433-007", // what a check date means (lib/trust/check-rule.ts) and who did the checking
  "CLM-433-019", // the guide list's overdue cell, in place of an overdue date (lib/trust/check-rule.ts)
  "CLM-8181", "CLM-366-627", "CLM-8180", // table caption and empty cells
] as const;

export function freshnessPageReady(): boolean {
  return FRESHNESS_PAGE_CLAIMS.every((id) => claimSignedOff(id));
}

import { FRESHNESS_OPEN, GUIDE_CHECK_DATES_OPEN } from "../launch";
export { FRESHNESS_PATH } from "../launch";

/**
 * Whether a visitor can actually open the guide check list: every line signed and middleware serving it. Anything
 * that promises the list, or links to it, shows only then (Astra R21, J01-4).
 */
export function freshnessListAvailable(): boolean {
  // The list is of guide check dates, so it is closed while those are off (Astra roll-20 Q02).
  return FRESHNESS_OPEN && GUIDE_CHECK_DATES_OPEN && freshnessPageReady();
}
