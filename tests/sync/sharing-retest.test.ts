import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import {
  MARKS_SLICE, SLICE, addPerson, markDone, removePerson, splitHousehold, startMap, updatePerson, type HouseholdMap,
} from "../../lib/household/state";
import { storeHousehold } from "../../lib/household/store";
import { readMember, updateMember } from "../../lib/member/browser";
import { getMemberSchema } from "../../lib/member/content";
import { PROGRAMMES_SLICE } from "../../lib/programmes/state";
import {
  approveDevice, codeFor, confirmJoin, contents, joinHousehold, loadDevice, markClearedHere,
  peekNow, readContents, setViewer, startHousehold, syncNow, updateDevice, type Member,
} from "../../lib/sync/client";
import { openRecord, sealRecord } from "../../lib/sync/crypto";
import { readSyncRequest, type SyncRequest } from "../../lib/sync/server";

const schema = { ...getMemberSchema(), sliceReaders };
const day = "2026-12-09";
// A plan from before anyone on it had a tag (startMap now gives the adult who makes it one).
const started = startMap({ adults: [], children: ["11-12"], older: [] }, day);
const original: typeof started = { ...started, people: started.people.map(person => { const { k: _, ...rest } = person; return rest; }) };

// Switch only between completed client calls. Each browser keeps its own keys and member record.
function browser() {
  const db = new IDBFactory();
  const data = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
  return () => {
    vi.stubGlobal("indexedDB", db);
    vi.stubGlobal("window", { localStorage, dispatchEvent: () => true });
  };
}

const api = vi.fn<(request: SyncRequest) => Response>();
beforeEach(() => {
  api.mockReset().mockImplementation(({ action }) => { throw new Error(`Unexpected ${action}`); });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    expect(url).toBe("/api/sync");
    const request = readSyncRequest(JSON.parse(String(init.body)));
    if (!request) throw new Error("Invalid sync request");
    return api(request);
  });
});
afterEach(() => { vi.unstubAllGlobals(); });

function pack(plan: HouseholdMap) {
  const [map, marks] = splitHousehold(plan);
  return { map, marks };
}

function save(plan: HouseholdMap, withProgress = false) {
  const { map, marks } = pack(plan);
  const run = { p: "new-device", who: "p2", pick: "iphone", on: day, done: { account: day } };
  updateMember(schema, (m) => ({ ...m, version: 2, slices: {
    [SLICE]: map, [MARKS_SLICE]: marks,
    ...(withProgress && { [PROGRAMMES_SLICE]: { version: 1, runs: [run] } }),
  } }));
}

function slices() {
  const member = readMember(schema);
  if (member.version !== 2) throw new Error("Expected member slices");
  return member.slices;
}

async function start() {
  const useOwner = browser();
  useOwner();
  save(original);
  api.mockReturnValueOnce(Response.json({ ok: true }));
  await startHousehold(schema, false);
  const created = api.mock.lastCall![0];
  if (created.action !== "create") throw new Error("Expected create");
  const { household, device, publicKey, iv, ct, wrapped } = created;
  const owner: Member = { id: device, publicKey, status: "active", mine: true, adult: "A", adultId: "a".repeat(32), joined: day };
  const state = {
    status: "active", household, epoch: 1, version: 1, iv, ciphertext: ct, wrapped, keyEpoch: 1,
    hasRecovery: false, rotate: false, devices: [owner], links: {},
  };
  const me = (await loadDevice())!;
  const plan = { ...me.base!.map, marks: me.base!.marks.marks };
  const roster = [{ d: device, k: publicKey }];
  const key = me.key!;

  // Another device has saved version 2. Return the decrypted version 3 sent by this browser.
  async function mergeWith(remote: HouseholdMap) {
    const ctx = { household, epoch: 1, version: 2 };
    const sealed = await sealRecord(key, contents(pack(remote), roster), ctx);
    api.mockReturnValueOnce(Response.json({ ...state, ...ctx, iv: sealed.iv, ciphertext: sealed.ct }))
      .mockReturnValueOnce(Response.json({ ok: true, version: 3 }));
    await expect(syncNow(schema)).resolves.toMatchObject({ kind: "synced", notices: [] });
    const put = api.mock.lastCall![0];
    if (put.action !== "put") throw new Error("Expected merged record");
    expect(put).toMatchObject({ device, epoch: 1, base: 2 });
    return openRecord(key, put, { ...ctx, version: 3 });
  }

  return { useOwner, state, device, plan, roster, key, mergeWith };
}

