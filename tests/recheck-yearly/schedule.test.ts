/** KW-RECHECK: when the yearly re-check bundle is due. Pure date logic on the dates the household map already keeps. */
import { describe, expect, it } from "vitest";
import { removePerson, replacePhone, startMap, updatePerson, confirmBand, type HouseholdMap } from "../../lib/household/state";
import {
  EMPTY_RECORD, RECHECK_WINDOW_DAYS, anniversary, finishRecheck, readRecheckRecord, recheckState, setStopped, wholeYears,
  type RecheckRecord,
} from "../../lib/recheck/schedule";

const family = (madeOn: string): HouseholdMap => {
  const map = startMap({ adults: ["partner"], children: ["11-12", "5-10"], older: [] }, madeOn);
  return updatePerson(map, "p3", { devices: ["iphone", "switch"] });
};

describe("anniversaries", () => {
  it.each([
    ["2027-01-15", 1, "2028-01-15"],
    ["2027-01-31", 1, "2028-01-31"], // month end stays the month end
    ["2027-12-31", 1, "2028-12-31"], // year end
    ["2028-02-29", 1, "2029-02-28"], // leap day in a year without one
    ["2028-02-29", 4, "2032-02-29"], // and back on a leap year
    ["2027-02-28", 1, "2028-02-28"], // not moved to the 29th in a leap year
    ["2027-03-31", 2, "2029-03-31"],
  ])("%s plus %i year(s) is %s", (day, years, expected) => {
    expect(anniversary(day, years)).toBe(expected);
  });
  it.each([
    ["2027-01-15", "2028-01-14", 0],
    ["2027-01-15", "2028-01-15", 1],
    ["2028-02-29", "2029-02-27", 0],
    ["2028-02-29", "2029-02-28", 1],
    ["2027-06-01", "2030-05-31", 2],
    ["2027-06-01", "2026-06-01", 0], // a day before the plan was made
  ])("from %s to %s is %i whole year(s)", (from, to, years) => {
    expect(wholeYears(from, to)).toBe(years);
  });
});

describe("yearly bundle", () => {
  const map = family("2027-01-15");
  it.each([
    ["2027-01-15", false],
    ["2027-07-01", false],
    ["2028-01-14", false],
    ["2028-01-15", true],
    ["2028-06-30", true],
  ])("on %s due is %s with no bundle done yet", (today, due) => {
    const state = recheckState(map, null, today);
    expect(state.due).toBe(due);
    expect(state.reasons).toEqual(due ? ["year"] : []);
  });
  it("comes once a year after the plan was made, not once a year after the last one", () => {
    const done = finishRecheck(map, null, "2028-02-20");
    expect(recheckState(map, done, "2028-12-31")).toMatchObject({ due: false, nextYearlyOn: "2029-01-15" });
    expect(recheckState(map, done, "2029-01-15")).toMatchObject({ due: true, reasons: ["year"] });
  });
  it("catches up once after years away, with one bundle", () => {
    const done = finishRecheck(map, null, "2028-01-20");
    expect(recheckState(map, done, "2031-03-01")).toMatchObject({ due: true, reasons: ["year"] });
    const again = finishRecheck(map, done, "2031-03-01");
    expect(recheckState(map, again, "2031-03-01").due).toBe(false);
    expect(recheckState(map, again, "2032-01-14").due).toBe(false);
    expect(recheckState(map, again, "2032-01-15").due).toBe(true);
  });
  it("a plan made on 29 February is due on 28 February in other years", () => {
    const leap = family("2028-02-29");
    expect(recheckState(leap, null, "2029-02-27").due).toBe(false);
    expect(recheckState(leap, null, "2029-02-28").due).toBe(true);
    const done = finishRecheck(leap, null, "2031-02-28");
    expect(recheckState(leap, done, "2032-02-28").due).toBe(false);
    expect(recheckState(leap, done, "2032-02-29").due).toBe(true);
  });
  it("is never due before the plan was made (a wrong clock) or for a malformed day", () => {
    expect(recheckState(map, null, "2026-01-15").due).toBe(false);
    expect(recheckState(map, null, "2028-13-01").due).toBe(false);
  });
});

