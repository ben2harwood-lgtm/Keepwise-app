/**
 * Astra roll-93 (29 Dec) on household sharing: Q01 (the server and the database) and Q02 (the browser side, saving and
 * two tabs at once). Each test is one finding that was fixed.
 */
import { IDBFactory } from "fake-indexeddb";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import { MARKS_SLICE, SLICE, addPerson, removePerson, splitHousehold, startMap, updatePerson, type HouseholdMap } from "../../lib/household/state";
import { HOUSEHOLD_LOCK } from "../../lib/household/lock";
import { readMember, updateMember, updateMemberHeld } from "../../lib/member/browser";
import { getMemberSchema } from "../../lib/member/content";
import {
  STOP_MARK, approveDevice, contents, goneAfter, loadDevice, makeRecoveryCode, peekNow, readContents, startHousehold, syncNow, type Member,
} from "../../lib/sync/client";
import { mergeHousehold } from "../../lib/sync/merge";
import { openRecord, sealRecord } from "../../lib/sync/crypto";
import { handleSync, readSyncRequest, type SyncRequest } from "../../lib/sync/server";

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

describe("Q02 J01-1: a child another adult removed never comes back after a lost answer", () => {
  const base = pack(first);
  const added = addPerson(first, "child", day, "5-10");
  const x = added.people.at(-1)!;

  it("the merge drops a person only this browser holds once their tag is on the removed list", () => {
    expect(mergeHousehold(base, pack(added), base, pack(added)).value.map.people.map(({ k }) => k)).toContain(x.k);
    expect(mergeHousehold(base, pack(added), base, pack(added), new Set([x.k!])).value.map.people.map(({ k }) => k)).not.toContain(x.k);
    // A person this browser added that nobody removed is still sent.
    expect(mergeHousehold(base, pack(added), base, null, new Set(["zzzzzzzz"])).value.map.people.map(({ k }) => k)).toContain(x.k);
  });

  it("a removal adds the person's tag to the list sent with it; people already missing were listed by whoever removed them", () => {
    expect(goneAfter([], [pack(added)], base)).toEqual([x.k]);
    expect(goneAfter(["aaaaaaaa"], [base], base)).toEqual(["aaaaaaaa"]);
    expect(readContents(contents(base, [{ d: crypto.randomUUID(), k: "A".repeat(123) + "=" }], ["bad tag"]))).toBeNull();
  });

  it("end to end: the send landed, its answer was lost, the other adult removed the child, and the child stays removed", async () => {
    const { state, base: shared, remote } = await started();
    const mine = addPerson(shared, "child", day, "5-10");
    const child = mine.people.at(-1)!;
    await save(mine);
    // The upload lands on the server as version 2, but the answer never arrives.
    api.mockReturnValueOnce(Response.json(state)).mockReturnValueOnce(Response.json({}, { status: 503 }));
    await expect(syncNow(schema)).rejects.toThrow();
    // The other adult received the child (version 2) and removed them (version 3), listing their tag.
    api.mockReset().mockReturnValueOnce(Response.json(await remote(shared, 3, [child.k!])));
    await expect(syncNow(schema)).resolves.toMatchObject({ kind: "synced" });
    expect(actions()).toEqual(["state"]);
    expect(plan().people.map(({ k }) => k)).not.toContain(child.k);
  });

  it("removing a child here sends their tag with the record", async () => {
    const { state, base: shared, opened } = await started();
    const withChild = addPerson(shared, "child", day, "5-10");
    const child = withChild.people.at(-1)!;
    // Both sides hold the child first.
    api.mockReturnValueOnce(Response.json(state)).mockReturnValueOnce(Response.json({ ok: true, version: 2 }));
    await save(withChild);
    await syncNow(schema);
    await save(removePerson(plan(), child.id));
    const { remote } = { remote: async () => {
      const me = (await loadDevice())!;
      const sealed = await sealRecord(me.key!, contents(me.base!, [{ d: me.device, k: me.publicKey }]), { household: me.household, epoch: 1, version: 2 });
      return { ...state, version: 2, iv: sealed.iv, ciphertext: sealed.ct };
    } };
    api.mockReset().mockReturnValueOnce(Response.json(await remote())).mockReturnValueOnce(Response.json({ ok: true, version: 3 }));
    await syncNow(schema);
    expect((await opened(api.mock.lastCall![0], 3)).gone).toEqual([child.k]);
  });
});

describe("Q02 J01-2: a second merge with a change saved meanwhile tells the adult when it kept the other version", () => {
  it("carries the second merge's notice to the result", async () => {
    const { base, remote } = await started();
    api.mockReturnValueOnce(Response.json(await remote(updatePerson(base, "p2", { devices: ["iphone"] }))));
    // Another tab holds the household lock and saves a different change to the same child once it is let go.
    let release!: () => void;
    const otherTab = locks.request(HOUSEHOLD_LOCK, {}, async () => {
      await new Promise<void>((resolve) => { release = resolve; });
      updateMemberHeld(schema, asMember(updatePerson(plan(), "p2", { devices: ["android-phone"] })));
    });
    const sync = syncNow(schema);
    await new Promise((resolve) => setTimeout(resolve, 100));
    release(); await otherTab;
    const result = await sync;
    expect(result).toMatchObject({ kind: "synced" });
    expect(result.kind === "synced" && result.notices).toContain("person-kept-theirs");
  });
});

