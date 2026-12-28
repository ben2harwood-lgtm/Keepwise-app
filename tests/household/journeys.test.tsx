import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FirstPhonePackView } from "../../components/FirstPhonePack";
import { CONVERSATION_STAGES, keysFor } from "../../components/FirstPhoneWalkthrough";
import { CompleteButton } from "../../components/household/ActionState";
import { firstPhoneStart, mapFromPhone } from "../../components/household/FirstPhoneStart";
import { MapHome } from "../../components/household/MapHome";
import { RelativeView } from "../../components/household/RelativeView";
import { sliceReaders } from "../../features/_shell/generated-state";
import { buildFirstPhonePlan } from "../../lib/first-phone/plan";
import { EMPTY_PROGRESS, setTick, withProgress } from "../../lib/first-phone/progress";
import { buildPlan } from "../../lib/household/plan";
import {
  joinHousehold, markDone, readHouseholdMap, readHouseholdMarks, removePerson, replacePhone, setOwner, startMap, updatePerson,
  type HouseholdMap,
} from "../../lib/household/state";
import { storeHousehold } from "../../lib/household/store";
import { getMemberSchema } from "../../lib/member/content";
import { emptyBackup, parseBackupFile } from "../../lib/member/state";

const made = "2026-12-01", later = "2026-12-11", due = "2026-12-31";
const choices = { ageBand: "11-12", childPhone: "iphone", parentPhone: "android", apps: ["roblox"] } as const;
const plan = buildFirstPhonePlan(choices, made);
const schema = { ...getMemberSchema(), sliceReaders };
const free = { ...emptyBackup(), choices: plan.choices };
const completed = keysFor(plan).reduce((progress, key) => setTick(progress, key, true, made), EMPTY_PROGRESS);
/** An adult has said that these answers are for the open child. */
const named = () => true;
const plans = withProgress({ version: 3, child: 1, completed: {} }, "iphone", completed);

function reload(map: HouseholdMap) {
  const backup = emptyBackup(schema);
  if (backup.version !== 2) throw new Error("Expected household slices");
  backup.member.slices = storeHousehold({}, map);
  const parsed = parseBackupFile(JSON.stringify(backup), schema);
  if (parsed?.version !== 2) throw new Error("Household did not survive the member backup");
  const { slices } = parsed.member;
  return joinHousehold(readHouseholdMap(slices["household-map"])!, readHouseholdMarks(slices["household-marks"]));
}

