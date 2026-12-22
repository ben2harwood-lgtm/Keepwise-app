import { expect, it } from "vitest";
import { markDone, readHouseholdMap, replacePhone, setLater, setMode, setOwner, splitHousehold, startMap, toggleFree, updatePerson, type HouseholdMap } from "../../lib/household/state";
import { mergeHousehold } from "../../lib/sync/merge";
import { contents, readContents } from "../../lib/sync/client";
import { makeDeviceKeys } from "../../lib/sync/crypto";
import { tagEveryone } from "../../lib/household/state";
import { emptyBackup, parseBackupFile } from "../../lib/member/state";
import { sliceReaders } from "../../features/_shell/generated-state";
import { storeHousehold } from "../../lib/household/store";
import { downtimeGuide } from "../../lib/household/routine";

const day = "2026-12-11";
const family = () => startMap({ adults: ["partner"], children: ["11-12"], older: [] }, day);
const pack = (m: HouseholdMap) => { const [map, marks] = splitHousehold(m); return { map, marks }; };
const both = (b: HouseholdMap, x: HouseholdMap, y: HouseholdMap) =>
  [mergeHousehold(pack(b), pack(x), pack(y)), mergeHousehold(pack(b), pack(y), pack(x))];

for (const [kind, old, next] of [["phone","iphone","android-phone"], ["bedtime","iphone","android-phone"],
  ["tablet","ipad","android-tablet"], ["console","switch","xbox"]] as const) {
  it(kind + " does not carry a completion or deferral through edits or competing writes", () => {
    const key = kind + ":p3";
    const base = updatePerson(family(), "p3", { devices: [old] });
    const marked = setLater(markDone(base, key, 1, day), key, "2027-01-01");
    for (const devices of [[old, next], []]) {
      const middle = updatePerson(marked, "p3", { devices });
      const final = updatePerson(middle, "p3", { devices: kind === "console" ? [old, next] : [next] });
      expect(storeHousehold(storeHousehold({}, marked), final)["household-marks"]).toBeUndefined();
      for (const result of both(base, final, marked)) expect(result.value.marks.marks[key]).toBeUndefined();
    }
  });
}

it("does not merge a previous provider’s evidence, and keeps independent assignment", () => {
  const key = "twostep:p1";
  const base = updatePerson(family(), "p1", { account: "apple" });
  const google = updatePerson(base, "p1", { account: "google" });
  const assigned = setOwner(markDone(base, key, 1, day), key, "p2", day);
  for (const result of both(base, google, assigned)) expect(result.value.marks.marks[key]).toBe("@p2");
  for (const result of both(base, markDone(google, key, 1, day), assigned))
    expect(result.value.marks.marks[key]).toBe(day + "/1@p2");
});

it("combines places, removes the last one and reports competing modes", () => {
  const b = family();
  const table = toggleFree(b, "table");
  for (const result of both(b, table, toggleFree(b, "bedrooms")))
    expect(result.value.map.free?.sort()).toEqual(["bedrooms", "table"]);
  for (const result of both(table, b, table)) expect(result.value.map).not.toHaveProperty("free");
  for (const result of both(setMode(b, "holiday"), b, setMode(b, "exams")))
    expect(result.notices).toContain("mode-conflict");
});

it("keeps legacy child fields private and rejects coercible roles", () => {
  const { map, marks } = pack(family());
  const child = map.people[2];
  child.routine = { weekend: "21:00" };
  child.trusted = ["teacher"];
  expect(contents({map, marks}, []).map.people[2]).not.toHaveProperty("trusted");
  expect(contents({map, marks}, []).map.people[2]).not.toHaveProperty("routine");
  expect(child.trusted).toEqual(["teacher"]);
  for (const trusted of [[["teacher"]], [["teacher"], ["teacher"]], [{}], [null]])
    expect(readHouseholdMap({...map, people: [...map.people.slice(0,2), {...child, trusted}]})).toBeNull();
});

it("does not offer supervision for adult Android or basic phones", () => {
  for (const device of ["android-phone","basic-phone"] as const)
    expect(downtimeGuide({...family().people[0], devices:[device]})).toBeNull();
});

it("rejects malformed helper lists at both the JSON restore and sync boundaries", async () => {
  const schema = { lessonKeys: [], tools: [], practice: [], phoneStepKeys: [], sliceReaders };
  const map = tagEveryone(pack(family()).map);
  const roster = [{ d:crypto.randomUUID(), k:(await makeDeviceKeys()).publicKey }];
  const backup = emptyBackup(schema);
  if (backup.version !== 2) throw new Error("Missing slices");
  backup.member.slices["household-map"] = map;
  const record = {v:1, map, marks:{version:1,marks:{}}, roster};
  expect(parseBackupFile(JSON.stringify(backup), schema)).not.toBeNull();
  expect(readContents(record)).not.toBeNull();
  for (const trusted of [[["teacher"]], [["teacher"],["teacher"]], ["teacher",["teacher"]], [{}], [null]]) {
    Object.assign(map.people[2], {trusted});
    expect(parseBackupFile(JSON.stringify(backup), schema)).toBeNull();
    expect(readContents(record)).toBeNull();
  }
});

it("never imports a same-day replacement's deferral onto a different phone", () => {
  const key = "phone:p3";
  const checked = markDone(updatePerson(family(), "p3", {devices:["iphone"]}), key, 1, day);
  const android = setLater(replacePhone(checked, "p3", "android-phone", day), key, "2027-01-01");
  const other = updatePerson(checked, "p3", {devices:["iphone","ipad"]});
  const result = mergeHousehold(pack(checked), pack(android), pack(other));
  expect(result.value.map.people[2].devices).toEqual(["iphone","ipad"]);
  expect(result.value.marks.marks[key]).toBe(day + "/r");
  expect(mergeHousehold(pack(checked), pack(other), pack(android)).value.marks.marks[key]).toBe(day + "/r>2027-01-01");
});
