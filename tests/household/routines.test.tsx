import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi, afterEach } from "vitest";
import * as corrections from "../../lib/trust/corrections";
import { noticeText } from "../../components/sync/notices";
import { Routines } from "../../components/household/Routines";
import { ViewerProvider } from "../../components/household/viewer";
import { downtimeGuide, nightOf, modeOf } from "../../lib/household/routine";
import { DESIGN_CHANGES } from "../../lib/household/design-changes";
import { timesFirst } from "../../lib/household/today";
import {
  MARKS_SLICE, SLICE, joinHousehold, readHouseholdMap, readHouseholdMarks, markDone, setMode, setFamilyTime, splitHousehold, startMap, toggleFree,
  updatePerson, type HouseholdMap,
} from "../../lib/household/state";
import { storeHousehold } from "../../lib/household/store";
import { mergeHousehold } from "../../lib/sync/merge";

const day = "2026-12-11"; // a Friday
const family = () => startMap({ adults: ["partner"], children: ["11-12"], older: ["grandparent"] }, day);
const stored = (map: HouseholdMap) => splitHousehold(map)[0];
function save(map: HouseholdMap) {
  const slices = storeHousehold({}, map);
  return joinHousehold(readHouseholdMap(slices[SLICE])!, readHouseholdMarks(slices[MARKS_SLICE]));
}

