import { describe, expect, it } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import { parseMember } from "../../lib/member/state";
import { getMemberSchema } from "../../lib/member/content";
import { buildPlan } from "../../lib/household/plan";
import { mergeHousehold } from "../../lib/sync/merge";
import {
  MAX_LOG, MAX_PEOPLE, addPerson, confirmBand, isActionKey, joinHousehold, logEntries, markDone, ownerMarks, personLabel, prune,
  nextPersonId, personPhrase, readHouseholdMap, OUTSIDE_VIEWER, viewerStands, readHouseholdMarks, removePerson, viewerOf, setLater, setOwner, splitHousehold, startMap, undoDone, updatePerson,
  type HouseholdMap,
} from "../../lib/household/state";
import { actionName, allActions } from "../../lib/household/plan";

const today = "2026-12-07";
/** Store and read back both slices, as the member record does. */
const roundTrip = (map: HouseholdMap) => {
  const [stored, marks] = splitHousehold(JSON.parse(JSON.stringify(map)));
  const read = readHouseholdMap(stored);
  return read && joinHousehold(read, readHouseholdMarks(marks));
};
const marksOk = (marks: unknown) => readHouseholdMarks({ version: 1, marks }) !== null;
const family = (): HouseholdMap => {
  let map = startMap({ adults: ["partner"], children: ["11-12", "5-10"], older: ["grandparent"] }, today);
  map = updatePerson(map, "p3", { devices: ["iphone", "switch"], apps: ["roblox", "youtube"], ai: ["chatgpt"] });
  map = updatePerson(map, "p5", { devices: ["landline"], apps: ["banking"] });
  return map;
};

