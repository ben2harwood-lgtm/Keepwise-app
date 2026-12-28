// What one tab does with a plan that another tab has changed since (Astra roll-44 Q06 J01-1, J01-3, J01-4).
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import { MemberCleared, readBackupInTurn, readMember, updateMember } from "../../lib/member/browser";
import { getMemberSchema } from "../../lib/member/content";
import type { MemberState } from "../../lib/member/state";
import { MARKS_SLICE, SLICE, addPerson, markDone, splitHousehold, startMap, type HouseholdMap } from "../../lib/household/state";

const schema = { ...getMemberSchema(), sliceReaders };
const today = "2026-12-28";
const plan = startMap({ adults: [], children: ["11-12"], older: [] }, today);
const withMap = (map: HouseholdMap) => (member: MemberState): MemberState => {
  if (member.version !== 2) throw new Error("Expected the household record");
  const [stored, marks] = splitHousehold(map);
  return { ...member, slices: { ...member.slices, [SLICE]: stored, ...(marks ? { [MARKS_SLICE]: marks } : {}) } };
};
const store = new Map<string, string>();
/** Runs when a tab's turn at the household lock comes, before its work. */
let before = () => {};
beforeEach(() => {
  store.clear(); before = () => {};
  vi.stubGlobal("window", Object.assign(new EventTarget(), { localStorage: {
    getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); }, removeItem: (key: string) => { store.delete(key); } } }));
  vi.stubGlobal("navigator", { locks: { request: async (_: string, ...rest: unknown[]) => { const first = before; before = () => {}; first(); return (rest.at(-1) as (lock: object) => unknown)({}); } } });
});
afterEach(() => { vi.unstubAllGlobals(); });
const seed = async () => { await updateMember(schema, withMap(plan)); return readMember(schema); };

it("refuses a tick made on a map another tab has changed, and keeps that tab's map", async () => {
  const seen = await seed();
  const theirs = addPerson(plan, "child", today, "5-10");
  await updateMember(schema, withMap(theirs));
  const now = JSON.stringify(readMember(schema));
  const ticked = splitHousehold(markDone(plan, "codeword", 1, today))[1];
  await expect(updateMember(schema, (member) => ({ ...member, slices: { ...(member as { slices: object }).slices, [MARKS_SLICE]: ticked } }) as MemberState, seen)).rejects.toBeInstanceOf(MemberCleared);
  expect(JSON.stringify(readMember(schema))).toBe(now);
  // On the map as it is now, the same tick saves.
  await updateMember(schema, withMap(markDone(theirs, "codeword", 1, today)), readMember(schema));
  expect(JSON.stringify(readMember(schema))).not.toBe(now);
});

it("reads a download in its turn, so it holds the plan as the tab before it left it", async () => {
  await seed();
  const theirs = addPerson(plan, "child", today, "5-10");
  let changed = "";
  before = () => {
    const [stored] = splitHousehold(theirs);
    for (const [key, value] of store) if (value.includes(SLICE)) {
      const record = JSON.parse(value); (record.slices ?? record)[SLICE] = stored; changed = JSON.stringify(record); store.set(key, changed);
    }
  };
  const backup = await readBackupInTurn(schema);
  expect(changed).not.toBe("");
  expect(JSON.stringify(backup)).toContain(JSON.stringify(splitHousehold(theirs)[0].people));
});