describe("household journeys", () => {
  it("carries only the free age band and phones by choice, without assuming app use or any completed checks", () => {
    const saved = parseBackupFile(JSON.stringify(free), schema)!;
    const start = firstPhoneStart(saved, schema.phoneStepKeys, later, named)!;
    expect(saved.member).toEqual(emptyBackup(schema).member);
    expect(start.finished).toBeNull();
    const map = reload(mapFromPhone(start, later));
    expect(map.people).toMatchObject([
      { role: "you", devices: ["android-phone"] },
      { role: "child", ageBand: "11-12", devices: ["iphone"], apps: [], ai: [] },
    ]);
    expect(buildPlan(map, later).actions).toContainEqual(expect.objectContaining({ key: "phone:p2", status: "open" }));
    expect(map.marks).toEqual({});
    expect(firstPhoneStart(emptyBackup(), schema.phoneStepKeys, later, named)).toBeNull();
    expect(parseBackupFile(JSON.stringify({ ...free, choices: { ...choices, name: "Fictional" } }), schema)).toBeNull();
  });

  it("never borrows a sibling's ticks, the other platform or a provisional date", () => {
    const incomplete = setTick(completed, "agreement:new-app", false, made);
    for (const saved of [
      { ...free, progress: { ...plans, child: 2 as const } },
      { ...free, choices: { ...plan.choices, childPhone: "android" as const }, progress: plans },
      { ...free, progress: incomplete },
    ]) {
      const start = firstPhoneStart(saved, schema.phoneStepKeys, later, named)!;
      expect(start.finished).toBeNull();
    }
    expect(firstPhoneStart({ ...free, progress: plans }, schema.phoneStepKeys, "2026-11-30", named)?.finished).toBeNull();
  });

  it("leaves the finished agreement out until an adult has said whose answers these are (R38 J01-1)", () => {
    expect(firstPhoneStart({ ...free, progress: plans }, schema.phoneStepKeys, later, named)!.finished).toBe(made);
    expect(firstPhoneStart({ ...free, progress: plans }, schema.phoneStepKeys, later, () => false)!.finished).toBeNull();
  });

  it("keeps the agreement and 31 December reprint through an owner, a Downtime observation and a replacement", () => {
    for (const opened of [made, later, due]) {
      const pack = renderToStaticMarkup(<FirstPhonePackView plan={buildFirstPhonePlan(choices, opened)} progress={completed} signpost="Help" />);
      expect(pack).toContain("We will look at this agreement again together on 31 December 2026.");
      expect(pack).toContain("We check new apps together before they go on.");
    }
    const start = firstPhoneStart({ ...free, progress: plans }, schema.phoneStepKeys, later, named)!;
    let map = reload(mapFromPhone(start, later));
    expect(map.marks).toEqual({ "agreement:p2": made + "/1" });
    map = setOwner(map, "bedtime:p2", "p1", later);
    map = updatePerson(map, "p2", { charge: "kitchen", away: "20:30" });
    const action = buildPlan(map, later).actions.find(a => a.key === "bedtime:p2")!;
    expect(action.status).toBe("open");
    CompleteButton({ map, action, today: later, save: next => { map = reload(next); } })!.props.onClick();
    expect(map.marks["bedtime:p2"]).toBe(later + "/1@p1");
    const print = (day: string) => renderToStaticMarkup(<MapHome map={map} today={day} justMade={false} save={() => true} clear={() => {}} />);
    expect(print(later)).toContain("Bedtime schedule checked on 11 December 2026");
    map = markDone(map, "phone:p2", 1, later);
    map = reload(replacePhone(map, "p2", "android-phone", "2026-12-12"));
    const before = buildPlan(map, "2026-12-30");
    expect(before.actions.filter(a => a.status === "updated").map(a => a.key)).toEqual(["phone:p2", "bedtime:p2"]);
    expect(before.actions.find(a => a.key === "agreement:p2")).toMatchObject({ status: "done", doneOn: made, reviewOn: due });
    const reprint = print("2026-12-30");
    expect(reprint).toContain("look again 31 December 2026");
    for (const line of CONVERSATION_STAGES[0].tasks) expect(reprint).toContain(line.title);
    expect(print(due)).toContain("Review due 31 December 2026");
    // overnight-place closed: no place and never "charging" (Astra R39 J01-3, R40 J01-10).
    expect(print(due)).toContain("Phone away on school nights · 20:30");
    expect(print(due)).not.toMatch(/charging in/);
    expect(buildPlan(map, due).thisWeek).toContainEqual(expect.objectContaining({ key: "agreement:p2", status: "recheck" }));
  });

  it("accepts only a fixed agreement mark and forgets it with the child", () => {
    const start = firstPhoneStart({ ...free, progress: plans }, schema.phoneStepKeys, later, named)!;
    const map = mapFromPhone(start, later);
    expect(reload(removePerson(map, "p2"))).toMatchObject({ marks: {}, log: [] });
    for (const [key, value] of [["agreement:p2:extra", made + "/1"], ["agreement:p2", "a note"], ["agreement:p2", made + "/r"]]) {
      expect(readHouseholdMarks({ version: 1, marks: { [key]: value } })).toBeNull();
    }
  });

  it("practises a fictional call with Grandad without collecting a name, secret, number or login", () => {
    let map = startMap({ adults: [], children: [], older: ["grandparent"] }, made);
    const practice = () => buildPlan(map, later).actions.find(a => a.key === "practised:p2")!;
    const card = () => renderToStaticMarkup(<RelativeView map={map} person={map.people[1]} practice={practice()}
      today={later} save={() => true} onClose={() => {}} />);
    expect(card()).toContain("fictional caller");
    expect(card()).not.toMatch(/<input|<textarea|<select/);
    const before = map;
    const button = CompleteButton({ map, action: practice(), today: later, save: next => { map = reload(next); } })!;
    expect(button.props.children).toBe("We practised together");
    button.props.onClick();
    expect(map).toEqual({ ...before, marks: { "practised:p2": later + "/1" } });
    expect(card()).toContain("Call back on a number you already know.");
    expect(card()).toContain("Practised together on 11 December 2026");
  });
});

describe("a first-run draft kept during a sharing recheck", () => {
  it("is really hidden: its wrapper class sets display none when hidden", async () => {
    const { readFileSync } = await import("node:fs");
    const css = readFileSync(new URL("../../components/household/household.module.css", import.meta.url), "utf8");
    const app = readFileSync(new URL("../../components/household/HouseholdApp.tsx", import.meta.url), "utf8");
    expect(app).toContain("<div hidden={!firstRunView} className={styles.firstRun}");
    expect(css).toMatch(/\.firstRun\[hidden\]\s*\{\s*display:\s*none;\s*\}/);
  });
});