describe("household map record", () => {
  it("starts with you first, then adults, children and older relatives, labelled without names", () => {
    const map = family();
    expect(map.people.map((p) => personLabel(map, p))).toEqual(["You", "Partner", "Child 1", "Child 2", "Grandparent"]);
    expect(roundTrip(map)).toEqual(map);
  });

  it("is registered as a core member slice in every build", () => {
    expect(sliceReaders["household-map"]).toBe(readHouseholdMap);
    expect(sliceReaders["household-marks"]).toBe(readHouseholdMarks);
    const [stored, marks] = splitHousehold(markDone(family(), "codeword", 1, today));
    const member = parseMember({ version: 2, lessons: {}, tools: {}, practice: {}, slices: { "household-map": stored, "household-marks": marks } },
      { ...getMemberSchema(), sliceReaders });
    expect(member?.version === 2 && member.slices["household-map"]).toEqual(stored);
    expect(member?.version === 2 && member.slices["household-marks"]).toEqual({ version: 1, marks: { codeword: "2026-12-07/1" } });
  });

  it("rejects free text, names, extra fields and broken links", () => {
    const map = family();
    const bad = (change: (m: any) => void) => { const copy = JSON.parse(JSON.stringify(splitHousehold(map)[0])); change(copy); return readHouseholdMap(copy); };
    expect(bad((m) => { m.people[1].name = "Sam"; })).toBeNull();
    expect(bad((m) => { m.people[2].ageBand = "12"; })).toBeNull();
    expect(bad((m) => { delete m.people[2].ageBand; })).toBeNull();
    expect(bad((m) => { m.people[1].ageBand = "11-12"; })).toBeNull();
    expect(bad((m) => { m.people[0].relation = "partner"; })).toBeNull();
    expect(bad((m) => { m.people[1].relation = "grandparent"; })).toBeNull();
    expect(bad((m) => { m.people[2].devices = ["iphone", "iphone"]; })).toBeNull();
    expect(bad((m) => { m.people[2].apps = ["myspace"]; })).toBeNull();
    expect(bad((m) => { m.people[1].checksWith = "p9"; })).toBeNull();
    expect(bad((m) => { m.people[1].recovery = "p2"; })).toBeNull();
    expect(bad((m) => { m.people[1].recovery = "outside"; })).toBeNull();
    expect(bad((m) => { m.people[1].role = "you"; })).toBeNull();
    expect(bad((m) => { m.people = []; })).toBeNull();
    expect(bad((m) => { m.marks = {}; })).toBeNull();
    // Marks hold only the fixed action grammar and mark grammar, never free text such as a name or a number.
    expect(marksOk({ "Codeword!": "2026-12-07/1" })).toBe(false);
    expect(marksOk({ "sam-smith:07700123456": "2026-12-07/1" })).toBe(false);
    expect(marksOk({ codeword: "Sam Smith" })).toBe(false);
    expect(marksOk({ codeword: "2026-02-30/1" })).toBe(false);
    expect(marksOk({ codeword: "" })).toBe(false);
    expect(marksOk({ "app:p3:myspace": "2026-12-07/1" })).toBe(false);
    expect(marksOk({ "pact:p3:extra": "2026-12-07/1" })).toBe(false);
    expect(marksOk({ "app:p3:roblox": "2026-12-07/1", codeword: ">2027-01-04", "pact:p3": "2026-12-07/2>2027-01-04" })).toBe(true);
    // A mark for someone no longer on the map is dropped when the slices are joined.
    expect(joinHousehold(splitHousehold(map)[0], { version: 1, marks: { "pact:p9": "2026-12-07/1" } }).marks).toEqual({});
    expect(bad((m) => { m.checkIns = ["2026-12-07", "2026-01-01"]; })).toBeNull();
    expect(bad((m) => { m.extra = true; })).toBeNull();
    expect(bad((m) => { Object.setPrototypeOf(m, { polluted: true }); })).toBeNull();
  });

  it("asks for recovery to be checked again when the main account changes", () => {
    let map = updatePerson(family(), "p1", { account: "apple", recovery: "self" });
    expect(updatePerson(map, "p1", { account: "apple" }).people[0].recovery).toBe("self");
    map = updatePerson(map, "p1", { account: "google" });
    expect(map.people[0].recovery).toBe("unsure");
    expect(buildPlan(map, today).actions.some((a) => a.key === "recovery:p1")).toBe(true);
  });

  it("confirms an unchanged age band for another year", () => {
    const map = confirmBand(family(), "p3", "2027-12-08");
    expect(map.people[2].bandOn).toBe("2027-12-08");
    expect(confirmBand(family(), "p2", "2027-12-08").people[1]).toEqual(family().people[1]);
  });

  it("caps the household and forgets a removed person everywhere", () => {
    let map = family();
    map = updatePerson(map, "p2", { checksWith: "p5" });
    map = updatePerson(map, "p5", { checksWith: "p2" });
    map = markDone(map, "calls:p5", 1, today);
    map = setLater(map, "firsthour:p5", "2026-12-14");
    const after = removePerson(map, "p5");
    expect(after.people.find((p) => p.id === "p2")!.checksWith).toBe("unsure");
    expect(after.marks).toEqual({});
    expect(removePerson(map, "p1")).toBe(map);
    let full = map;
    for (let i = 0; i < 10; i++) full = addPerson(full, "child", today, "13-14");
    expect(full.people).toHaveLength(MAX_PEOPLE);
    expect(roundTrip(full)).toEqual(full);
  });

  it("stays inside the member record's slice size even when every box is ticked", () => {
    let map = startMap({ adults: ["partner"], children: ["5-10", "11-12", "13-14", "15-16", "17-18"], older: ["grandparent"] }, today);
    for (const p of map.people) {
      map = updatePerson(map, p.id, {
        devices: ["iphone", "android-phone", "basic-phone", "landline", "ipad", "android-tablet", "windows", "mac", "chromebook", "school-device", "playstation", "xbox", "switch", "pc-games"],
        apps: ["whatsapp", "youtube", "tiktok", "instagram", "snapchat", "discord", "roblox", "minecraft", "fortnite", "steam", "twitch", "reddit", "facebook", "banking"],
        ai: ["chatgpt", "gemini", "copilot", "meta-ai", "my-ai", "claude", "character-ai", "grok", "perplexity", "voice-assistant"],
      });
    }
    // A full map may exceed the cap; the reader rejects it rather than letting the member record overflow.
    expect(roundTrip(map)).toEqual(map);
  });
});

