import { describe, expect, it } from "vitest";
import { mergeHousehold, type SyncedHousehold } from "../../lib/sync/merge";
import { buildPlan } from "../../lib/household/plan";
import { addPerson, joinHousehold, markDone, removePerson, replacePhone, setOwner, splitHousehold, startMap, updatePerson, type HouseholdMap } from "../../lib/household/state";

const today = "2026-12-07";
const pack = (map: HouseholdMap): SyncedHousehold => { const [m, marks] = splitHousehold(map); return { map: m, marks }; };
const base = startMap({ adults: ["partner"], children: ["11-12"], older: ["grandparent"] }, today);

describe("household merge", () => {
  it("round-trips the bedtime choices separately from the on-phone check", () => {
    const phone = updatePerson(base, "p3", { devices: ["iphone"] });
    const rule = updatePerson(phone, "p3", { charge: "parent-room", away: "21:00" });
    const agreed = mergeHousehold(pack(phone), pack(rule), pack(phone));
    expect(agreed.notices).toEqual([]);
    expect(agreed.value).toEqual(pack(rule));
    const checked = pack(markDone(rule, "bedtime:p3", 1, today));
    const result = mergeHousehold(agreed.value, checked, agreed.value);
    expect(result.notices).toEqual([]);
    expect(result.value).toEqual(checked);
  });

  it("takes each side's separate changes", () => {
    const local = markDone(base, "codeword", 1, today);
    const remote = updatePerson(base, "p2", { devices: ["iphone"] });
    const { value, notices } = mergeHousehold(pack(base), pack(local), pack(remote));
    expect(value.marks.marks.codeword).toBe(`${today}/1`);
    expect(value.map.people.find((p) => p.id === "p2")?.devices).toEqual(["iphone"]);
    expect(notices).toEqual([]);
  });

  it("keeps the later done mark when both marked the same action", () => {
    const local = markDone(base, "router", 1, "2026-12-08");
    const remote = markDone(base, "router", 1, "2026-12-06");
    expect(mergeHousehold(pack(base), pack(local), pack(remote)).value.marks.marks.router).toBe("2026-12-08/1");
    expect(mergeHousehold(pack(base), pack(remote), pack(local)).value.marks.marks.router).toBe("2026-12-08/1");
  });

  it("keeps the other adult's version of a person both edited, and says so", () => {
    const local = updatePerson(base, "p2", { account: "google" });
    const remote = updatePerson(base, "p2", { account: "apple" });
    const merged = mergeHousehold(pack(base), pack(local), pack(remote));
    expect(merged.value.map.people.find((p) => p.id === "p2")?.account).toBe(remote.people[1].account);
    expect(merged.notices).toContain("person-kept-theirs");
  });

  it("lets a removal win over an edit, and drops that person's marks and links", () => {
    const withMarks = markDone(updatePerson(base, "p3", { devices: [] }), "calls:p4", 1, today);
    const local = removePerson(withMarks, "p4");
    const remote = updatePerson(withMarks, "p4", { checksWith: "p2" });
    const linked = updatePerson(remote, "p2", { checksWith: "p4" });
    const { value } = mergeHousehold(pack(withMarks), pack(local), pack(linked));
    expect(value.map.people.some((p) => p.id === "p4")).toBe(false);
    expect(value.marks.marks["calls:p4"]).toBeUndefined();
    expect(value.map.people.find((p) => p.id === "p2")?.checksWith).toBe("unsure");
  });

  it("unions check-ins, and works with no base on first join", () => {
    const local = { ...base, checkIns: ["2026-12-01"] };
    const remote = { ...base, checkIns: ["2026-12-03"] };
    expect(mergeHousehold(null, pack(local), pack(remote)).value.map.checkIns).toEqual(["2026-12-01", "2026-12-03"]);
  });

  it("keeps the other record whole if the merge would not pass the readers", () => {
    const remote = pack(base);
    const broken = { ...pack(base), map: { ...pack(base).map, people: [] } } as SyncedHousehold;
    expect(mergeHousehold(pack(base), broken, remote)).toEqual({ value: remote, notices: ["kept-theirs"], renames: [] });
  });
});

