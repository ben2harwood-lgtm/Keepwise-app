import { describe, expect, it } from "vitest";
import { keepEditMarks, storeHousehold } from "../../lib/household/store";
import {
  MARKS_SLICE, SLICE, addPerson, doneMarks, joinHousehold, logEntries, markDone, readHouseholdMap, readHouseholdMarks, removePerson,
  splitHousehold, startMap, undoDone, updatePerson, type HouseholdMap,
} from "../../lib/household/state";
import { EMPTY, PROGRAMMES_SLICE, readProgrammes, start } from "../../lib/programmes/state";

const today = "2026-12-08";
const family = () => {
  const map = startMap({ adults: ["partner"], children: ["11-12", "13-14"], older: [] }, today);
  return updatePerson(updatePerson(map, "p3", { ai: ["chatgpt"] }), "p4", { ai: ["chatgpt"] });
};

describe("storing the household with other teams' slices", () => {
  it("forgets a removed person's programme runs, keeps everyone else's, and drops the slice when none are left", () => {
    const map = family();
    let runs = start(EMPTY, map, "first-ai-app", "p3", "chatgpt", today);
    runs = start(runs, map, "first-ai-app", "p4", "chatgpt", today);
    expect(runs.runs).toHaveLength(2);
    let slices = storeHousehold({ "other-slice": "kept" }, map);
    slices[PROGRAMMES_SLICE] = runs;
    slices = storeHousehold(slices, removePerson(map, "p3"));
    expect(readProgrammes(slices[PROGRAMMES_SLICE])!.runs.map((r) => r.who)).toEqual(["p4"]);
    // A new child doesn't inherit p3's runs: ids aren't reused, and the runs are gone anyway.
    const next = addPerson(removePerson(map, "p3"), "child", today, "11-12");
    expect(next.people.at(-1)!.id).toBe("p5");
    slices = storeHousehold(slices, removePerson(next, "p4"));
    expect(slices[PROGRAMMES_SLICE]).toBeUndefined();
    expect(slices["other-slice"]).toBe("kept");
  });

  it("clears the map, its marks and programme runs, and nothing else", () => {
    const map = markDone(family(), "codeword", 1, today);
    const slices = storeHousehold({ "academy-progress": { version: 1 } as never }, map);
    slices[PROGRAMMES_SLICE] = start(EMPTY, map, "first-ai-app", "p3", "chatgpt", today);
    expect(slices[MARKS_SLICE]).toEqual(splitHousehold(map)[1]);
    const cleared = storeHousehold(slices, null);
    expect(Object.keys(cleared)).toEqual(["academy-progress"]);
    expect(cleared[SLICE]).toBeUndefined();
  });
});

describe("one edit of a person (Done editing)", () => {
  // As the page does it: each change is stored, then read back from the slices before the next one.
  const stored = (map: HouseholdMap): HouseholdMap => {
    const slices = storeHousehold({}, map);
    return joinHousehold(readHouseholdMap(slices[SLICE])!, readHouseholdMarks(slices[MARKS_SLICE]));
  };
  const child = () => {
    let map = updatePerson(family(), "p3", { devices: ["iphone"], apps: ["roblox"] });
    for (const key of ["app:p3:roblox", "phone:p3", "codeword"]) map = markDone(map, key, 1, today);
    return stored(map);
  };
  const done = (map: HouseholdMap) => doneMarks(map).map(({ key }) => key).sort();

  it("keeps the ticks of an app or device switched off and on again inside one edit", () => {
    const start = child();
    expect(done(start)).toEqual(["app:p3:roblox", "codeword", "phone:p3"]);
    let map = start;
    const toggle = (change: Parameters<typeof updatePerson>[2]) => { map = stored(keepEditMarks(start, map, updatePerson(map, "p3", change))); };
    toggle({ apps: [] });
    toggle({ apps: ["roblox"] });
    toggle({ devices: [] });
    toggle({ devices: ["iphone"] });
    expect(done(map)).toEqual(done(start));
    // What the record says and what the plan shows agree.
    const logged = logEntries(map).filter((e) => e.what === "done").map((e) => e.key).sort();
    expect(done(map)).toEqual(logged);
  });

  it("still drops ticks for an item left off, or a phone swapped for another, and never undoes an Undo", () => {
    const start = child();
    let map = stored(keepEditMarks(start, start, updatePerson(start, "p3", { apps: [] })));
    expect(done(map)).not.toContain("app:p3:roblox");
    map = stored(keepEditMarks(start, map, updatePerson(map, "p3", { devices: ["android-phone"] })));
    expect(done(map)).not.toContain("phone:p3");
    let undone = stored(undoDone(start, "codeword"));
    undone = stored(keepEditMarks(start, undone, updatePerson(undone, "p3", { ai: [] })));
    expect(done(undone)).not.toContain("codeword");
  });

  it("never brings back a step undone during the edit when its app is then switched off and on (review, 23 Dec)", () => {
    const start = child();
    let map = start;
    const toggle = (change: Parameters<typeof updatePerson>[2]) => { map = stored(keepEditMarks(start, map, updatePerson(map, "p3", change))); };
    // Undo, from the plan list, while the child's card is still open for editing.
    map = stored(undoDone(map, "app:p3:roblox"));
    toggle({ apps: [] });
    toggle({ apps: ["roblox"] });
    expect(done(map)).not.toContain("app:p3:roblox");
    expect(done(map)).toEqual(["codeword", "phone:p3"]);
    // The same for a phone: undone, switched off and on again.
    map = stored(undoDone(map, "phone:p3"));
    toggle({ devices: [] });
    toggle({ devices: ["iphone"] });
    expect(done(map)).toEqual(["codeword"]);
  });
});