describe("age band and device changes", () => {
  const made = "2027-01-15";
  const map = family(made);
  const done = finishRecheck(map, null, "2028-01-15");
  it("a child moving age band brings the bundle forward", () => {
    const moved = updatePerson(map, "p3", { ageBand: "13-14", bandOn: "2028-04-02" });
    expect(recheckState(moved, done, "2028-04-01").due).toBe(false); // not yet happened
    expect(recheckState(moved, done, "2028-04-02")).toMatchObject({ due: true, reasons: ["band"] });
  });
  it("keeps a band change made on completion day until the 30-day window ends", () => {
    const moved = updatePerson(map, "p3", { ageBand: "13-14", bandOn: "2028-01-15" });
    expect(recheckState(moved, done, "2028-02-13")).toMatchObject({ due: false, reasons: ["band"], waitUntil: "2028-02-14" });
    expect(recheckState(moved, done, "2028-02-14")).toMatchObject({ due: true, reasons: ["band"], waitUntil: null });
  });
  it("a yearly \"still right?\" confirmation with the same band does not", () => {
    const confirmed = confirmBand(map, "p3", "2028-04-02");
    expect(recheckState(confirmed, done, "2028-04-02")).toMatchObject({ due: false, reasons: [] });
  });
  it("before any bundle, a band set after the plan was made counts as a change", () => {
    const moved = updatePerson(map, "p4", { ageBand: "11-12", bandOn: "2027-05-01" });
    expect(recheckState(moved, null, "2027-05-01")).toMatchObject({ due: true, reasons: ["band"] });
  });
  it("a new phone for a child brings the bundle forward", () => {
    const swapped = replacePhone(map, "p3", "android-phone", "2028-03-10");
    expect(recheckState(swapped, done, "2028-03-10")).toMatchObject({ due: true, reasons: ["device"] });
  });
  it("a new kind of device for a child does too, once a bundle has recorded what they had", () => {
    const tablet = updatePerson(map, "p3", { devices: ["iphone", "switch", "ipad"] });
    expect(recheckState(tablet, done, "2028-03-10")).toMatchObject({ due: true, reasons: ["device"] });
    // Removing a device is not a new one.
    const fewer = updatePerson(map, "p3", { devices: ["iphone"] });
    expect(recheckState(fewer, done, "2028-03-10").due).toBe(false);
  });
  it("an adult's new phone or apps do not", () => {
    const adult = updatePerson(replacePhone(map, "p1", "iphone", "2028-03-10"), "p2", { apps: ["whatsapp"] });
    expect(recheckState(adult, done, "2028-03-10").due).toBe(false);
  });
  it("handles a deleted child, and an id reused by a different child", () => {
    const gone = removePerson(map, "p4");
    expect(recheckState(gone, done, "2028-03-10").due).toBe(false);
    expect(recheckState(gone, done, "2029-01-15")).toMatchObject({ due: true, reasons: ["year"] });
    expect(finishRecheck(gone, done, "2029-01-15").seen).toEqual({ p3: { band: "11-12", devices: ["iphone", "switch"], swapped: null } });
  });
  it("survives plan edits: the bundle is worked out from the map each time", () => {
    let edited = updatePerson(map, "p2", { devices: ["iphone"], apps: ["banking"] });
    edited = { ...edited, checkIns: ["2028-04-01"] };
    expect(recheckState(edited, done, "2028-04-02").due).toBe(false);
    expect(recheckState(edited, done, "2029-01-15").due).toBe(true);
  });
});