describe("household merge: additions and shared things", () => {
  it("keeps a local removal after a lost reply even if the other adult edited the sent child", () => {
    const sent = addPerson(base, "child", today);
    const remote = markDone(updatePerson(sent, "p5", { devices: ["iphone"] }), "checks:p5", 1, today);
    const { value } = mergeHousehold(pack(base), pack(base), pack(remote), pack(sent));
    expect(value.map.people).toEqual(base.people);
    expect(value.marks.marks).toEqual({});
    expect(value.map.log).toBeUndefined();
    // A different child who reused that id was never removed here.
    const replacement = addPerson(base, "child", today);
    expect(mergeHousehold(pack(base), pack(base), pack(replacement), pack(sent)).value).toEqual(pack(replacement));
  });

  it("never carries checks or history from an untagged child to a tagged replacement", () => {
    const start = startMap({ adults: [], children: ["11-12"], older: [] }, today);
    const mine = markDone(start, "checks:p2", 1, today);
    const replacement = addPerson(removePerson(start, "p2"), "child", today, "5-10");
    const { value } = mergeHousehold(pack(start), pack(mine), pack(replacement));
    expect(value).toEqual(pack(replacement));
    expect(mergeHousehold(pack(start), pack(replacement), pack(mine)).value).toEqual(pack(replacement));
  });

  it("keeps both people when two adults each add someone from the same base", async () => {
    const { addPerson } = await import("../../lib/household/state");
    const local = markDone(addPerson(base, "child", today, "5-10"), "phone:p5", 1, today);
    const remote = addPerson(base, "older", today, "grandparent");
    const { value } = mergeHousehold(pack(base), pack(local), pack(remote));
    expect(value.map.people.map((p) => [p.id, p.role])).toEqual(expect.arrayContaining([["p5", "older"], ["p6", "child"]]));
    expect(value.marks.marks["phone:p6"]).toBe(`${today}/1`);
    expect(value.marks.marks["phone:p5"]).toBeUndefined();
  });

  it("keeps an uncontested removal of a shared thing", () => {
    const withRouter = { ...base, shared: ["router"] } as HouseholdMap;
    const local = { ...withRouter, shared: [] } as HouseholdMap;
    const remote = markDone(withRouter, "codeword", 1, today);
    expect(mergeHousehold(pack(withRouter), pack(local), pack(remote)).value.map.shared).toEqual([]);
  });
  it("two people added with identical answers on two browsers stay two people", async () => {
    const { addPerson, splitHousehold, startMap } = await import("../../lib/household/state");
    const start = startMap({ adults: ["partner"], children: [], older: [] }, "2026-12-09");
    const [base] = splitHousehold(start);
    const [a] = splitHousehold(addPerson(start, "child", "2026-12-09"));
    const [b] = splitHousehold(addPerson(start, "child", "2026-12-09"));
    const empty = { version: 1 as const, marks: {} };
    const { value } = mergeHousehold({ map: base, marks: empty }, { map: a, marks: empty }, { map: b, marks: empty });
    expect(value.map.people.filter((p) => p.role === "child")).toHaveLength(2);
  });
  it("a person sent without an answer keeps whichever side edited them since (the sent copy is the ancestor)", async () => {
    const { addPerson, splitHousehold, startMap } = await import("../../lib/household/state");
    const start = startMap({ adults: ["partner"], children: [], older: [] }, "2026-12-09");
    const [base] = splitHousehold(start);
    const [sentMap] = splitHousehold(addPerson(start, "child", "2026-12-09"));
    const child = sentMap.people.at(-1)!;
    const edit = (devices: string[]) => ({ ...sentMap, people: sentMap.people.map((p) => (p.id === child.id ? { ...p, devices } : p)) }) as typeof sentMap;
    const empty = { version: 1 as const, marks: {} };
    const pack = (map: typeof sentMap) => ({ map, marks: empty });
    // Another adult edited the child after the send landed; this browser didn't: theirs is kept.
    const theirs = mergeHousehold(pack(base), pack(sentMap), pack(edit(["iphone"])), pack(sentMap)).value;
    expect(theirs.map.people.find((p) => p.id === child.id)?.devices).toEqual(["iphone"]);
    // This browser edited the child since; the other side didn't: this browser's edit is kept.
    const mine = mergeHousehold(pack(base), pack(edit(["android-phone"])), pack(sentMap), pack(sentMap)).value;
    expect(mine.map.people.find((p) => p.id === child.id)?.devices).toEqual(["android-phone"]);
  });
  it("a check done for a child removed on the other side never lands on the new person given their id", async () => {
    const { addPerson, removePerson, splitHousehold, startMap } = await import("../../lib/household/state");
    const start = startMap({ adults: ["partner"], children: [], older: [] }, "2026-12-09");
    const withChild = addPerson(start, "child", "2026-12-09", "11-12" as never);
    const child = withChild.people.at(-1)!;
    const [base] = splitHousehold(withChild);
    const empty = { version: 1 as const, marks: {} };
    // Here: the child's check is marked done. There: the child was removed and a younger child added (same id).
    const mine = { map: base, marks: { version: 1 as const, marks: { [`checks:${child.id}`]: "2026-12-10/1" } } };
    const replaced = addPerson(removePerson(withChild, child.id), "child", "2026-12-10");
    const [theirs] = splitHousehold(replaced);
    const younger = theirs.people.find((p) => p.id === child.id)!;
    expect(younger.k).not.toBe(child.k);
    const { value } = mergeHousehold({ map: base, marks: empty }, mine, { map: theirs, marks: empty });
    expect(value.map.people.filter((p) => p.role === "child").map((p) => p.k)).toEqual([younger.k]);
    expect(Object.keys(value.marks.marks).filter((k) => k.startsWith("checks:"))).toEqual([]);
  });
});

