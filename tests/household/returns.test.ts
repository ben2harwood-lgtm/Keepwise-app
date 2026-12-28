import { describe, expect, it, vi } from "vitest";
import { AI_TOOLS, APPS, DEVICES, SHARED, keys } from "../../lib/household/catalogue";
import { allActions, buildPlan } from "../../lib/household/plan";
import {
  MAX_CHECK_INS, MAX_LOG, MAX_MAP_CHARS, MAX_MARKS, MAX_PEOPLE, MARKS_SLICE, SLICE,
  addPerson, joinHousehold, markDone, readHouseholdMap, readHouseholdMarks, removePerson,
  replacePhone, setLater, setOwner, splitHousehold, startMap, tagEveryone, undoDone, updatePerson, type HouseholdMap,
} from "../../lib/household/state";
import { storeHousehold } from "../../lib/household/store";

const yesterday = "2026-12-11";
const today = "2026-12-12";
const family = () => startMap({ adults: ["partner"], children: ["11-12"], older: [] }, yesterday);
function save(map: HouseholdMap) {
  const slices = storeHousehold({}, map);
  return joinHousehold(readHouseholdMap(slices[SLICE])!, readHouseholdMarks(slices[MARKS_SLICE]));
}

describe("returning to a household", () => {
  const deviceChecks = ["phone:p3", "bedtime:p3", "tablet:p3", "console:p3", "schooldev:p3", "app:p3:roblox"];
  function checkedFamily(day: string) {
    let map = addPerson(family(), "child", yesterday, "11-12");
    for (const id of ["p3", "p4"] as const) map = updatePerson(map, id, {
      devices: ["iphone", "ipad", "switch", "school-device"], apps: ["roblox", "banking"], ai: ["chatgpt"],
    });
    for (const a of allActions(map)) map = markDone(map, a.key, a.v, day);
    return setOwner(map, "phone:p3", "p2", day);
  }

  it("reopens only the changed child's device checks and preserves the other child's counts and every mark", () => {
    const map = checkedFamily(yesterday);
    const before = buildPlan(map, today);
    const changed = save(replacePhone(map, "p3", "android-phone", today));
    expect(changed.people[2]).toEqual({ ...map.people[2], devices: ["android-phone", "ipad", "switch", "school-device"], swapped: today });
    expect(changed.marks).toEqual(map.marks);
    expect(changed.log).toEqual(map.log);
    const after = buildPlan(changed, today);
    expect(after.total).toBe(before.total);
    expect(after.done).toBe(before.done - deviceChecks.length);
    expect(after.actions.filter(a => a.status === "updated").map(a => a.key)).toEqual(deviceChecks);
    for (const a of after.actions) {
      if (deviceChecks.includes(a.key)) expect(a).toMatchObject({ swapped: today, doneOn: yesterday });
      else expect(a).toEqual(before.actions.find(b => b.key === a.key));
    }
    expect(after.actions.find(a => a.key === "phone:p3")?.owner).toBe("p2");
    const checked = markDone(changed, "phone:p3", 1, today);
    expect(buildPlan(checked, today).done).toBe(after.done + 1);
  });

  it("reopens same-day device checks only for the child whose phone changed, until checked again", () => {
    const map = checkedFamily(today);
    const before = buildPlan(map, today);
    expect(before.done).toBe(before.total);
    let changed = save(replacePhone(map, "p3", "iphone", today));
    expect(changed.people[2].swapped).toBe(today);
    const after = buildPlan(changed, today);
    expect(after.actions.filter(a => a.status === "updated").map(a => a.key)).toEqual(deviceChecks);
    expect(after.done).toBe(before.done - deviceChecks.length);
    expect(changed.marks["phone:p3"]).toBe(`${today}/r@p2`);
    for (const key of deviceChecks) {
      expect(after.actions.find(a => a.key === key)).toMatchObject({ status: "updated", swapped: today });
    }
    for (const a of after.actions) {
      if (deviceChecks.includes(a.key)) changed = markDone(changed, a.key, a.v, today);
      else expect(changed.marks[a.key]).toBe(map.marks[a.key]);
    }
    expect(buildPlan(save(changed), today).done).toBe(before.done);
  });

  it("keeps old marks readable and restricts reopen markers to dated device checks", () => {
    const marks = { "phone:p3": `${today}/12>2026-12-18@p2`, codeword: "@p1", router: ">2027-01-01" };
    expect(readHouseholdMarks({ version: 1, marks })?.marks).toEqual(marks);
    for (const value of [`${today}/`, `${today}/0r`, `${today}/rr`, `${today}/r0`, "2026-02-30/r", "r@p2"]) {
      expect(readHouseholdMarks({ version: 1, marks: { "phone:p3": value } })).toBeNull();
    }
    expect(readHouseholdMarks({ version: 1, marks: { codeword: `${today}/r` } })).toBeNull();
  });

  it("keeps the reopen through deferral, expiry, assignment and undo", () => {
    const key = "bedtime:p3";
    const swapped = replacePhone(checkedFamily(today), "p3", "iphone", today);
    const assigned = setOwner(swapped, key, "p2", today);
    const later = save(setLater(assigned, key, "2026-12-14", today));
    expect(later.marks[key]).toBe(`${today}/r>2026-12-14@p2`);
    expect(buildPlan(later, today).actions.find(a => a.key === key)?.status).toBe("later");
    expect(save(setLater(later, "codeword", null, "2026-12-14")).marks[key]).toBe(`${today}/r@p2`);
    const done = save(markDone(later, key, 1, today));
    expect(done.marks[key]).toBe(`${today}/1r@p2`);
    expect(save(undoDone(done, key)).marks[key]).toBe(`${today}/r@p2`);
  });

  it("handles same-model replacements, two phones, and checks made on or after the swap", () => {
    let map = updatePerson(family(), "p3", { devices: ["iphone", "android-phone", "mac"], account: "apple" });
    for (const key of ["phone:p3", "recovery:p3"]) map = markDone(map, key, 1, yesterday);
    map = replacePhone(map, "p3", "iphone", today, "iphone");
    expect(map.people[2].devices).toEqual(["iphone", "android-phone", "mac"]);
    const status = (key: string) => buildPlan(map, "2026-12-14").actions.find(a => a.key === key)?.status;
    expect(status("phone:p3")).toBe("updated");
    expect(status("recovery:p3")).toBe("done");
    map = setLater(map, "phone:p3", "2026-12-15");
    expect(status("phone:p3")).toBe("later");
    map = markDone(map, "phone:p3", 1, "2026-12-13");
    expect(status("phone:p3")).toBe("done");
    expect(save(replacePhone(map, "p3", "iphone", today, "android-phone")).people[2].devices).toEqual(["iphone", "mac"]);
  });

  it("rechecks device bedtime settings without changing the agreed rule", () => {
    let map = updatePerson(family(), "p3", { devices: ["iphone"] });
    const phone = allActions(map).find(a => a.key === "phone:p3")!;
    // Exercise both device check keys alongside the pact.
    const checks = ["downtime:p3", "bedtime:p3", "pact:p3"].map(key => ({ ...phone, key }));
    for (const a of checks) map = markDone(map, a.key, 1, yesterday);
    const after = buildPlan(replacePhone(map, "p3", "iphone", today), today, checks);
    expect(after.actions.map(a => a.status)).toEqual(["updated", "updated", "done"]);
    for (const a of checks) map = markDone(map, a.key, 1, today);
    const swapped = replacePhone(map, "p3", "iphone", today);
    expect(buildPlan(swapped, today, checks).actions.map(a => a.status)).toEqual(["updated", "updated", "done"]);
    const checked = markDone(swapped, "downtime:p3", 1, today);
    expect(buildPlan(checked, today, checks).actions.map(a => a.status)).toEqual(["done", "updated", "done"]);
  });

  it("offers one bedtime check per child or teenager with a smartphone", () => {
    let map = startMap({ adults: ["partner"], children: ["5-10", "17-18", "11-12"], older: ["grandparent"] }, today);
    for (const p of map.people) map = updatePerson(map, p.id, { devices: ["iphone", "android-phone"] });
    map = updatePerson(map, "p4", { devices: ["android-phone"] });
    map = updatePerson(map, "p5", { devices: ["basic-phone", "ipad", "android-tablet"] });
    const actions = allActions(map).filter(a => a.key.startsWith("bedtime:"));
    expect(actions).toMatchObject([
      { key: "bedtime:p3", link: { href: "/library/platforms/apple-screen-time" } },
      { key: "bedtime:p4", link: { href: "/library/platforms/google-family-link" } },
    ]);
    for (const action of actions) {
      expect(action).toMatchObject({ v: 1, review: 120, pillar: "setup", programme: "new-device" });
      expect(action.answer).toBeUndefined();
    }
  });

  it("accepts only the fixed bedtime choices, independently or together", () => {
    const [map] = splitHousehold(updatePerson(family(), "p3", { devices: ["iphone"] }));
    const read = (fields: object) => readHouseholdMap({ ...map, people: map.people.map(p => p.id === "p3" ? { ...p, ...fields } : p) });
    for (const charge of ["kitchen", "parent-room", "hall", "own-room", "not-decided"]) {
      expect(read({ charge })?.people[2].charge).toBe(charge);
    }
    for (const away of ["18:00", "19:30", "20:15", "21:00", "22:45", "23:00", "not-decided"]) {
      expect(read({ away })?.people[2].away).toBe(away);
    }
    for (const bad of ["somewhere", "20:10", "17:45", "23:15", null, 20, ["kitchen"]]) {
      expect(read({ charge: bad })).toBeNull();
      expect(read({ away: bad })).toBeNull();
    }
  });

  it("keeps the bedtime agreement separate from deferral, verification, review and replacement", () => {
    const key = "bedtime:p3";
    const check = (map: HouseholdMap, day = today) => buildPlan(map, day).actions.find(a => a.key === key);
    const rule = { charge: "kitchen", away: "20:30" } as const;
    let map = updatePerson(family(), "p3", { devices: ["iphone"] });
    for (const choice of [{ charge: rule.charge }, { away: rule.away }]) {
      map = save(updatePerson(map, "p3", choice));
      expect(check(map)?.status).toBe("open");
      expect(map.marks).toEqual({});
    }
    map = save(setLater(map, key, "2026-12-18", yesterday));
    expect(check(map)).toMatchObject({ status: "later", laterUntil: "2026-12-18" });
    expect(check(map, "2026-12-18")?.status).toBe("open");
    map = save(markDone(map, key, 1, yesterday));
    expect(check(map)).toMatchObject({ status: "done", doneOn: yesterday, reviewOn: "2027-04-10" });
    expect(check(map, "2027-04-10")?.status).toBe("recheck");
    map = save(replacePhone(map, "p3", "android-phone", today));
    expect(map.people[2]).toMatchObject(rule);
    expect(check(map)).toMatchObject({ status: "updated", swapped: today, link: { href: "/library/platforms/google-family-link" } });
    expect(check(save(markDone(map, key, 1, today)))?.status).toBe("done");
  });

  it("rejects anything except a calendar day for a swap", () => {
    const [map] = splitHousehold(family());
    for (const swapped of ["yesterday", "2026-02-29", "12/12/2026", 12, null]) {
      expect(readHouseholdMap({ ...map, people: map.people.map(p => ({ ...p, swapped })) })).toBeNull();
    }
    expect(readHouseholdMap(splitHousehold(updatePerson(family(), "p3", { swapped: today }))[0])).not.toBeNull();
  });

  it("starts a child separately and never transfers progress when a removed child's slot is reused", () => {
    let map = updatePerson(family(), "p3", { devices: ["iphone"] });
    map = setLater(setOwner(markDone(map, "phone:p3", 1, yesterday), "phone:p3", "p2", yesterday), "phone:p3", "2026-12-20");
    const bytes = JSON.stringify(map.marks);
    map = save(addPerson(map, "child", today, "13-14"));
    const child = map.people.at(-1)!;
    expect(child.id).not.toBe("p3");
    expect(child.k).toMatch(/^[a-z0-9]{8}$/);
    expect(JSON.stringify(map.marks)).toBe(bytes);
    map = save(updatePerson(map, child.id, { devices: ["iphone"], apps: ["discord"], swapped: today }));
    expect(buildPlan(map, today).actions.find(a => a.key === "phone:p4")).toMatchObject({ status: "open" });
    map = setOwner(markDone(map, "phone:p4", 1, today), "phone:p4", "p1", today);
    map = save(addPerson(save(removePerson(map, child.id)), "child", today, "13-14"));
    expect(map.people.at(-1)?.k).not.toBe(child.k);
    expect(map.people.at(-1)?.swapped).toBeUndefined();
    expect(JSON.stringify(map.marks)).toBe(bytes);
    expect(map.log?.some(entry => entry.includes("p4"))).toBe(false);
  });

  it("records only the practice day in the existing mark format and asks again after 180 days", () => {
    const map = updatePerson(addPerson(family(), "older", today), "p3", { devices: ["iphone"] });
    const practice = allActions(map).filter(a => a.key.startsWith("practised:"));
    expect(practice).toMatchObject([{ key: "practised:p4", title: "We practised the callback together", v: 1, review: 180 }]);
    const after = save(markDone(map, practice[0].key, 1, today));
    expect(after).toEqual({ ...map, marks: { "practised:p4": today + "/1" } });
    expect(buildPlan(after, "2027-06-09").done).toBe(1);
    expect(buildPlan(after, "2027-06-10").actions.find(a => a.key === "practised:p4")?.status).toBe("recheck");
  });

  it("titles the practice step as a step to do once practise-title is open, and as before while it is closed", () => {
    const map = updatePerson(addPerson(family(), "older", today), "p3", { devices: ["iphone"] });
    const title = () => allActions(map).find(a => a.key === "practised:p4")?.title;
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times");
    expect(title()).toBe("We practised the callback together");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,practise-title");
    expect(title()).toBe("Practise hanging up and calling back on a number you know");
    vi.unstubAllEnvs();
  });

  it.each([0, 1, 7])("fits full choices, swaps, tags, history and marks with %i older relatives", (older) => {
    const start = startMap({ adults: [], children: Array(7 - older).fill("13-14"), older: Array(older).fill("other-relative") }, today);
    let map: HouseholdMap = { ...start, shared: keys(SHARED), checkIns: Array(MAX_CHECK_INS).fill(today),
      people: tagEveryone(start).people.map((p, i) => ({
        ...p, id: `p${90 + i}` as const, devices: keys(DEVICES), apps: keys(APPS), ai: keys(AI_TOOLS), swapped: today, account: "microsoft",
        ...(p.role === "child" && { charge: "not-decided", away: "not-decided" } as const),
      })) };
    expect(map.people).toHaveLength(MAX_PEOPLE);
    const actions = allActions(map);
    expect(actions.filter(a => a.key.startsWith("practised:"))).toHaveLength(older);
    for (const a of actions) {
      if (!a.answer) map = markDone(map, a.key, a.v, today);
      map = setOwner(setLater(map, a.key, "2027-12-11"), a.key, "p90", today);
    }
    expect(map.log).toHaveLength(MAX_LOG);
    expect(Object.keys(map.marks).length).toBeLessThanOrEqual(MAX_MARKS);
    for (const slice of splitHousehold(map)) expect(JSON.stringify(slice).length).toBeLessThanOrEqual(MAX_MAP_CHARS);
    expect(save(map)).toEqual(map);
    // Repeat the swap to exercise the longest marks, including the same-day counter.
    for (let swap = 1; swap <= 2; swap++) {
      for (const p of map.people) map = replacePhone(map, p.id, "iphone", today, "iphone");
      expect(JSON.stringify(splitHousehold(map)[1]).length).toBeLessThanOrEqual(MAX_MAP_CHARS);
      expect(save(map)).toEqual(map);
      for (const a of buildPlan(map, today).actions) {
        if (a.swapped) map = setLater(markDone(map, a.key, a.v, today), a.key, "2027-12-11");
      }
      expect(JSON.stringify(splitHousehold(map)[1]).length).toBeLessThanOrEqual(MAX_MAP_CHARS);
      expect(save(map)).toEqual(map);
    }
    if (!older) expect(map.marks["bedtime:p91"]).toBe(`${today}/1r2>2027-12-11@p90`);
  });
});
