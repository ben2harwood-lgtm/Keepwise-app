import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Routines } from "../../components/household/Routines";
import { ViewerProvider } from "../../components/household/viewer";
import { awayOn, downtimeGuide, nightOf, routinePeople, tonightWords } from "../../lib/household/routine";
import {
  MARKS_SLICE, SLICE, joinHousehold, readHouseholdMap, readHouseholdMarks, setAway, setMode, setRoutine, splitHousehold, startMap, toggleFree,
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
    map = setRoutine(map, "p3", "weekend", "21:30");
    map = setRoutine(map, "p3", "morning", "07:15");
    map = setMode(map, "holiday");
    map = toggleFree(toggleFree(map, "table"), "bedrooms");
    const back = save(map);
    expect(back.people[2].routine).toEqual({ weekend: "21:30", morning: "07:15" });
    expect(back.mode).toBe("holiday");
    expect(back.free).toEqual(["table", "bedrooms"]);
    let cleared = setRoutine(setRoutine(back, "p3", "weekend", null), "p3", "morning", null);
    cleared = setMode(toggleFree(toggleFree(cleared, "table"), "bedrooms"), "term");
    expect("routine" in cleared.people[2]).toBe(false);
    expect("mode" in cleared).toBe(false);
    expect("free" in cleared).toBe(false);
    expect(readHouseholdMap(stored(cleared))).not.toBeNull();
  });

  it("clears a school-night time by removing it, so the cleared map still saves", () => {
    const set = setAway(family(), "p3", "20:00");
    expect(save(set).people[2].away).toBe("20:00");
    const cleared = setAway(set, "p3", null);
    expect("away" in cleared.people[2]).toBe(false);
    expect(readHouseholdMap(stored(cleared))).not.toBeNull();
  });

  it("rejects anything outside the fixed choices", () => {
    const map = stored(family());
    const withPerson = (fields: object) => readHouseholdMap({ ...map, people: map.people.map(p => p.id === "p3" ? { ...p, ...fields } : p) });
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

  it("says tonight's time for the right kind of night", () => {
    let map = updatePerson(family(), "p3", { away: "20:00" });
    expect(tonightWords(map, map.people[2], day)).toBeUndefined(); // Friday, no weekend time yet
    map = setRoutine(map, "p3", "weekend", "21:30");
    expect(tonightWords(map, map.people[2], day)).toBe("Phone away at 21:30");
    expect(tonightWords(setMode(map, "exams"), map.people[2], day)).toBe("Phone away at 20:00");
    expect(awayOn(map.people[2], "holiday")).toBeUndefined();
  });

  it("offers routines for children first, then adults, never older relatives", () => {
    expect(routinePeople(family()).map(p => p.role)).toEqual(["child", "you", "adult"]);
  });

  it("links the phone's own Downtime guide and never claims to change the phone", () => {
    const map = updatePerson(updatePerson(family(), "p3", { devices: ["android-phone"] }), "p1", { devices: ["iphone"] });
    expect(downtimeGuide(map.people[2])?.href).toBe("/library/platforms/google-family-link");
    expect(downtimeGuide(map.people[0])?.href).toBe("/library/platforms/apple-screen-time");
    const html = renderToStaticMarkup(<ViewerProvider viewer={null}><Routines map={map} today={day} save={() => true} /></ViewerProvider>);
    expect(html).toContain("KeepWise doesn’t change any phone");
    expect(html).toContain("Tonight is Friday, so weekend nights apply.");
    expect(html).not.toMatch(/\b(safe|safer|protected|guarantee)\b/i);
    expect(html).not.toContain("Grandparent");
  });

  it("carries routines through a shared-plan merge like any other change to a person", () => {
    const base = family();
    const mine = setRoutine(base, "p3", "weekend", "21:00");
    const theirs = setMode(base, "exams");
    const pack = (m: HouseholdMap) => { const [map, marks] = splitHousehold(m); return { map, marks }; };
    const merged = mergeHousehold(pack(base), pack(mine), pack(theirs));
    expect(merged.value.map.people[2].routine).toEqual({ weekend: "21:00" });
    expect(merged.value.map.mode).toBe("exams");
  });
});
