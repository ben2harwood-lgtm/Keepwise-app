/**
 * Astra roll-80 Q10 (29 Dec), household plan and Safari: a clear of the map never deletes programme progress saved
 * since the page read it (J01-2), a replacement child never inherits the previous child's selection (J01-3), and a
 * programme change queued while another tab replaced the map is refused, never saved for whoever has that id now (J01-4).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import { MemberCleared, readMember, updateMember } from "../../lib/member/browser";
import { getMemberSchema } from "../../lib/member/content";
import type { MemberState } from "../../lib/member/state";
import { MARKS_SLICE, SLICE, addPerson, removePerson, splitHousehold, startMap, type HouseholdMap } from "../../lib/household/state";
import { EMPTY, PROGRAMMES_SLICE, start } from "../../lib/programmes/state";
import { PROGRAMMES_SLICE as SLICE_NAME } from "../../lib/programmes/slice";

let account: { owner: string; expires: number } | null = null;
vi.mock("../../lib/household/browser-privacy", async (actual) => ({
  ...(await actual<typeof import("../../lib/household/browser-privacy")>()),
  checkMember: () => (account ? { ...account } : null),
}));

const schema = { ...getMemberSchema(), sliceReaders };
const today = "2026-12-29";
const plan = startMap({ adults: [], children: ["11-12"], older: [] }, today);
const store = new Map<string, string>();
beforeEach(() => {
  store.clear(); account = null;
  vi.stubGlobal("window", Object.assign(new EventTarget(), { localStorage: {
    getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); }, removeItem: (key: string) => { store.delete(key); } } }));
  vi.stubGlobal("navigator", { locks: { request: async (_: string, ...rest: unknown[]) => (rest.at(-1) as (lock: object) => unknown)({}) } });
});
afterEach(() => { vi.unstubAllGlobals(); });

const slicesOf = (member: MemberState) => { if (member.version !== 2) throw new Error("Expected slices"); return member.slices; };
const withMap = (map: HouseholdMap) => (member: MemberState): MemberState => {
  const [stored, marks] = splitHousehold(map);
  const slices = member.version === 2 ? member.slices : {};
  return { ...member, version: 2, slices: { ...slices, [SLICE]: stored, [MARKS_SLICE]: marks } } as MemberState;
};
/** Starts a programme for `who` on `map`, as Programmes does. */
const startFor = (map: HouseholdMap, who: "p2", id: "secondary-school" | "new-console" = "secondary-school") => (member: MemberState): MemberState => {
  const slices = { ...slicesOf(member) };
  const stored = (slices[PROGRAMMES_SLICE] as typeof EMPTY | undefined) ?? EMPTY;
  const runs = start(stored, map, id, who, id === "new-console" ? "switch" : undefined, today);
  if (runs === stored) throw new Error("Expected the programme to start");
  slices[PROGRAMMES_SLICE] = runs as never;
  return { ...member, slices } as MemberState;
};
/** Clears the map as the household page's Clear does (storeHousehold(slices, null)). */
const clearMap = (member: MemberState): MemberState => {
  const slices = { ...slicesOf(member) }; delete slices[SLICE]; delete slices[MARKS_SLICE]; delete slices[PROGRAMMES_SLICE];
  return { ...member, slices } as MemberState;
};

it("names the programme slice in one place", () => expect(SLICE_NAME).toBe(PROGRAMMES_SLICE));

describe("J01-4: a programme change made on a map another tab has since replaced", () => {
  it("is refused, and the replacement map's child gets nothing", async () => {
    await updateMember(schema, withMap(plan));
    const seen = readMember(schema);
    // Another tab restores a different household whose child is also p2.
    const other = startMap({ adults: [], children: ["5-10"], older: [] }, "2026-12-01");
    await updateMember(schema, withMap(other));
    const before = JSON.stringify(readMember(schema));
    await expect(updateMember(schema, startFor(plan, "p2"), seen)).rejects.toBeInstanceOf(MemberCleared);
    expect(JSON.stringify(readMember(schema))).toBe(before);
  });

  it("goes ahead on the same map, even after another tab saved progress of its own", async () => {
    await updateMember(schema, withMap(plan));
    const seen = readMember(schema);
    await updateMember(schema, startFor(plan, "p2"));
    // A second programme run for the same child, made from what is stored now: allowed.
    await expect(updateMember(schema, startFor(plan, "p2", "new-console"), seen)).resolves.toBeDefined();
    expect((slicesOf(readMember(schema))[PROGRAMMES_SLICE] as typeof EMPTY).runs).toHaveLength(2);
  });
});

describe("J01-2: clearing the map from the page", () => {
  it("never deletes programme progress another tab saved after the page read it", async () => {
    await updateMember(schema, withMap(plan));
    const seen = readMember(schema);
    // Another tab starts a programme: the map and its marks don't change.
    await updateMember(schema, startFor(plan, "p2"));
    await expect(updateMember(schema, clearMap, seen)).rejects.toBeInstanceOf(MemberCleared);
    expect(slicesOf(readMember(schema))[PROGRAMMES_SLICE]).toBeDefined();
    // Once the page has read it, the clear goes ahead and the progress goes with the map.
    await updateMember(schema, clearMap, readMember(schema));
    expect(slicesOf(readMember(schema))[PROGRAMMES_SLICE]).toBeUndefined();
    expect(slicesOf(readMember(schema))[SLICE]).toBeUndefined();
  });
});

describe("J01-3: a child removed and another added in the same tab", () => {
  it("never inherits the previous child's concern, step or linked person", async () => {
    account = { owner: "adult-a", expires: Date.now() + 60_000 };
    const { aimAtPerson, takePersonTarget, rememberConcern, setupConcern, selectionKey } = await import("../../lib/household/concern");
    const replaced = addPerson(removePerson(plan, "p2"), "child", today, "11-12");
    const [was, now] = [plan.people.find((p) => p.id === "p2")!, replaced.people.find((p) => p.id === "p2")!];
    // Same id, role and age band: only the tag tells them apart.
    expect([now.role, now.ageBand]).toEqual([was.role, was.ageBand]);
    expect(now.k).not.toBe(was.k);
    rememberConcern("apps", "p2", plan); aimAtPerson("p2", plan);
    expect(selectionKey(replaced)).not.toBe(selectionKey(plan));
    expect(setupConcern(replaced)).toBeNull();
    expect(takePersonTarget(replaced)).toBe("unknown");
  });
});