describe("household plan", () => {
  it("puts the code word first and finds actions for each person", () => {
    const plan = buildPlan(family(), today);
    expect(plan.thisWeek).toHaveLength(3);
    expect(plan.thisWeek[0].key).toBe("codeword");
    const keys = plan.actions.map((a) => a.key);
    expect(keys).toEqual(expect.arrayContaining([
      "checks:p1", "pact:p3", "ai:p3", "school:p3", "phone:p3", "console:p3", "app:p3:roblox", "app:p3:youtube",
      "pact:p4", "bank:p5", "calls:p5", "firsthour:p5",
    ]));
    // Age band 10 or under gets no AI-and-homework action; no AI tools means no AI tools action.
    expect(keys).not.toContain("school:p4");
    expect(keys).not.toContain("ai:p4");
    expect(new Set(keys).size).toBe(keys.length);
    // Every key the plan makes is one the reader accepts, so done marks always restore.
    let everything = startMap({ adults: ["partner"], children: ["13-14"], older: ["grandparent"] }, today);
    for (const p of everything.people) everything = updatePerson(everything, p.id, {
      devices: ["iphone", "ipad", "landline", "xbox", "school-device"], apps: ["roblox", "banking", "facebook"], ai: ["chatgpt"], account: "apple",
    });
    everything = { ...everything, shared: ["router"] };
    for (const key of allActions(everything).map((a) => a.key)) expect(isActionKey(key), key).toBe(true);
  });

  it("never uses words the claims rules forbid", () => {
    const text = JSON.stringify(allActions(family())).replace(/“safe account”/g, "");
    expect(text).not.toMatch(/\b(safe|safety|protected|guarantee)/i);
  });

  it("answers finish answer actions, done marks come back for a recheck, and later hides an action for a week", () => {
    let map = family();
    map = updatePerson(map, "p1", { checksWith: "p2" });
    expect(buildPlan(map, today).actions.some((a) => a.key === "checks:p1")).toBe(false);
    map = markDone(map, "codeword", 1, today);
    expect(buildPlan(map, today).actions.find((a) => a.key === "codeword")!.status).toBe("done");
    expect(buildPlan(map, "2027-06-05").actions.find((a) => a.key === "codeword")!.status).toBe("recheck");
    map = setLater(map, "pact:p3", "2026-12-14");
    expect(buildPlan(map, today).thisWeek.map((a) => a.key)).not.toContain("pact:p3");
    expect(buildPlan(map, "2026-12-14").actions.find((a) => a.key === "pact:p3")!.status).toBe("open");
    // "Not this week" on a recheck sets it aside and keeps when it was done.
    const deferred = setLater(map, "codeword", "2027-06-12");
    const codeword = buildPlan(deferred, "2027-06-05").actions.find((a) => a.key === "codeword")!;
    expect(codeword).toMatchObject({ status: "later", doneOn: today, laterUntil: "2027-06-12" });
    expect(buildPlan(deferred, "2027-06-12").actions.find((a) => a.key === "codeword")!.status).toBe("recheck");
  });

  it("flags done actions whose guidance has since changed", () => {
    const map = markDone(family(), "codeword", 1, today);
    const newer = allActions(map).map((a) => a.key === "codeword" ? { ...a, v: 2 } : a);
    expect(buildPlan(map, today, newer).actions.find((a) => a.key === "codeword")!.status).toBe("updated");
  });

  it("reopens only the second person's AI check, including after a sync merge", () => {
    let map = startMap({ adults: [], children: ["11-12"], older: [] }, today);
    for (const p of map.people) map = updatePerson(map, p.id, { ai: ["chatgpt", "claude"], apps: ["roblox"], devices: ["iphone"] });
    for (const a of allActions(map)) if (!a.answer) map = markDone(map, a.key, a.v, today);
    map = setOwner(map, "ai:p2", "p1", today);
    const changed = updatePerson(map, "p2", { ai: ["chatgpt", "claude", "gemini"] });
    const tomorrow = "2026-12-08";
    const before = buildPlan(map, tomorrow);
    const pack = (home: HouseholdMap) => {
      const [map, marks] = splitHousehold(home);
      return { map, marks };
    };
    const other: HouseholdMap = { ...map, shared: ["smart-tv"] };
    for (const [local, remote] of [[changed, other], [other, changed]]) {
      const { value, notices } = mergeHousehold(pack(map), pack(local), pack(remote));
      expect(notices).toEqual([]);
      const merged = joinHousehold(value.map, value.marks);
      expect(merged.shared).toEqual(["smart-tv"]);
      const plan = buildPlan(merged, tomorrow);
      expect(plan.done).toBe(before.done - 1);
      expect(rechecks(plan)).toMatchObject([{ key: "ai:p2", status: "recheck", doneOn: today, owner: "p1" }]);
      for (const a of before.actions.filter((a) => a.status === "done" && a.key !== "ai:p2")) {
        expect(merged.marks[a.key]).toBe(map.marks[a.key]);
        expect(plan.actions.find((next) => next.key === a.key)).toEqual(a);
      }
      expect(logEntries(merged)).toContainEqual({ day: today, what: "done", key: "ai:p2" });
    }
    const deferred = roundTrip(setLater(changed, "ai:p2", "2026-12-15", tomorrow))!;
    expect(buildPlan(deferred, tomorrow).actions.find((a) => a.key === "ai:p2")).toMatchObject({
      status: "later", doneOn: today, owner: "p1", laterUntil: "2026-12-15",
    });
    expect(rechecks(buildPlan(deferred, "2026-12-15"))).toMatchObject([{ key: "ai:p2" }]);
    const again = markDone(changed, "ai:p2", 1, tomorrow);
    expect(buildPlan(again, tomorrow).done).toBe(before.done);
    expect(again.marks["ai:p2"]).toBe(tomorrow + "/1@p1");
  });

  it("keeps additions local to the check that covers them, even on the same day", () => {
    let map = updatePerson(family(), "p1", { ai: ["gemini"] });
    for (const a of allActions(map)) if (!a.answer) map = markDone(map, a.key, a.v, today);
    const reopened = (next: HouseholdMap) => rechecks(buildPlan(roundTrip(next)!, today)).map((a) => a.key);
    expect(reopened(addPerson(map, "child", today))).toEqual(["codeword"]);
    expect(reopened(updatePerson(map, "p1", { ai: ["gemini", "claude"] }))).toEqual(["aiadult:p1"]);
    expect(reopened(updatePerson(map, "p3", { devices: ["iphone", "switch", "android-phone"] }))).toEqual(["phone:p3"]);
    expect(reopened(updatePerson(map, "p3", { devices: ["iphone", "switch", "xbox"] }))).toEqual(["console:p3"]);
    expect(reopened(updatePerson(map, "p5", { devices: ["landline", "basic-phone"] }))).toEqual(["calls:p5"]);
    expect(reopened(updatePerson(map, "p3", { devices: ["switch", "iphone"] }))).toEqual([]);
    const apps = updatePerson(map, "p3", { apps: ["roblox", "youtube", "discord"] });
    expect(buildPlan(apps, today).actions.find((a) => a.key === "app:p3:discord")?.status).toBe("open");
    expect(buildPlan(apps, today).done).toBe(buildPlan(map, today).done);
    const removed = updatePerson(map, "p3", { apps: ["youtube"] });
    expect(reopened(updatePerson(removed, "p3", { apps: ["youtube", "roblox"] }))).toEqual(["app:p3:roblox"]);
    const tablet = markDone(updatePerson(map, "p4", { devices: ["ipad"] }), "tablet:p4", 1, today);
    expect(reopened(updatePerson(tablet, "p4", { devices: ["ipad", "android-tablet"] }))).toEqual(["tablet:p4"]);
    const phone = updatePerson(tablet, "p4", { devices: ["ipad", "iphone"] });
    expect(buildPlan(phone, today).actions.find((a) => a.key === "tablet:p4")?.status).toBe("done");
  });

  it("keeps every done mark for the largest household, within the record's size", () => {
    let map = startMap({ adults: [], children: ["13-14", "13-14", "13-14", "13-14", "13-14", "13-14", "13-14"], older: [] }, today);
    const apps = ["whatsapp", "youtube", "tiktok", "instagram", "snapchat", "discord", "roblox", "minecraft", "fortnite", "steam", "twitch", "reddit", "banking"] as const;
    for (const p of map.people) map = updatePerson(map, p.id, {
      devices: ["iphone", "ipad", "xbox", "school-device"], apps: [...apps], ai: ["chatgpt", "gemini"], account: "apple", recovery: "unsure",
    });
    map = { ...map, shared: ["router"] };
    const doable = allActions(map).filter((a) => !a.answer);
    for (const [i, a] of doable.entries()) map = markDone(map, a.key, a.v, i % 2 ? today : "2026-12-08");
    expect(doable.length).toBeGreaterThan(100);
    expect(buildPlan(map, "2026-12-09").actions.filter((a) => !a.answer).every((a) => a.status === "done")).toBe(true);
    expect(roundTrip(map)).toEqual(map);
  });

  it("fits every action done on a different day for the largest household", () => {
    let map = startMap({ adults: [], children: ["13-14", "13-14", "13-14", "13-14", "13-14", "13-14", "13-14"], older: [] }, today);
    for (const p of map.people) map = updatePerson(map, p.id, {
      devices: ["iphone", "android-phone", "basic-phone", "landline", "ipad", "android-tablet", "windows", "mac", "chromebook", "school-device", "playstation", "xbox", "switch", "pc-games"],
      apps: ["whatsapp", "youtube", "tiktok", "instagram", "snapchat", "discord", "roblox", "minecraft", "fortnite", "steam", "twitch", "reddit", "facebook", "banking"],
      ai: ["chatgpt", "gemini", "copilot", "meta-ai", "my-ai", "claude", "character-ai", "grok", "perplexity", "voice-assistant"], account: "apple",
    });
    map = { ...map, shared: ["router", "smart-speaker", "smart-tv", "family-computer"] };
    const doable = allActions(map).filter((a) => !a.answer);
    // Every action done on its own day, and set aside again after a recheck: the longest mark each can have.
    for (const [i, a] of doable.entries()) {
      const day = `2027-${String(1 + (i % 12)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}`;
      map = setOwner(setLater(markDone(map, a.key, a.v, day), a.key, "2028-12-31"), a.key, "p1", day);
    }
    expect(map.log).toHaveLength(MAX_LOG);
    expect(doable.length).toBeGreaterThan(130);
    expect(roundTrip(map)).toEqual(map);
    const [stored, marks] = splitHousehold(map);
    expect(JSON.stringify(stored).length).toBeLessThan(7800);
    expect(JSON.stringify(marks).length).toBeLessThan(7800);
    // Re-add tools with all three parts of each mark present.
    for (const p of map.people) {
      map = updatePerson(map, p.id, { ai: ["chatgpt"] });
      map = updatePerson(map, p.id, { ai: p.ai });
    }
    expect(JSON.stringify(splitHousehold(map)[1]).length).toBeLessThan(7800);
    expect(roundTrip(map)).toEqual(map);
  });

  it("prunes marks for actions that no longer exist", () => {
    let map = markDone(family(), "app:p3:roblox", 1, today);
    map = updatePerson(map, "p3", { apps: [] });
    const pruned = prune(map, new Set(allActions(map).map((a) => a.key)));
    expect(pruned.marks).toEqual({});
  });
});