describe("routines", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });
  it("picks the kind of night from the weekday and the household mode", () => {
    expect(nightOf("2026-12-10", "term")).toBe("school"); // Thursday
    expect(nightOf("2026-12-11", "term")).toBe("weekend"); // Friday
    expect(nightOf("2026-12-12", "term")).toBe("weekend"); // Saturday
    expect(nightOf("2026-12-13", "term")).toBe("school"); // Sunday
    expect(nightOf("2026-12-12", "exams")).toBe("school");
    expect(nightOf("2026-12-10", "holiday")).toBe("holiday");
  });

  it("stores routine times, mode and phone-free places, and drops them again when emptied", () => {
    let map = updatePerson(family(), "p3", { away: "20:00" });
    map = setFamilyTime(map, "weekend", "21:30");
    map = setFamilyTime(map, "morning", "07:15");
    map = setMode(map, "holiday");
    map = toggleFree(toggleFree(map, "table"), "bedrooms");
    const back = save(map);
    expect(back.people).toEqual(map.people);
    expect(JSON.stringify(storeHousehold({}, map))).not.toMatch(/"routine"|"trusted"/);
    expect(JSON.stringify(back.people)).not.toMatch(/21:30|07:15/);
    expect(back.times).toEqual({ weekend: "21:30", morning: "07:15" });
    expect(back.mode).toBe("holiday");
    expect(back.free).toEqual(["table", "bedrooms"]);
    let cleared = setFamilyTime(setFamilyTime(back, "weekend", null), "morning", null);
    cleared = setMode(toggleFree(toggleFree(cleared, "table"), "bedrooms"), "term");
    expect("times" in cleared).toBe(false);
    expect("mode" in cleared).toBe(false);
    expect("free" in cleared).toBe(false);
    expect(readHouseholdMap(stored(cleared))).not.toBeNull();
  });

  it("starts the holiday time from the school-night time only with holidayStartsFromTerm on", () => {
    expect(DESIGN_CHANGES.holidayStartsFromTerm).toBe(false);
    const set = setFamilyTime(family(), "school", "20:00");
    const off = setMode(set, "holiday");
    expect(off.times).toEqual({ school: "20:00" });
    expect(timesFirst(off, day, true)).toBe(true);

    const design = { ...DESIGN_CHANGES, holidayStartsFromTerm: true };
    const on = setMode(set, "holiday", design);
    expect(save(on).times).toEqual({ school: "20:00", holiday: "20:00" });
    expect(timesFirst(on, day, true)).toBe(false);
    // A stored choice: the family can change or clear it, and pressing Holidays again leaves it alone.
    expect(setFamilyTime(on, "holiday", "21:00").times?.holiday).toBe("21:00");
    expect(setMode(setFamilyTime(on, "holiday", null), "holiday", design).times).toEqual({ school: "20:00" });
    // A holiday choice already stored is kept, "Not decided yet" included.
    for (const holiday of ["21:30", "not-decided"] as const)
      expect(setMode(setFamilyTime(set, "holiday", holiday), "holiday", design).times?.holiday).toBe(holiday);
    // Nothing to start from, and no other mode copies anything.
    expect("times" in setMode(family(), "holiday", design)).toBe(false);
    expect(setMode(setFamilyTime(family(), "school", "not-decided"), "holiday", design).times).toEqual({ school: "not-decided" });
    expect(setMode(set, "exams", design).times).toEqual({ school: "20:00" });
  });

  it("clears a school-night time by removing it, so the cleared map still saves", () => {
    const set = setFamilyTime(family(), "school", "20:00");
    expect(save(set).times?.school).toBe("20:00");
    const cleared = setFamilyTime(set, "school", null);
    expect("times" in cleared).toBe(false);
    expect(readHouseholdMap(stored(cleared))).not.toBeNull();
  });

  it("rejects anything outside the fixed choices", () => {
    const map = stored(family());
    const withPerson = (fields: object) => readHouseholdMap({ ...map, people: map.people.map(p => p.id === "p3" ? { ...p, ...fields } : p) });
    for (const times of [{}, {school:"19:14"}, {morning:"21:30"}, {weekend:["20:00"]}, {p3:"20:00"}])
      expect(readHouseholdMap({...map, times})).toBeNull();
    expect(withPerson({ routine: {} })).toBeNull();
    expect(withPerson({ routine: { weekend: "21:10" } })).toBeNull();
    expect(withPerson({ routine: { morning: "05:45" } })).toBeNull();
    expect(withPerson({ routine: { bedtime: "21:00" } })).toBeNull();
    expect(withPerson({ routine: { weekend: "22:00", holiday: "not-decided", morning: "07:00" } })).not.toBeNull();
    expect(readHouseholdMap({ ...map, mode: "weekend" })).toBeNull();
    expect(readHouseholdMap({ ...map, free: [] })).toBeNull();
    expect(readHouseholdMap({ ...map, free: ["table", "table"] })).toBeNull();
    expect(readHouseholdMap({ ...map, free: ["garden"] })).toBeNull();
  });

  it("reopens the check but preserves its history after changing or clearing the agreement", () => {
    const phone = updatePerson(family(), "p3", { devices: ["iphone"] });
    const checked = markDone(phone, "bedtime:p3", 1, day);
    const timed = setFamilyTime(checked, "school", "20:00");
    const weekend = setFamilyTime(timed, "weekend", "21:30");
    expect(weekend.times?.[nightOf(day, modeOf(weekend))]).toBe("21:30");
    expect(weekend.times?.[nightOf(day, "exams")]).toBe("20:00");
    expect(weekend.times?.holiday).toBeUndefined();
    for (const map of [timed, updatePerson(checked, "p3", {away:"19:00"}),
      setFamilyTime(markDone(timed, "bedtime:p3", 1, day), "school", null)]) {
      expect(save(map).marks).not.toHaveProperty("bedtime:p3");
      expect(save(map).log).toContain(day + " done bedtime:p3");
    }
  });

  it("links the phone's own Downtime guide and never claims to change the phone", () => {
    const map = updatePerson(updatePerson(family(), "p3", { devices: ["android-phone"] }), "p1", { devices: ["iphone"] });
    expect(downtimeGuide(map.people[2])?.href).toBe("/library/platforms/google-family-link");
    expect(downtimeGuide(map.people[0])?.href).toBe("/library/platforms/apple-screen-time");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "times");
    const html = renderToStaticMarkup(<ViewerProvider viewer={null}><Routines map={map} today={day} save={() => true} /></ViewerProvider>);
    expect(html).toContain("These are the times you agreed. KeepWise doesn’t change your phone. Check the schedule and any exceptions on each device.");
    expect(html).toContain("11 December 2026 · Weekend nights");
    expect(html.match(/<select/g)).toHaveLength(4);
    expect(html).toContain("<legend>Family phone times</legend>");
    expect(html).not.toMatch(/\b(safe|safer|protected|guarantee)\b/i);
    expect(html).not.toContain("Grandparent");
  });

  it("keeps a withdrawn device guide out of the routine links", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "times");
    const map = updatePerson(family(), "p3", {devices:["iphone"]});
    const render = () => renderToStaticMarkup(<Routines map={map} today={day} save={() => true} />);
    const page = "/library/platforms/apple-screen-time";
    const log = vi.spyOn(corrections,"getCorrections").mockReturnValue([]);
    expect(render()).toContain(page);
    log.mockReturnValue([{id:"COR-001",page,action:"withdrawn",title:"Test guide",what:"Test change",
      why:"Test withdrawal",reportedOn:day,confirmedOn:day,fixedOn:day}]);
    expect(render()).not.toContain(page);
  });

  it("only shows the specific conflict notice after editorial approval", () => {
    expect(noticeText("mode-conflict")).not.toContain("Another adult changed");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "times");
    expect(noticeText("mode-conflict")).toBe("Another adult changed which times apply. Check tonight’s time together.");
  });

  it("carries routines through a shared-plan merge apart from people", () => {
    const base = family();
    const mine = setFamilyTime(base, "weekend", "21:00");
    const theirs = setMode(base, "exams");
    const pack = (m: HouseholdMap) => { const [map, marks] = splitHousehold(m); return { map, marks }; };
    const merged = mergeHousehold(pack(base), pack(mine), pack(theirs));
    expect(merged.value.map.people).toEqual(base.people);
    expect(merged.value.map.times).toEqual({ weekend: "21:00" });
    expect(merged.value.map.mode).toBe("exams");
  });
});