it("keeps the local edit and old base across a failed upload, then retries the edit", async () => {
  const { state, plan, key, roster } = await start();
  const edited = markDone(plan, "checks:p2", 1, day);
  save(edited);
  api.mockReturnValueOnce(Response.json(state)).mockReturnValueOnce(Response.json({}, { status: 503 }));
  await expect(syncNow(schema)).rejects.toThrow("sync_unavailable");
  expect(api.mock.lastCall![0]).toMatchObject({ action: "put", base: 1 });
  expect(await loadDevice()).toMatchObject({ version: 1, base: pack(plan), sent: pack(edited) });
  expect(readMember(schema)).toMatchObject({ slices: { [SLICE]: pack(edited).map, [MARKS_SLICE]: pack(edited).marks } });

  api.mockReturnValueOnce(Response.json(state)).mockReturnValueOnce(Response.json({ ok: true, version: 2 }));
  await expect(syncNow(schema)).resolves.toMatchObject({ kind: "synced" });
  const put = api.mock.lastCall![0];
  if (put.action !== "put") throw new Error("Expected retry upload");
  expect(await openRecord(key, put, { household: state.household, epoch: 1, version: 2 })).toEqual(contents(pack(edited), roster));
  expect(await loadDevice()).toMatchObject({ version: 2, base: pack(edited), sent: null, pending: null });
});

it("matches a legacy child across different edits and writes one tagged identity back", async () => {
  const { device, roster, mergeWith } = await start();
  // Restore the pre-tag base. One browser checks the child, the other adds a phone.
  expect(original.people.every((person) => person.k === undefined)).toBe(true);
  await updateDevice(device, { base: pack(original) });
  save(markDone(original, "checks:p2", 1, day));
  const remote = updatePerson(original, "p2", { devices: ["iphone"] });
  const opened = readContents(await mergeWith(remote));
  expect(opened).toMatchObject({ household: pack(markDone(remote, "checks:p2", 1, day)), roster });
  const upgraded = opened!.household;
  expect(upgraded.map.people.map(({ k }) => k)).toEqual([expect.any(String), expect.any(String)]);
  expect(upgraded.map.people[0].k).not.toBe(upgraded.map.people[1].k);
  expect(slices()[SLICE]).toEqual(upgraded.map);
  expect(slices()[MARKS_SLICE]).toEqual(upgraded.marks);
  expect((await loadDevice())?.base).toEqual(upgraded);
});

it("drops the old child's checks, log and progress when a same-age replacement reuses p2", async () => {
  const { plan, roster, mergeWith } = await start();
  const mine = markDone(markDone(plan, "checks:p2", 1, day), "router", 1, day);
  save(mine, true);
  expect(slices()[PROGRAMMES_SLICE]).toBeDefined();
  const replacement = addPerson(removePerson(plan, "p2"), "child", day, "11-12");
  expect(replacement.people[1].id).toBe("p2");
  expect(replacement.people[1].k).not.toBe(plan.people[1].k);

  // An unrelated household check forces an upload. Inspect both sides of the merge.
  const expected = pack(markDone(replacement, "router", 1, day));
  expect(await mergeWith(replacement)).toEqual(contents(expected, roster));
  expect(slices()[SLICE]).toEqual(expected.map);
  expect(slices()[MARKS_SLICE]).toEqual(expected.marks);
  expect(slices()[PROGRAMMES_SLICE]).toBeUndefined();
});