import { bandsToConfirm, checkInState, rechecks } from "../../lib/household/plan";
import { finishCheckIn } from "../../lib/household/state";

describe("keeping it current", () => {
  it("makes the check-in due a quarter after the map was made, then a quarter after each check-in", () => {
    const map = family();
    expect(checkInState(map, "2027-03-07")).toMatchObject({ due: false, dueOn: "2027-03-08", last: null });
    expect(checkInState(map, "2027-03-08").due).toBe(true);
    const after = finishCheckIn(finishCheckIn(map, "2027-03-08"), "2027-03-08");
    expect(after.checkIns).toEqual(["2027-03-08"]);
    expect(checkInState(after, "2027-03-09")).toMatchObject({ due: false, dueOn: "2027-06-07", count: 1 });
    let many = map;
    for (let i = 0; i < 12; i++) many = finishCheckIn(many, `2028-0${1 + (i % 9)}-1${i % 10}`);
    expect(roundTrip(many)).toEqual(many);
  });

  it("asks once a year whether a child's age band is still right", () => {
    const map = family();
    expect(bandsToConfirm(map, "2027-12-06")).toEqual([]);
    expect(bandsToConfirm(map, "2027-12-07").map((p) => p.id)).toEqual(["p3", "p4"]);
    expect(bandsToConfirm(confirmBand(map, "p3", "2027-12-07"), "2027-12-07").map((p) => p.id)).toEqual(["p4"]);
    expect(confirmBand(map, "p2", "2027-12-07").people[1]).toEqual(map.people[1]);
  });

  it("lists rechecks for the check-in", () => {
    const map = markDone(family(), "codeword", 1, today);
    expect(rechecks(buildPlan(map, "2027-06-05")).map((a) => a.key)).toEqual(["codeword"]);
  });
});

