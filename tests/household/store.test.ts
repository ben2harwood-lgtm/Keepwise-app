import { describe, expect, it } from "vitest";
import { storeHousehold } from "../../lib/household/store";
import { MARKS_SLICE, SLICE, addPerson, markDone, removePerson, splitHousehold, startMap, updatePerson } from "../../lib/household/state";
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