it("clearing after an unanswered send blocks a retry even after a new private plan is made", async () => {
  const { state, plan } = await start();
  const edited = markDone(plan, "checks:p2", 1, day);
  save(edited, true);
  api.mockReturnValueOnce(Response.json(state)).mockImplementationOnce(() => { throw new TypeError("offline"); });
  await expect(syncNow(schema)).rejects.toThrow("offline");
  expect(api.mock.lastCall![0]).toMatchObject({ action: "put", base: 1 });
  expect((await loadDevice())?.sent).toEqual(pack(edited));

  api.mockClear();
  await expect(markClearedHere()).resolves.toBe("marked");
  updateMember(schema, (m) => m.version === 2 ? { ...m, slices: storeHousehold(m.slices, null) } : m);
  expect(slices()).toEqual({});
  expect(await loadDevice()).toMatchObject({ cleared: true, base: null, sent: null, pending: null });
  const fresh = startMap({ adults: [], children: ["5-10"], older: [] }, day);
  save(fresh);
  await expect(peekNow()).rejects.toThrow("cleared_here");
  await expect(syncNow(schema)).rejects.toThrow("cleared_here");
  expect(api).not.toHaveBeenCalled();
  expect(slices()[SLICE]).toEqual(pack(fresh).map);
});

it("a second device needs approval and matching digits before replacing its private plan", async () => {
  const { useOwner, state, plan, device } = await start();
  const useSecond = browser();
  useSecond();
  save(markDone(original, "checks:p2", 1, day), true);
  const before = slices();
  const id = crypto.randomUUID();
  const { household } = state;
  api.mockReturnValueOnce(Response.json({ household, device: id }));
  const code = await joinHousehold("x".repeat(43));
  const join = api.mock.lastCall![0];
  if (join.action !== "join") throw new Error("Expected join request");
  api.mockReturnValueOnce(Response.json({ status: "pending", household }));
  await expect(syncNow(schema)).resolves.toEqual({ kind: "pending", code });
  expect((await loadDevice())?.key).toBeUndefined();
  expect(slices()).toEqual(before);

  useOwner();
  const pending: Member = { ...state.devices[0], id, publicKey: join.publicKey, status: "pending" };
  expect(await codeFor(household, pending)).toBe(code);
  api.mockReturnValueOnce(Response.json({ ...state, devices: [...state.devices, pending] }))
    .mockReturnValueOnce(Response.json({ ok: true, version: 2 }));
  const check = await approveDevice(pending);
  expect(check).toMatch(/^\d{4} \d{4}$/);
  const approval = api.mock.lastCall![0];
  if (approval.action !== "approve") throw new Error("Expected approval");
  expect(approval).toMatchObject({ device, target: id, base: 1 });

  useSecond();
  const active = {
    ...state, version: 2, wrapped: approval.wrapped, iv: approval.iv, ciphertext: approval.ct,
    devices: [...state.devices, { ...pending, status: "active" }],
  };
  api.mockClear().mockImplementation(() => Response.json(active));
  await expect(syncNow(schema)).resolves.toEqual({ kind: "confirm", check });
  const wrong = (check[0] === "0" ? "1" : "0") + check.slice(1);
  await expect(confirmJoin(wrong)).rejects.toThrow("request_changed");
  expect((await loadDevice())?.key).toBeUndefined();
  expect(slices()).toEqual(before);

  await confirmJoin(check);
  await expect(setViewer(null)).rejects.toThrow("not_ready");
  await expect(syncNow(schema)).resolves.toMatchObject({ kind: "synced", device: id, viewerChosen: false });
  expect((await loadDevice())?.base).toEqual(pack(plan));
  expect(slices()[SLICE]).toEqual(pack(plan).map);
  expect(slices()[MARKS_SLICE]).toBeUndefined();
  expect(slices()[PROGRAMMES_SLICE]).toBeUndefined();
  await setViewer(null);
  expect(await loadDevice()).toMatchObject({ viewer: null, viewerChosen: true });
  expect(api.mock.calls.map(([request]) => request)).toEqual(Array(4).fill({ action: "state", device: id }));
});