describe("who does what and the household record", () => {
  it("lets an adult take an action on, keeps it through done and set-aside, and records each decision", () => {
    let map = setOwner(family(), "codeword", "p2", today);
    expect(buildPlan(map, today).actions.find((a) => a.key === "codeword")!.owner).toBe("p2");
    map = setLater(map, "codeword", "2026-12-14", today);
    map = markDone(map, "codeword", 1, "2026-12-08");
    expect(map.marks.codeword).toBe("2026-12-08/1@p2");
    expect(roundTrip(map)).toEqual(map);
    expect(logEntries(map).map((e) => e.what)).toEqual(["own", "later", "done"]);
    map = setOwner(map, "codeword", null, "2026-12-09");
    expect(map.marks.codeword).toBe("2026-12-08/1");
    expect(logEntries(map).at(-1)).toEqual({ day: "2026-12-09", what: "free", key: "codeword" });
  });

  it("never lets a child own an action, and drops owners who aren't adults on the map", () => {
    const map = family();
    expect(setOwner(map, "codeword", "p3", today)).toBe(map);
    expect(marksOk({ codeword: "@p3" })).toBe(true);
    const joined = joinHousehold(readHouseholdMap(splitHousehold(map)[0])!, { version: 1, marks: { codeword: "@p3", "pact:p3": "2026-12-07/1@p9" } });
    expect(joined.marks).toEqual({ "pact:p3": "2026-12-07/1" });
  });

  it("forgets a removed adult's actions and record entries", () => {
    let map = setOwner(family(), "codeword", "p2", today);
    map = setOwner(map, "firsthour", "p5", today);
    map = removePerson(map, "p2");
    expect(map.marks.codeword).toBeUndefined();
    expect(ownerMarks(map)).toEqual([{ key: "firsthour", owner: "p5" }]);
    expect(logEntries(map).every((e) => e.person !== "p2")).toBe(true);
    expect(roundTrip(map)).toEqual(map);
  });

  it("takes an undone mark out of the record", () => {
    let map = markDone(family(), "codeword", 1, today);
    map = undoDone(map, "codeword");
    expect(logEntries(map)).toEqual([]);
  });

  it("rejects free text or a malformed record", () => {
    const [stored] = splitHousehold(family());
    const withLog = (log: unknown) => readHouseholdMap({ ...stored, log });
    expect(withLog(["2026-12-07 done codeword"])).not.toBeNull();
    expect(withLog(["2026-12-07 own codeword p2"])).not.toBeNull();
    for (const bad of [["2026-12-07 own codeword"], ["2026-12-07 done codeword p2"], ["2026-12-07 done call mum"], ["2026-12-07 note hello"],
      ["2026-13-07 done codeword"], Array(MAX_LOG + 1).fill("2026-12-07 done codeword")]) expect(withLog(bad)).toBeNull();
    for (const bad of ["@p0", "@mum", "2026-12-07/1@", "@p2>2026-12-08"]) expect(marksOk({ codeword: bad })).toBe(false);
  });
});