describe("idempotency: never two bundles in one 30-day window", () => {
  const map = family("2027-01-15");
  const done = finishRecheck(map, null, "2028-01-15");
  it("waits out the window after a bundle, then offers the change", () => {
    const swapped = replacePhone(map, "p3", "android-phone", "2028-01-20");
    expect(RECHECK_WINDOW_DAYS).toBe(30);
    expect(recheckState(swapped, done, "2028-02-13")).toMatchObject({ due: false, reasons: ["device"], waitUntil: "2028-02-14" });
    expect(recheckState(swapped, done, "2028-02-14")).toMatchObject({ due: true, reasons: ["device"], waitUntil: null });
  });
  it("counts whole days across the clock changes (BST starts 26 March and ends 29 October 2028)", () => {
    const spring = finishRecheck(map, null, "2028-03-20");
    const later = replacePhone(map, "p3", "android-phone", "2028-03-25");
    expect(recheckState(later, spring, "2028-04-18").waitUntil).toBe("2028-04-19");
    expect(recheckState(later, spring, "2028-04-19").due).toBe(true);
    const autumn = finishRecheck(map, null, "2028-10-20");
    const late = replacePhone(map, "p3", "android-phone", "2028-10-28");
    expect(recheckState(late, autumn, "2028-11-18").due).toBe(false);
    expect(recheckState(late, autumn, "2028-11-19").due).toBe(true);
  });
  it("finishing twice on one day gives the same record", () => {
    expect(finishRecheck(map, done, "2028-01-15")).toEqual(done);
    expect(recheckState(map, finishRecheck(map, done, "2028-01-15"), "2028-01-15").due).toBe(false);
  });
});

describe("stopping", () => {
  const map = family("2027-01-15");
  it("a stopped card is never due, and keeps its last day; turning it back on resumes", () => {
    const stopped = setStopped(finishRecheck(map, null, "2028-01-15"), true);
    expect(recheckState(map, stopped, "2030-06-01").due).toBe(false);
    expect(finishRecheck(map, stopped, "2030-06-01").stopped).toBe(true);
    expect(recheckState(map, setStopped(stopped, false), "2030-06-01").due).toBe(true);
    expect(setStopped(null, true)).toEqual({ ...EMPTY_RECORD, stopped: true });
  });
});

describe("the stored record", () => {
  const good: RecheckRecord = { v: 1, last: "2028-01-15", stopped: false, seen: { p3: { band: "11-12", devices: ["iphone"] } } };
  it("reads back exactly what was written", () => {
    expect(readRecheckRecord(JSON.parse(JSON.stringify(good)))).toEqual(good);
    expect(readRecheckRecord(EMPTY_RECORD)).toEqual(EMPTY_RECORD);
  });
  it.each([
    ["extra field", { ...good, name: "Sam" }],
    ["free text in seen", { ...good, seen: { p3: { band: "11-12", devices: ["iphone"], note: "x" } } }],
    ["unknown band", { ...good, seen: { p3: { band: "12", devices: [] } } }],
    ["unknown device", { ...good, seen: { p3: { band: "11-12", devices: ["laptop-x"] } } }],
    ["bad person id", { ...good, seen: { child: { band: "11-12", devices: [] } } }],
    ["bad day", { ...good, last: "15/01/2028" }],
    ["wrong version", { ...good, v: 2 }],
    ["missing field", { v: 1, last: null, stopped: false }],
    ["not an object", "2028-01-15"],
  ])("rejects %s", (_, value) => {
    expect(readRecheckRecord(value)).toBeNull();
  });
});

describe("a phone replaced later on completion day", () => {
  it("is kept and offered once the 30-day window passes", () => {
    const map = family("2027-01-15");
    const done = finishRecheck(map, null, "2028-02-20");
    const later = replacePhone(map, "p3", "android-phone", "2028-02-20");
    const today = recheckState(later, done, "2028-02-20");
    expect(today.due).toBe(false);
    expect(today.reasons).toContain("device");
    const after = recheckState(later, done, "2028-03-25");
    expect(after.due).toBe(true);
    expect(after.reasons).toContain("device");
  });
  it("is not counted when it happened before the bundle was finished", () => {
    const swapped = replacePhone(family("2027-01-15"), "p3", "android-phone", "2028-02-20");
    const done = finishRecheck(swapped, null, "2028-02-20");
    expect(recheckState(swapped, done, "2028-03-25").reasons).not.toContain("device");
  });
  it("reads records written before the replacement day was kept", () => {
    const old = { v: 1, last: "2028-02-20", stopped: false, seen: { p3: { band: "11-12", devices: ["iphone", "switch"] } } };
    expect(readRecheckRecord(old)).not.toBeNull();
  });
});