describe("returning to a synced plan", () => {
  it("keeps a same-day swap ahead of an owner edit, then honours a fresh check in either merge order", () => {
    const key = "bedtime:p3";
    const checked = markDone(updatePerson(base, "p3", { devices: ["iphone"] }), key, 1, today);
    const assigned = setOwner(checked, key, "p2", today);
    const swapped = replacePhone(checked, "p3", "android-phone", today);
    const again = markDone(swapped, key, 1, today);
    const tomorrow = "2026-12-08";
    const later = markDone(swapped, key, 1, tomorrow);
    function bothWays(left: HouseholdMap, right: HouseholdMap, expected: object) {
      for (const [a, b] of [[left, right], [right, left]]) {
        const { value, notices } = mergeHousehold(pack(checked), pack(a), pack(b));
        expect(notices).toEqual([]);
        const plan = buildPlan(joinHousehold(value.map, value.marks), tomorrow);
        expect(plan.actions.find(a => a.key === key)).toMatchObject(expected);
      }
    }
    bothWays(swapped, assigned, { status: "updated", swapped: today, owner: "p2" });
    bothWays(again, swapped, { status: "done", doneOn: today });
    bothWays(again, assigned, { status: "done", doneOn: today, owner: "p2" });
    bothWays(later, swapped, { status: "done", doneOn: tomorrow });
    bothWays(replacePhone(again, "p3", "iphone", today), again, { status: "updated", swapped: today });
  });

  it("round-trips a swap, bedtime rule and practice through the strict sync reader", async () => {
    const { contents, readContents } = await import("../../lib/sync/client");
    const { makeDeviceKeys } = await import("../../lib/sync/crypto");
    const { tagEveryone } = await import("../../lib/household/state");
    const map = updatePerson(base, "p3", { devices: ["iphone"], swapped: today, charge: "hall", away: "19:30" });
    const household = pack(markDone({ ...map, people: tagEveryone(map).people }, "practised:p4", 1, today));
    const payload = contents(household, [{ d: crypto.randomUUID(), k: (await makeDeviceKeys()).publicKey }]);
    expect(readContents(JSON.parse(JSON.stringify(payload)))?.household).toEqual(household);
    payload.map.people[2].swapped = "2026-02-30";
    expect(readContents(payload)).toBeNull();
  });

  it("takes the later swap in either direction without overriding unrelated edits or crossing tags", () => {
    const first = addPerson(base, "child", today);
    const local = updatePerson(first, "p5", { swapped: "2026-12-11" });
    const remote = updatePerson(first, "p5", { swapped: today, apps: ["roblox"] });
    for (const [a, b] of [[local, remote], [remote, local]]) {
      const result = mergeHousehold(pack(first), pack(a), pack(b));
      expect(result.value.map.people.at(-1)).toMatchObject({ swapped: "2026-12-11", apps: ["roblox"] });
      expect(result.notices).toEqual([]);
    }
    const replacement = addPerson(removePerson(first, "p5"), "child", today);
    expect(mergeHousehold(pack(first), pack(local), pack(replacement)).value).toEqual(pack(replacement));
  });
});