describe("household record names", () => {
  it("names every action the plan can make, even once it has left the plan", () => {
    const map = updatePerson(family(), "p2", { account: "google", ai: ["chatgpt"] });
    for (const a of allActions(map)) expect(actionName(map, a.key), a.key).toBeTruthy();
    // An answered "checks with" action leaves the plan, but the record still names it.
    const answered = updatePerson(map, "p5", { checksWith: "p1" });
    expect(allActions(answered).some((a) => a.key === "checks:p5")).toBe(false);
    expect(actionName(answered, "checks:p5")).toBe("Choose who your grandparent checks with");
    expect(actionName(answered, "app:p3:roblox")).toBe("Go through Roblox with Child 1");
    expect(actionName(answered, "pact:p9")).toBeNull();
    // Unknown kinds or apps, extra segments and prototype names get no name.
    for (const bad of ["nope", "nope:p1", "app:p3:nope", "app:p3:toString", "checks:p1:extra", "pact:p3:roblox", "toString", "constructor:p1", "app:p3:roblox:x"])
      expect(actionName(answered, bad), bad).toBeNull();
    // "You" reads naturally.
    const you = (kind: string) => actionName(answered, `${kind}:p1`);
    expect(you("checks")).toBe("Choose who you would check with");
    expect(you("bank")).toBe("Set your bank-call rule");
    expect(you("aiadult")).toBe("Decide what you never paste into an AI tool");
    expect(you("ai")).toBe("Look at your AI tools together");
    expect(you("console")).toBe("Check your console settings");
    expect(you("school")).toBe("Check what your school allows for AI and homework");
    expect(you("schooldev")).toBe("Understand your school device");
    expect(actionName(answered, "aiadult:p2")).toBe("Agree with your partner what never goes into an AI tool");
    expect(actionName(answered, "ai:p3")).toBe("Look at Child 1’s AI tools together");
    for (const kind of ["checks", "account", "recovery", "bank", "ai", "school", "console", "schooldev", "aiadult"]) expect(you(kind)).not.toMatch(/you’s|you checks|you has/);
  });
});

