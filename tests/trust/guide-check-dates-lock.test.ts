import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { GUIDE_CHECK_DATES_OPEN } from "../../lib/launch";
import { GUIDE_CHECK_DATES_APPROVAL, guideCheckDatesApproved } from "../../lib/trust/guide-check-dates-approval.mjs";

/**
 * Confirmed guide check dates are coded on for the full launch, but stay locked until a named Astra pass on this full
 * version and Ben's agreement are recorded (Astra roll-25 Q01, FULL-LAUNCH.md). With the switch on and no record, the
 * build carries on and no date shows: that is the normal state, not an error.
 */

const launch = readFileSync("lib/launch.ts", "utf8");
const valid = { astraRun: "roll-31/Q01", verdict: "PASS", commit: "0123abcd", passedOn: "2027-01-10", benAgreedOn: "2027-01-11" };

it("is coded on, and open exactly when a valid named approval is recorded", () => {
  expect(launch).toMatch(/^const GUIDE_CHECK_DATES_SWITCH: boolean = true;$/m);
  if (GUIDE_CHECK_DATES_APPROVAL === null) {
    // Locked: the switch on, no approval, so nothing open.
    expect(GUIDE_CHECK_DATES_OPEN).toBe(false);
  } else {
    // Open: only with a complete record, naming the Astra run and a PASS, with Ben's agreement on or after it.
    expect(guideCheckDatesApproved(GUIDE_CHECK_DATES_APPROVAL)).toBe(true);
    expect(GUIDE_CHECK_DATES_APPROVAL).toEqual(expect.objectContaining({ verdict: "PASS", astraRun: expect.stringMatching(/^roll-\d+\/Q\d+$/) }));
    expect(GUIDE_CHECK_DATES_OPEN).toBe(true);
  }
});

it("opens only with the switch on and a valid named approval, and never stops the build", () => {
  // The only way the dates open: switch and approval together.
  expect(launch).toContain("export const GUIDE_CHECK_DATES_OPEN: boolean = GUIDE_CHECK_DATES_SWITCH && guideCheckDatesApproved(GUIDE_CHECK_DATES_APPROVAL);");
  expect(launch.match(/GUIDE_CHECK_DATES_SWITCH: boolean =/g)).toHaveLength(1);
  expect(launch.match(/export const GUIDE_CHECK_DATES_OPEN/g)).toHaveLength(1);
  // Locked is the normal state, so loading the launch list doesn't throw (this file imported it above).
  expect(launch).not.toMatch(/throw new Error\("GUIDE_CHECK_DATES/);
  // If anyone fills the record in, it must be a valid one: a half-filled record keeps dates locked but fails here.
  if (GUIDE_CHECK_DATES_APPROVAL !== null) expect(guideCheckDatesApproved(GUIDE_CHECK_DATES_APPROVAL)).toBe(true);
});

it("accepts only a complete named approval", () => {
  expect(guideCheckDatesApproved(valid)).toBe(true);
  const bad: unknown[] = [
    null, undefined, {}, "PASS", true,
    { ...valid, verdict: "PASS with notes" }, { ...valid, verdict: "FIX FIRST" }, { ...valid, astraRun: "" },
    { ...valid, astraRun: "Astra said fine" }, { ...valid, commit: "later" }, { ...valid, commit: "abc" },
    { ...valid, passedOn: "soon" }, { ...valid, benAgreedOn: "" }, { ...valid, benAgreedOn: "2027-01-09" },
    { ...valid, passedOn: "2027-13-01" }, { ...valid, note: "pending" },
  ];
  for (const record of bad) expect(guideCheckDatesApproved(record), JSON.stringify(record)).toBe(false);
});
