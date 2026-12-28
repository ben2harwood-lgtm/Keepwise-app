import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { GUIDE_CHECK_DATES_OPEN } from "../../lib/launch";
import { GUIDE_CHECK_DATES_APPROVAL, guideCheckDatesApproved } from "../../lib/trust/guide-check-dates-approval.mjs";

/**
 * Confirmed guide check dates stay locked off until a named Astra pass and Ben's agreement are recorded (Astra
 * roll-25 Q01). J01-1, J01-2 and J01-4 are still open, so today there is no approval and the switch is off.
 */

const launch = readFileSync("lib/launch.ts", "utf8");
const valid = { astraRun: "roll-31/Q01", verdict: "PASS", commit: "0123abcd", passedOn: "2027-01-10", benAgreedOn: "2027-01-11" };

it("is locked off: no approval, the switch off, and nothing open", () => {
  expect(GUIDE_CHECK_DATES_APPROVAL).toBeNull();
  expect(launch).toMatch(/^const GUIDE_CHECK_DATES_SWITCH: boolean = false;$/m);
  expect(GUIDE_CHECK_DATES_OPEN).toBe(false);
});

it("fails if the switch is on without a valid named approval", () => {
  const on = /^const GUIDE_CHECK_DATES_SWITCH: boolean = true;$/m.test(launch);
  if (on) expect(guideCheckDatesApproved(GUIDE_CHECK_DATES_APPROVAL)).toBe(true);
  // The switch only counts with the approval, and the build stops otherwise.
  expect(launch).toContain("export const GUIDE_CHECK_DATES_OPEN: boolean = GUIDE_CHECK_DATES_SWITCH && guideCheckDatesApproved(GUIDE_CHECK_DATES_APPROVAL);");
  expect(launch).toMatch(/if \(GUIDE_CHECK_DATES_SWITCH && !guideCheckDatesApproved\(GUIDE_CHECK_DATES_APPROVAL\)\) \{\n\s+throw new Error/);
  // Nothing else may set or export the switch another way.
  expect(launch.match(/GUIDE_CHECK_DATES_SWITCH: boolean =/g)).toHaveLength(1);
  expect(launch.match(/export const GUIDE_CHECK_DATES_OPEN/g)).toHaveLength(1);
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