describe("seen by another adult (household sharing)", () => {
  it("reads the viewer as You and the map's maker by relation, and ignores a viewer who can't be one", () => {
    const map = family();
    const label = (viewer: string | null) => map.people.map((p) => personLabel(map, p, viewer as never));
    expect(label(null)).toEqual(["You", "Partner", "Child 1", "Child 2", "Grandparent"]);
    expect(label("p2")).toEqual(["Partner", "You", "Child 1", "Child 2", "Grandparent"]);
    expect(label("p5")).toEqual(["Adult who made the map", "Partner", "Child 1", "Child 2", "You"]);
    expect(personPhrase(map, map.people[0], "p5")).toBe("the adult who made the map");
    for (const bad of ["p3", "p1", "p9"]) expect(viewerOf(map, bad as never)).toBe("p1");
  });

  it("an adult who isn't on the map sees nobody as You, and a removed person's choice no longer stands (Astra, PR 76 r6)", () => {
    const map = family();
    expect(map.people.map((p) => personLabel(map, p, OUTSIDE_VIEWER))).toEqual(["Adult who made the map", "Partner", "Child 1", "Child 2", "Grandparent"]);
    expect(allActions(map, OUTSIDE_VIEWER).some((a) => /\byou\b/i.test(a.title) && a.key.startsWith("checks:p1"))).toBe(false);
    expect(viewerStands(map, null)).toBe(true); expect(viewerStands(map, OUTSIDE_VIEWER)).toBe(true);
    expect(viewerStands(map, "p2")).toBe(true);
    expect(viewerStands(map, "p3")).toBe(false); // a child
    expect(viewerStands(removePerson(map, "p2"), "p2")).toBe(false);
  });

  it("words the viewer's own actions in the second person, with the same keys", () => {
    const map = updatePerson(family(), "p2", { account: "google" });
    const mine = allActions(map, "p2");
    expect(mine.map((a) => a.key)).toEqual(allActions(map).map((a) => a.key));
    expect(mine.find((a) => a.key === "checks:p2")!.title).toBe("Choose who you would check with");
    expect(mine.find((a) => a.key === "checks:p1")!.title).toBe("Choose who your partner checks with");
    expect(mine.find((a) => a.key === "recovery:p2")!.title).toMatch(/^Check how you would get back into your /);
  });
});

describe("person ids", () => {
  it("doesn't hand a removed person's id straight to someone new", () => {
    let map = removePerson(family(), "p3");
    expect(nextPersonId(map)).toBe("p6");
    map = addPerson(map, "child", today, "13-14");
    expect(map.people.at(-1)!.id).toBe("p6");
    const full = { ...map, people: [...map.people.slice(0, 4), { ...map.people[4], id: "p99" as const }] };
    expect(nextPersonId(full)).toBe("p3");
  });
});

describe("corrections to guides you used", () => {
  const fix = (page: string, fixedOn: string, action: "corrected" | "withdrawn" = "corrected") => ({
    id: "COR-001", page, title: "Router guide", action, what: "Step 3 named the wrong menu.", why: "Provider changed it.",
    reportedOn: fixedOn, confirmedOn: fixedOn, fixedOn,
  });
  const home = () => markDone({ ...family(), shared: ["router"] }, "router", 1, "2026-12-07");
  const router = (corrections: ReturnType<typeof fix>[], day = "2026-12-20") =>
    buildPlan(home(), day, undefined, corrections).actions.find((a) => a.key === "router")!;

  it("brings a done action back when its guide is corrected after it was done", () => {
    const a = router([fix("/library/platforms/broadband-router", "2026-12-10")]);
    expect(a.status).toBe("updated");
    expect(a.correction).toMatchObject({ id: "COR-001", action: "corrected", fixedOn: "2026-12-10" });
  });

  it("ignores corrections from before it was done, on the same day, in the future or to other pages", () => {
    for (const c of [fix("/library/platforms/broadband-router", "2026-12-06"), fix("/library/platforms/broadband-router", "2026-12-07"),
      fix("/library/platforms/broadband-router", "2026-12-25"), fix("/library/platforms/game-consoles", "2026-12-10")]) {
      const a = router([c]);
      expect(a.status, c.fixedOn + c.page).toBe("done");
      expect(a.correction).toBeUndefined();
    }
  });

  it("clears once done again, and still shows when set aside", () => {
    const corrections = [fix("/library/platforms/broadband-router", "2026-12-10", "withdrawn")];
    const again = markDone(home(), "router", 1, "2026-12-15");
    expect(buildPlan(again, "2026-12-20", undefined, corrections).actions.find((a) => a.key === "router")!.status).toBe("done");
    const later = setLater(home(), "router", "2026-12-27", "2026-12-20");
    const a = buildPlan(later, "2026-12-20", undefined, corrections).actions.find((x) => x.key === "router")!;
    expect(a.status).toBe("later");
    expect(a.correction?.action).toBe("withdrawn");
  });

  it("flags a withdrawn guide on actions not done yet, and after doing it again, so nobody is sent to it", () => {
    const corrections = [fix("/library/platforms/broadband-router", "2026-12-10", "withdrawn")];
    const open = buildPlan({ ...family(), shared: ["router"] }, "2026-12-20", undefined, corrections).actions.find((a) => a.key === "router")!;
    expect(open.status).toBe("open");
    expect(open.correction?.action).toBe("withdrawn");
    const again = buildPlan(markDone(home(), "router", 1, "2026-12-15"), "2026-12-20", undefined, corrections).actions.find((a) => a.key === "router")!;
    expect(again.correction?.action).toBe("withdrawn");
    // A correction (not a withdrawal) says nothing on an action not done yet: the guide is right now.
    const fixed = buildPlan({ ...family(), shared: ["router"] }, "2026-12-20", undefined, [fix("/library/platforms/broadband-router", "2026-12-10")]);
    expect(fixed.actions.find((a) => a.key === "router")!.correction).toBeUndefined();
  });

  it("matches the guide page without any #section or ?query", () => {
    const corrections = [fix("/library/platforms/game-consoles", "2026-12-11"), { ...fix("/library/platforms/broadband-router", "2026-12-10"), id: "COR-002" }];
    for (const href of ["/library/platforms/broadband-router#step-3", "/library/platforms/broadband-router?from=plan"]) {
      const actions = allActions(home()).map((a) => a.key === "router" ? { ...a, link: { ...a.link!, href } } : a);
      const a = buildPlan(home(), "2026-12-20", actions, corrections).actions.find((x) => x.key === "router")!;
      expect(a.correction?.id, href).toBe("COR-002");
    }
  });
});

