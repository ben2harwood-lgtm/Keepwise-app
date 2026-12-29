/**
 * Astra roll-100 (29 Dec) on household sharing: a recovery code after a key change (Q01 J01-2, Q02 J01-6, Q03 J01-6),
 * a replaced code left on screen (Q01 J01-8), and a sync that called two plans the same with a change still unsent
 * (Q02 J01-7, Q03 J01-7). Each test fails on 2605cfa61.
 */
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import { MARKS_SLICE, SLICE, addPerson, splitHousehold, startMap, type HouseholdMap } from "../../lib/household/state";
import { readMember, updateMember, updateMemberHeld } from "../../lib/member/browser";
import { getMemberSchema } from "../../lib/member/content";
import {
  STOP_MARK, contents, loadDevice, makeRecoveryCode, makeRecoveryCodeAt, peekNow, readContents, startHousehold, syncNow, type Member, type SyncStatus,
} from "../../lib/sync/client";
import { codeStillShown, type ShownCode } from "../../components/sync/SharingApp";
import { openRecord, sealRecord } from "../../lib/sync/crypto";
import { readSyncRequest, type SyncRequest } from "../../lib/sync/server";

vi.mock("../../lib/sync/held", () => ({ sharingHeld: () => false }));

const schema = { ...getMemberSchema(), sliceReaders };
const day = "2026-12-29";
const first = startMap({ adults: [], children: ["11-12"], older: [] }, day);

/** Web Locks as the browser gives them: one holder per name, the rest wait in turn. */
function fakeLocks() {
  const queue = new Map<string, Promise<unknown>>();
  const request = (name: string, options: unknown, callback?: () => unknown) => {
    const work = (typeof options === "function" ? options : callback) as () => unknown;
    const run = (queue.get(name) ?? Promise.resolve()).then(async () => await work());
    queue.set(name, run.catch(() => undefined));
    return run;
  };
  return { request };
}

let locks: ReturnType<typeof fakeLocks>;
let data: Map<string, string>;
const api = vi.fn<(request: SyncRequest) => Response>();
beforeEach(() => {
  locks = fakeLocks(); data = new Map();
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.stubGlobal("navigator", { locks });
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => { data.set(key, value); },
      removeItem: (key: string) => { data.delete(key); },
    },
    dispatchEvent: () => true,
  });
  api.mockReset().mockImplementation(({ action }) => { throw new Error(`Unexpected ${action}`); });
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    const request = readSyncRequest(JSON.parse(String(init.body)));
    if (!request) throw new Error("Invalid sync request");
    return api(request);
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

const pack = (plan: HouseholdMap) => { const [map, marks] = splitHousehold(plan); return { map, marks }; };
const asMember = (plan: HouseholdMap) => (m: ReturnType<typeof readMember>) => ({ ...m, version: 2 as const, slices: { [SLICE]: pack(plan).map, [MARKS_SLICE]: pack(plan).marks } });
const save = (plan: HouseholdMap) => updateMember(schema, asMember(plan));
const plan = (): HouseholdMap => {
  const member = readMember(schema);
  if (member.version !== 2) throw new Error("Expected slices");
  return { ...(member.slices[SLICE] as HouseholdMap), marks: (member.slices[MARKS_SLICE] as { marks: HouseholdMap["marks"] } | undefined)?.marks ?? {} };
};
const actions = () => api.mock.calls.map(([request]) => request.action);

async function started() {
  await save(first);
  api.mockReturnValueOnce(Response.json({ ok: true }));
  await startHousehold(schema, false);
  const created = api.mock.lastCall![0];
  if (created.action !== "create") throw new Error("Expected create");
  const { household, device, publicKey, iv, ct, wrapped } = created;
  const owner: Member = { id: device, publicKey, status: "active", mine: true, adult: "A", adultId: "a".repeat(32), joined: day };
  const state = { status: "active", household, epoch: 1, version: 1, iv, ciphertext: ct, wrapped, keyEpoch: 1, hasRecovery: false, rotate: false,
    devices: [owner], links: {}, recoveryRev: 0 };
  const me = (await loadDevice())!;
  const base: HouseholdMap = { ...me.base!.map, marks: me.base!.marks.marks } as HouseholdMap;
  const roster = [{ d: device, k: publicKey }];
  /** The record another adult wrote, as the server's answer to the next "state". */
  const remote = async (next: HouseholdMap, version = 2, gone: string[] = [], list = roster) => {
    const sealed = await sealRecord(me.key!, contents(pack(next), list, gone), { household, epoch: 1, version });
    return { ...state, version, iv: sealed.iv, ciphertext: sealed.ct };
  };
  const opened = async (request: SyncRequest, version: number) => {
    if (request.action !== "put") throw new Error("Expected put");
    return readContents(await openRecord(me.key!, request, { household, epoch: 1, version }))!;
  };
  api.mockClear();
  return { state, base, remote, device, owner, roster, opened };
}