describe("Q02 J01-3: no sharing without Web Locks", () => {
  it("refuses to start or sync, before anything is sent or written", async () => {
    await save(first);
    vi.stubGlobal("navigator", {});
    const before = JSON.stringify([...data]);
    await expect(startHousehold(schema, false)).rejects.toThrow("no_locks");
    await expect(syncNow(schema)).rejects.toThrow("no_locks");
    expect(api).not.toHaveBeenCalled();
    expect(JSON.stringify([...data])).toBe(before);
  });
});

describe("Q02 J01-4: the newest version this browser opened is remembered", () => {
  it("after looking at version 3, an older version 2 is refused", async () => {
    const { base, remote } = await started();
    api.mockReturnValueOnce(Response.json(await remote(base, 3)));
    await expect(peekNow()).resolves.toMatchObject({ kind: "synced" });
    expect((await loadDevice())!.version).toBe(3);
    api.mockReturnValueOnce(Response.json(await remote(base, 2)));
    await expect(syncNow(schema)).rejects.toThrow("rollback");
  });
});

describe("Q02 J01-5: every path checks this browser is on the encrypted roster", () => {
  it("peekNow shows nothing, and approval sends nothing, when the record leaves this browser out", async () => {
    const { base, remote, owner } = await started();
    const stranger = [{ d: crypto.randomUUID(), k: owner.publicKey.replace(/^./, (c) => (c === "A" ? "B" : "A")) }];
    const record = await remote(base, 2, [], stranger);
    api.mockReturnValueOnce(Response.json(record));
    await expect(peekNow()).rejects.toThrow("not_on_roster");
    const pending: Member = { ...owner, id: crypto.randomUUID(), status: "pending", mine: false };
    // The server leaves this browser out of its list too, so no rogue browser is seen.
    api.mockReset().mockReturnValue(Response.json({ ...record, devices: [pending] }));
    await expect(approveDevice(pending)).rejects.toThrow("not_on_roster");
    expect(actions()).not.toContain("approve");
  });
});

describe("Q01 J01-2 and Q02 J01-7: a new recovery code", () => {
  it("is made only over the revision the adult was shown, and a code changed elsewhere is never replaced", async () => {
    const { state } = await started();
    api.mockReturnValueOnce(Response.json({ ...state, recoveryRev: 4 })).mockReturnValueOnce(Response.json({ ok: false, reason: "recovery_changed", recoveryRev: 4 }));
    await expect(makeRecoveryCode(3)).rejects.toThrow("recovery_changed");
    const sent = api.mock.lastCall![0];
    expect(sent).toMatchObject({ action: "set-recovery", recoveryRev: 3 });
    expect(actions().filter((a) => a === "set-recovery")).toHaveLength(1);
  });

  it("is never sent once sharing stopped while it was being made", async () => {
    const { state } = await started();
    api.mockImplementationOnce(() => { data.set(STOP_MARK, "stopped in another tab"); return Response.json(state); });
    await expect(makeRecoveryCode(0)).rejects.toThrow();
    expect(actions()).not.toContain("set-recovery");
  });

  it("the server passes the revision on and refuses a request without one", async () => {
    const device = crypto.randomUUID();
    const recovery = { v: 1, salt: "A".repeat(43) + "=", iv: "A".repeat(16), ct: "A".repeat(64) };
    const body = { action: "set-recovery", device, epoch: 1, recoveryRev: 2, recovery, recoveryCheck: "a".repeat(64) };
    expect(readSyncRequest(body)).not.toBeNull();
    const { recoveryRev: _r, ...without } = body;
    expect(readSyncRequest(without)).toBeNull();
    expect(readSyncRequest({ ...body, recoveryRev: -1 })).toBeNull();
    const rpc = vi.fn(async () => ({ data: { ok: true, recoveryRev: 3 }, error: null }));
    await handleSync({ rpc } as never, "user", readSyncRequest(body)!, true);
    expect(rpc).toHaveBeenCalledWith("kwsync_set_recovery", expect.objectContaining({ p_recovery_rev: 2 }));
    const sql = readFileSync("supabase/migrations/kwsync_recovery_revision.sql", "utf8");
    expect(sql).toContain("'reason', 'recovery_changed'");
    expect(readFileSync("scripts/local-stack/config.mjs", "utf8")).toContain("kwsync_recovery_revision.sql");
  });
});

describe("Q01 J01-7: the pause alone suspends sharing", () => {
  it("is never live while SYNC_PAUSED=1, whatever the launch list says, and anyone can still leave", async () => {
    const { syncLive, syncPaused } = await import("../../lib/sync/switch");
    expect(syncLive("1", "r1", undefined, "1")).toBe(false);
    expect(syncPaused("1", "1", "r1", undefined)).toBe(true);
    expect(syncPaused("1", "1", "r0", undefined)).toBe(false);
  });
});