describe("an older relative viewing the shared map", () => {
  it("reads their own actions in the second person", () => {
    const mine = allActions(family(), "p5").filter((a) => a.key.endsWith(":p5"));
    const text = JSON.stringify(mine.map(({ title, steps }) => ({ title, steps })));
    expect(text).not.toMatch(/you through|with you\b|their phone|Give them|Show them|you’s|you checks|you has/);
    expect(mine.find((a) => a.key === "calls:p5")!.title).toBe("Get ready for calls that claim to be family");
    expect(mine.find((a) => a.key === "firsthour:p5")!.title).toBe("Keep the first-hour steps to hand");
  });

  it("names logged actions the same way", () => {
    expect(actionName(family(), "calls:p5", undefined, "p5")).toBe("Get ready for calls that claim to be family");
    expect(actionName(family(), "firsthour:p5", undefined, "p5")).toBe("Keep the first-hour steps to hand");
    expect(actionName(family(), "calls:p5")).toMatch(/^Talk .+ through calls/);
  });
});

describe("Astra post-merge (PR 58) household fixes", () => {
  it("drops record entries that name a child as taking an action on, or people no longer on the map", () => {
    const base = family();
    const [stored, marks] = splitHousehold({ ...base, log: [`${today} own codeword p3`, `${today} own codeword p2`, `${today} done calls:p9`, `${today} done codeword`] });
    const joined = joinHousehold(readHouseholdMap(stored)!, readHouseholdMarks(marks));
    expect(joined.log).toEqual([`${today} own codeword p2`, `${today} done codeword`]);
  });

  it("a later correction that restores a withdrawn guide clears the withdrawal", () => {
    const entry = (fixedOn: string, action: "corrected" | "withdrawn") => ({ id: `C-${fixedOn}`, page: "/library/platforms/broadband-router",
      title: "Router guide", action, what: "x", why: "y", reportedOn: fixedOn, confirmedOn: fixedOn, fixedOn });
    const open = (corrections: ReturnType<typeof entry>[]) =>
      buildPlan({ ...family(), shared: ["router"] }, "2026-12-20", undefined, corrections).actions.find((a) => a.key === "router")!;
    expect(open([entry("2026-12-10", "withdrawn")]).correction?.action).toBe("withdrawn");
    expect(open([entry("2026-12-15", "corrected"), entry("2026-12-10", "withdrawn")]).correction).toBeUndefined();
  });

  it("a grandparent viewing the map reads other people plainly, not as the maker's relations", () => {
    const one = startMap({ adults: ["partner"], children: ["11-12"], older: ["grandparent"] }, today);
    const gran = one.people.find((p) => p.role === "older")!;
    const child = one.people.find((p) => p.role === "child")!;
    const partner = one.people.find((p) => p.relation === "partner")!;
    expect(personPhrase(one, child, gran.id)).toBe("the child");
    expect(personPhrase(one, partner, gran.id)).toBe("the partner");
    expect(personPhrase(one, child, partner.id)).toBe("your child");
    expect(personPhrase(one, child)).toBe("your child");
  });
});