describe("Q01 J01-2, Q02 J01-6, Q03 J01-6: a recovery code made after a key change", () => {
  it("is made only over the revision the key change left, so a code another adult made meanwhile is never replaced", async () => {
    const { state, device } = await started();
    // Someone left, so the key changes first. The household had a code at revision 2; the key change ends it (3).
    const before = { ...state, rotate: true, hasRecovery: true, recoveryRev: 2 };
    api.mockReturnValueOnce(Response.json(before)).mockReturnValueOnce(Response.json({ ok: true, version: 2 }));
    let after: Record<string, unknown> | null = null;
    api.mockImplementationOnce(() => {
      const turned = api.mock.calls[1][0];
      if (turned.action !== "rotate") throw new Error("Expected rotate");
      // Another adult made a code (revision 4) before this browser read the state again.
      after = { ...state, epoch: 2, keyEpoch: 2, version: 2, wrapped: (turned.wraps as Record<string, unknown>)[device], iv: turned.iv, ciphertext: turned.ct,
        hasRecovery: true, recoveryRev: 4 };
      return Response.json(after);
    });
    api.mockReturnValueOnce(Response.json({ ok: false, reason: "recovery_changed", recoveryRev: 4 }));
    await expect(makeRecoveryCode(2)).rejects.toThrow("recovery_changed");
    expect(after).not.toBeNull();
    expect(actions()).toEqual(["state", "rotate", "state", "set-recovery"]);
    // Pinned to the revision the key change left (3), not the one read afterwards (4).
    expect(api.mock.lastCall![0]).toMatchObject({ action: "set-recovery", recoveryRev: 3 });
  });

  it("nothing is changed when the code the adult was shown had already changed before the key change", async () => {
    const { state } = await started();
    api.mockReturnValueOnce(Response.json({ ...state, rotate: true, hasRecovery: true, recoveryRev: 5 }));
    await expect(makeRecoveryCode(2)).rejects.toThrow("recovery_changed");
    expect(actions()).toEqual(["state"]);
  });

  it("reports the revision the new code has", async () => {
    const { state } = await started();
    api.mockReturnValueOnce(Response.json({ ...state, recoveryRev: 1, hasRecovery: true })).mockReturnValueOnce(Response.json({ ok: true, recoveryRev: 2 }));
    await expect(makeRecoveryCodeAt(1)).resolves.toMatchObject({ rev: 2 });
  });
});

describe("Q01 J01-8: a replaced recovery code leaves the screen", () => {
  const shown: ShownCode = { code: "ABCDE-FGHJK", rev: 3, at: "2026-12-29T10:00:00.000Z" };
  const status = (rest: Record<string, unknown>) => ({ kind: "synced", checkedAt: "2026-12-29T10:00:05.000Z", hasRecovery: true, recoveryRev: 3, ...rest }) as unknown as SyncStatus;
  it("stays while the household still has that revision", () => expect(codeStillShown(shown, status({}))).toBe(true));
  it("goes once a later check shows another revision or no code", () => {
    expect(codeStillShown(shown, status({ recoveryRev: 4 }))).toBe(false);
    expect(codeStillShown(shown, status({ hasRecovery: false, recoveryRev: 4 }))).toBe(false);
  });
  it("a check from before the code was made says nothing about it", () => {
    expect(codeStillShown(shown, status({ recoveryRev: 2, checkedAt: "2026-12-29T09:59:59.000Z" }))).toBe(true);
  });
});

describe("Q02 J01-7, Q03 J01-7: a change saved while the sync ran", () => {
  it("is reported as still to send, never as both plans the same", async () => {
    const { state, base } = await started();
    const mine = addPerson(base, "child", day, "5-10");
    await save(mine);
    api.mockReturnValueOnce(Response.json(state)).mockImplementationOnce(() => {
      // Saved in another tab while the send was on its way: the server takes the earlier plan.
      updateMemberHeld(schema, asMember(addPerson(plan(), "child", day, "11-12")));
      return Response.json({ ok: true, version: 2 });
    });
    const result = await syncNow(schema);
    expect(result).toMatchObject({ kind: "synced", unsent: true });
    expect(plan().people.filter((p) => p.role === "child")).toHaveLength(3);
  });

  it("an ordinary sync with nothing saved meanwhile says the plans are the same", async () => {
    const { state, base } = await started();
    await save(addPerson(base, "child", day, "5-10"));
    api.mockReturnValueOnce(Response.json(state)).mockReturnValueOnce(Response.json({ ok: true, version: 2 }));
    expect(await syncNow(schema)).toMatchObject({ kind: "synced", unsent: false });
  });
});

describe("Q02 J01-4: two looks at once", () => {
  it("never shows the older record once another tab has read a newer one", async () => {
    const { base, remote } = await started();
    const older = addPerson(base, "child", day, "5-10");
    const newer = addPerson(older, "child", day, "11-12");
    const v2 = await remote(older, 2); const v3 = await remote(newer, 3);
    api.mockImplementationOnce((async () => {
      // While this look waits for its answer, another tab looks, gets version 3 and records it.
      api.mockReturnValueOnce(Response.json(v3));
      await peekNow();
      return Response.json(v2);
    }) as never);
    api.mockReturnValueOnce(Response.json(v3));
    const seen = await peekNow();
    if (seen.kind !== "synced") throw new Error("Expected synced");
    expect(seen.map.people.filter((p) => p.role === "child")).toHaveLength(3);
    expect(actions()).toEqual(["state", "state", "state"]);
  });
});

describe("roll-109 Q01 J01-19: sharing stopped during the last read of this browser's record", () => {
  it("the plan is never returned once another tab stopped sharing while the record was read", async () => {
    const { state } = await started();
    const real = IDBObjectStore.prototype.get;
    let reads = 0; let stopAt = Infinity;
    const spy = vi.spyOn(IDBObjectStore.prototype, "get").mockImplementation(function (this: IDBObjectStore, key: IDBValidKey | IDBKeyRange) {
      reads += 1;
      // Another tab stops sharing while this read is under way.
      if (reads === stopAt) data.set(STOP_MARK, "stopped in another tab");
      return real.call(this, key);
    });
    try {
      api.mockReturnValueOnce(Response.json(state));
      await expect(peekNow()).resolves.toMatchObject({ kind: "synced" });
      // The same look again, with the stop landing during its last read.
      stopAt = reads * 2;
      api.mockReturnValueOnce(Response.json(state));
      await expect(peekNow()).rejects.toThrow("cleared_here");
    } finally { spy.mockRestore(); }
  });
});
