/**
 * Astra roll-100 Q03 J01-2 (29 Dec): clearing the household plan never deletes programme progress another tab saved
 * after the adult chose to clear. What the page showed is kept from the moment the adult confirmed, before the wait
 * for the sharing record, and the save is checked against that.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import { readMember, updateMember } from "../../lib/member/browser";
import { getMemberSchema } from "../../lib/member/content";
import type { MemberState } from "../../lib/member/state";
import { MARKS_SLICE, SLICE, splitHousehold, startMap, type HouseholdMap } from "../../lib/household/state";
import { EMPTY, PROGRAMMES_SLICE, start } from "../../lib/programmes/state";
import { clearAlone } from "../../lib/household/clear-alone";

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

describe("Q03 J01-2: progress saved while the clear waited", () => {
  it("is kept: the clear is checked against what the page showed when the adult confirmed", async () => {
    await updateMember(schema, withMap(plan));
    let shown: MemberState = readMember(schema);
    const saved: Array<MemberState | null> = [];
    const outcome = await clearAlone({
      snapshot: () => shown,
      currentAccount: () => null,
      markClearedHere: async () => {
        // Another tab starts a programme meanwhile, and its storage event refreshes what this page shows.
        await updateMember(schema, startFor(plan, "p2"));
        shown = readMember(schema);
        return "private";
      },
      save: (seen) => {
        saved.push(seen);
        try { const done = updateMember(schema, clearMap, seen ?? undefined); return Promise.resolve(done).then(() => true, () => false); }
        catch { return false; }
      },
    });
    expect(outcome).toBe("not-saved");
    expect(saved[0]).not.toBe(shown);
    expect(slicesOf(readMember(schema))[PROGRAMMES_SLICE]).toBeDefined();
    expect(slicesOf(readMember(schema))[SLICE]).toBeDefined();
  });

  it("clears as before when nothing changed meanwhile", async () => {
    await updateMember(schema, withMap(plan));
    const shown = readMember(schema);
    const outcome = await clearAlone({ snapshot: () => shown, currentAccount: () => null, markClearedHere: async () => "private",
      save: (seen) => Promise.resolve(updateMember(schema, clearMap, seen ?? undefined)).then(() => true, () => false) });
    expect(outcome).toBe("saved");
    expect(slicesOf(readMember(schema))[SLICE]).toBeUndefined();
  });

  it("nothing is cleared when the sharing record couldn't be checked, or another adult signed in", async () => {
    const save = vi.fn(() => true);
    expect(await clearAlone({ snapshot: () => null, currentAccount: () => null, markClearedHere: async () => "unknown", save })).toBe("unknown");
    let who = "a";
    expect(await clearAlone({ snapshot: () => null, currentAccount: () => who, markClearedHere: async () => { who = "b"; return "private"; }, save })).toBe("other-account");
    expect(save).not.toHaveBeenCalled();
  });
});
