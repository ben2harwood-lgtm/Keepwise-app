/**
 * A plan cleared in a browser that still shares is never merged or sent (Neon PR 58 round 2), and a stopped
 * browser's record can't be brought back by a request still in flight.
 */
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import { getMemberSchema } from "../../lib/member/content";
import { SLICE } from "../../lib/household/state";
import { addPerson, markDone, startMap as untaggedStart, splitHousehold, tagEveryone } from "../../lib/household/state";
// Shared plans always tag everyone (lib/sync/client.ts readContents), as startHousehold does.
const startMap = (...args: Parameters<typeof untaggedStart>) => { const m = untaggedStart(...args); return { ...m, people: tagEveryone(m).people }; };
import { importHouseholdKey, makeDeviceKeys, makeHouseholdKey, openRecord, sealRecord } from "../../lib/sync/crypto";

const store = new Map<string, string>();
const fakeWindow = {
  localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } },
  dispatchEvent: () => true, addEventListener: () => undefined, removeEventListener: () => undefined,
};
const schema = { ...getMemberSchema(), sliceReaders };
const map = startMap({ adults: ["partner"], children: [], older: [] }, "2026-12-09");
const [stored] = splitHousehold(map);
const record = (extra: Record<string, unknown> = {}) => ({
  household: "h1", device: "d1", privateKey: null, publicKey: "pk", epoch: 1, version: 1,
  base: { map: stored, marks: { version: 1, marks: {} } }, key: null, fp: "fp", viewer: null, details: 1, ...extra,
});
function putRecord(value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("keepwise-sync", 1);
    open.onupgradeneeded = () => { open.result.createObjectStore("device"); };
    open.onsuccess = () => {
      const tx = open.result.transaction("device", "readwrite"); tx.objectStore("device").put(value, "me");
      tx.oncomplete = () => { open.result.close(); resolve(); }; tx.onerror = () => reject(tx.error);
    };
  });
}
const fetchSpy = vi.fn(async (_url?: unknown, _init?: { body?: string }): Promise<Response> => { throw new Error("no network in this test"); });

beforeEach(() => {
  store.clear();
  vi.stubGlobal("window", fakeWindow);
  vi.stubGlobal("fetch", fetchSpy);
  fetchSpy.mockReset();
  fetchSpy.mockImplementation(async () => { throw new Error("no network in this test"); });
  // Sharing opens only with the notice wording approved (lib/sync/switch.ts), so every browser here has seen the list.
  vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "notice,sharing-details");
});
afterEach(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  await new Promise((r) => { const d = indexedDB.deleteDatabase("keepwise-sync"); d.onsuccess = r; d.onerror = r; });
});

describe("starting to share tells every window first (Astra, PR 76 round 6)", () => {
  it("notes 'starting' before the plan is read and the server asked, 'shared' once saved, and nothing on failure", async () => {
    const { startHousehold, sharingHint, SHARING_HINT } = await import("../../lib/sync/client");
    const { updateMember } = await import("../../lib/member/browser");
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: stored } }) as never);
    let seen: unknown = "unset";
    fetchSpy.mockImplementationOnce(async () => { seen = sharingHint(); return new Response("{}", { status: 503 }); });
    await expect(startHousehold(schema, false)).rejects.toThrow();
    expect(seen).toMatchObject({ state: "starting" });
    expect(store.has(SHARING_HINT)).toBe(false); // the start failed: other windows go back to local-only
    fetchSpy.mockImplementationOnce(async () => { seen = sharingHint(); return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } }); });
    await startHousehold(schema, false);
    expect(seen).toMatchObject({ state: "starting" });
    expect(sharingHint()).toMatchObject({ state: "shared" });
  });

  it("a start that never finished stops holding other windows; a stale 'shared' note with no record is forgotten", async () => {
    const { sharingHint, forgetStaleHint, SHARING_HINT, STALE_START_MS } = await import("../../lib/sync/client");
    store.set(SHARING_HINT, JSON.stringify({ state: "starting", at: Date.now() - STALE_START_MS - 1 }));
    expect(sharingHint()).toBeNull();
    store.set(SHARING_HINT, JSON.stringify({ state: "shared", at: 1000 }));
    forgetStaleHint(500); expect(sharingHint()).not.toBeNull(); // the read began before the note: keep it
    forgetStaleHint(2000); expect(sharingHint()).toBeNull();
  });

  it("a slow start keeps holding other windows while it waits; a start whose beats lapsed is undone, not finished (Astra, PR 76 round 7)", async () => {
    const { startHousehold, sharingHint, loadDevice, START_BEAT_MS, STALE_START_MS } = await import("../../lib/sync/client");
    const { updateMember } = await import("../../lib/member/browser");
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: stored } }) as never);
    const ok = () => new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } });
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
    try {
      // Slow but alive: the beats keep the note fresh past STALE_START_MS, and the start finishes.
      let release!: () => void; let asked!: () => void; const reached = new Promise<void>((r) => { asked = r; });
      fetchSpy.mockImplementationOnce(async () => { asked(); await new Promise<void>((r) => { release = r; }); return ok(); });
      const slow = startHousehold(schema, false);
      await reached;
      for (let t = 0; t <= STALE_START_MS + START_BEAT_MS; t += START_BEAT_MS) vi.advanceTimersByTime(START_BEAT_MS);
      expect(sharingHint()).toMatchObject({ state: "starting" });
      release(); await slow;
      expect(sharingHint()).toMatchObject({ state: "shared" });

      // Frozen: no beat for longer than STALE_START_MS, so other windows went back to local-only. The finished
      // request is taken down again and nothing is saved here.
      await new Promise((r) => { const d = indexedDB.deleteDatabase("keepwise-sync"); d.onsuccess = r; d.onerror = r; });
      store.clear(); updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: stored } }) as never);
      const bodies: string[] = [];
      let release2!: () => void; let asked2!: () => void; const reached2 = new Promise<void>((r) => { asked2 = r; });
      fetchSpy.mockImplementationOnce(async () => { asked2(); await new Promise<void>((r) => { release2 = r; }); return ok(); });
      fetchSpy.mockImplementationOnce(async (_u, init) => { bodies.push(String(init?.body)); return ok(); });
      const frozen = startHousehold(schema, false);
      await reached2;
      vi.setSystemTime(Date.now() + STALE_START_MS + 1);
      expect(sharingHint()).toBeNull();
      release2();
      await expect(frozen).rejects.toThrow("start_interrupted");
      expect(JSON.parse(bodies[0])).toMatchObject({ action: "leave", everywhere: false });
      expect(await loadDevice()).toBeFalsy();
      expect(sharingHint()).toBeNull();
    } finally { vi.useRealTimers(); }
  });

  it("a file can't replace the plan while another window is starting to share (Astra, PR 76 round 7)", async () => {
    const { isSharingHere, sharingState, SHARING_HINT } = await import("../../lib/sync/client");
    store.set(SHARING_HINT, JSON.stringify({ state: "starting", at: Date.now() }));
    await expect(sharingState()).resolves.toBe("shared");
    await expect(isSharingHere()).resolves.toBe(true);
    store.set(SHARING_HINT, JSON.stringify({ state: "shared", at: Date.now() })); // a "shares" note alone: the record decides
    await expect(isSharingHere()).resolves.toBe(false);
  });

  it("an adult can say they aren't on the map", async () => {
    const { loadDevice, setViewer } = await import("../../lib/sync/client");
    const { OUTSIDE_VIEWER } = await import("../../lib/household/state");
    await putRecord(record({ key: {}, viewerChosen: false }));
    await setViewer(OUTSIDE_VIEWER);
    expect(await loadDevice()).toMatchObject({ viewer: OUTSIDE_VIEWER, viewerChosen: true });
  });
});

describe("a plan cleared while this browser shares", () => {
  it("is never fetched, merged or sent, even after a new map is made here", async () => {
    const { loadDevice, syncNow } = await import("../../lib/sync/client");
    const { updateMember } = await import("../../lib/member/browser");
    await putRecord(record());
    updateMember(schema, (m) => ({ ...m, version: 2, slices: {} }) as never);
    await expect(syncNow(schema)).rejects.toThrow("cleared_here");
    expect((await loadDevice())?.cleared).toBe(true);
    // The first questions answered again: still refused, nothing fetched, so the old base never meets the new map.
    updateMember(schema, (m) => (m.version === 2 ? { ...m, slices: { [SLICE]: stored } } : m));
    await expect(syncNow(schema)).rejects.toThrow("cleared_here");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("leave on all my browsers always asks the server (account-wide), even with no record of this browser", async () => {
    const { stopSharing } = await import("../../lib/sync/client");
    fetchSpy.mockClear();
    fetchSpy.mockImplementationOnce(async () => new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } }));
    const result = await stopSharing(schema, true, false);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(fetchSpy.mock.calls[0][1]?.body))).toMatchObject({ action: "leave", everywhere: true });
    expect(result).toMatchObject({ server: "done", everywhere: true });
    // One browser alone with no record: nothing to ask, and nothing is claimed.
    fetchSpy.mockClear();
    expect((await stopSharing(schema, false, false)).server).toBe("not-needed");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("stop sharing clears the plan and programmes, and nothing can write the record back afterwards", async () => {
    const { loadDevice, setViewer, stopSharing } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    await putRecord(record());
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: stored, "household-programmes": { version: 1, runs: [] } } }) as never);
    const result = await stopSharing(schema, false, true);
    expect(result).toMatchObject({ local: "done", plan: "cleared", server: "failed", device: "d1" });
    const member = readMember(schema);
    expect(member.version === 2 && Object.keys(member.slices)).toEqual([]);
    // A late write (as from a sync that was in flight) is refused rather than recreating the keys.
    await expect(setViewer("p2")).rejects.toThrow("not_sharing");
    expect(await loadDevice()).toBeUndefined();
  });

  it("a sync that was waiting on the network when sharing stopped writes nothing afterwards", async () => {
    const { contents, loadDevice, stopSharing, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const base = { map: stored, marks: { version: 1 as const, marks: {} } };
    // Another adult added someone, so a sync that finished would write a different map here.
    const [theirs] = splitHousehold(addPerson(map, "adult", "2026-12-09"));
    const remote = { map: theirs, marks: { version: 1 as const, marks: {} } };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const sealed = await sealRecord(key, contents(remote, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
    await putRecord(record({ key, base, device, publicKey: keys.publicKey, privateKey: keys.privateKey }));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: stored } }) as never);
    let release: () => void = () => undefined;
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? "{}");
      if (body.action === "leave") throw new Error("offline");
      await new Promise<void>((r) => { release = r; });
      return new Response(JSON.stringify({ status: "active", household: "h1", epoch: 1, version: 2, iv: sealed.iv, ciphertext: sealed.ct,
        wrapped: null, keyEpoch: 1, hasRecovery: false, rotate: false, devices: [], links: {} }), { status: 200 });
    });
    const syncing = syncNow(schema);
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
    await stopSharing(schema, false, false);
    release();
    await expect(syncing).rejects.toThrow("not_sharing");
    const member = readMember(schema);
    expect(member.version === 2 && member.slices[SLICE]).toEqual(stored);
    expect(await loadDevice()).toBeUndefined();
  });

  it("keeps an edit saved here while a sync was sending", async () => {
    const { contents, loadDevice, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const { readHouseholdMap } = await import("../../lib/household/state");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} };
    const base = { map: stored, marks: empty };
    const [theirs] = splitHousehold(addPerson(map, "adult", "2026-12-09")); // another adult added someone
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const sealed = await sealRecord(key, contents({ map: theirs, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
    await putRecord(record({ key, base, device, publicKey: keys.publicKey, privateKey: keys.privateKey }));
    const setShared = (shared: string[]) => updateMember(schema, (m) => {
      const slices = m.version === 2 ? m.slices : {};
      const current = (slices[SLICE] ?? stored) as typeof stored;
      return { ...m, version: 2, slices: { ...slices, [SLICE]: { ...current, shared } } } as never;
    });
    setShared(["router"]); // edited here before the sync
    let release: () => void = () => undefined;
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? "{}");
      if (body.action === "put") {
        await new Promise<void>((r) => { release = r; });
        return new Response(JSON.stringify({ ok: true, version: 3 }), { status: 200 });
      }
      return new Response(JSON.stringify({ status: "active", household: "h1", epoch: 1, version: 2, iv: sealed.iv, ciphertext: sealed.ct,
        wrapped: null, keyEpoch: 1, hasRecovery: false, rotate: false, devices: [], links: {} }), { status: 200 });
    });
    const syncing = syncNow(schema);
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
    setShared(["router", "smart-tv"]); // saved while the put is in flight
    release();
    await syncing;
    const member = readMember(schema);
    const now = member.version === 2 ? readHouseholdMap(member.slices[SLICE]) : null;
    expect(now?.shared).toEqual(["router", "smart-tv"]);
    expect(now?.people.length).toBe(stored.people.length + 1);
    // The base is what the server holds, so the next sync sends the newer edit.
    expect((await loadDevice())?.base?.map.shared).toEqual(["router"]);
  });

  it("never sends a plan edited after sharing stopped while a sync was waiting", async () => {
    const { contents, stopSharing, syncNow } = await import("../../lib/sync/client");
    const { updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const sealed = await sealRecord(key, contents({ map: stored, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
    await putRecord(record({ key, base: { map: stored, marks: empty }, device, publicKey: keys.publicKey, privateKey: keys.privateKey }));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: stored } }) as never);
    let release: () => void = () => undefined;
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? "{}");
      if (body.action === "leave") throw new Error("offline");
      if (body.action === "put" || body.action === "rotate") return new Response(JSON.stringify({ ok: true, version: 3 }), { status: 200 });
      await new Promise<void>((r) => { release = r; });
      return new Response(JSON.stringify({ status: "active", household: "h1", epoch: 1, version: 2, iv: sealed.iv, ciphertext: sealed.ct,
        wrapped: null, keyEpoch: 1, hasRecovery: false, rotate: false, devices: [], links: {} }), { status: 200 });
    });
    const syncing = syncNow(schema);
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
    await stopSharing(schema, false, false);
    updateMember(schema, (m) => (m.version === 2 ? { ...m, slices: { [SLICE]: { ...stored, shared: ["router"] } } } : m)); // private now
    release();
    await expect(syncing).rejects.toThrow("not_sharing");
    const sent = fetchSpy.mock.calls.map(([, init]) => JSON.parse((init as { body?: string })?.body ?? "{}").action);
    expect(sent).not.toContain("put");
    expect(sent).not.toContain("rotate");
  });

  const activeState = (sealed: { iv: string; ct: string }, extra: Record<string, unknown> = {}) => new Response(JSON.stringify({
    status: "active", household: "h1", epoch: 1, version: 2, iv: sealed.iv, ciphertext: sealed.ct,
    wrapped: null, keyEpoch: 1, hasRecovery: false, rotate: false, devices: [], links: {}, ...extra }), { status: 200 });

  async function sharedPlan(plan = map, extra: Record<string, unknown> = {}, otherAdult = false) {
    const { contents } = await import("../../lib/sync/client");
    const { updateMember } = await import("../../lib/member/browser");
    const [saved, marks] = splitHousehold(plan);
    const base = { map: saved, marks };
    const key = await importHouseholdKey(makeHouseholdKey());
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const devices = [{ id: device, status: "active", publicKey: keys.publicKey, adultId: "a1" }];
    if (otherAdult) devices.push({ id: crypto.randomUUID(), status: "active", publicKey: (await makeDeviceKeys()).publicKey, adultId: "a2" });
    const roster = devices.map(({ id, publicKey }) => ({ d: id, k: publicKey }));
    const sealed = await sealRecord(key, contents(base, roster), { household: "h1", epoch: 1, version: 2 });
    await putRecord(record({ key, base, device, ...keys, ...extra }));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: saved, "household-marks": marks } }) as never);
    return { key, device, devices, roster, sealed, base };
  }

  it("a child removed here after a lost rotation reply stays out of the plan and the next upload", async () => {
    const { loadDevice, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const { device, devices, sealed } = await sharedPlan();
    const [added] = splitHousehold(addPerson(map, "child", "2026-12-09"));
    const save = (plan: typeof stored) => updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: plan } }) as never);
    save(added);
    fetchSpy.mockResolvedValueOnce(activeState(sealed, { rotate: true, devices })).mockRejectedValueOnce(new Error("reply lost"));
    await expect(syncNow(schema)).rejects.toThrow("reply lost");
    const rotated = JSON.parse(fetchSpy.mock.calls[1][1]!.body!);
    expect(rotated.action).toBe("rotate");
    save(stored);
    fetchSpy.mockResolvedValueOnce(activeState(rotated, { epoch: 2, keyEpoch: 2, version: 3, devices,
      wrapped: rotated.wraps[device], links: { 2: rotated.link } })).mockResolvedValueOnce(Response.json({ ok: true, version: 4 }));
    await expect(syncNow(schema)).resolves.toMatchObject({ kind: "synced", map: stored });
    const member = readMember(schema);
    expect(member.version === 2 && member.slices[SLICE]).toEqual(stored);
    const put = JSON.parse(fetchSpy.mock.calls[3][1]!.body!);
    expect(put.action).toBe("put");
    expect(await openRecord((await loadDevice())!.key!, put, { household: "h1", epoch: 2, version: 4 })).toMatchObject({ map: stored });
  });

  it.each([false, true])("another tab stops during a pending write (clearPlan=%s)", async (clearPlan) => {
    const { stopSharing } = await import("../../lib/sync/client");
    vi.resetModules(); // Separate tab counters, shared localStorage and IndexedDB.
    const { loadDevice, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const [, marks] = splitHousehold(markDone(map, "checks:p2", 1, "2026-12-10"));
    const run = { p: "new-device", who: "p2", pick: "iphone", on: "2026-12-09", done: { account: "2026-12-10" } };
    const slices = { [SLICE]: stored, "household-marks": marks, "household-programmes": { version: 1, runs: [run] } };
    const base = { map: stored, marks };
    await putRecord(record({ base, pending: { from: base, to: base, replace: false, id: "w1" } }));
    updateMember(schema, (m) => ({ ...m, version: 2, slices }) as never);

    const setItem = fakeWindow.localStorage.setItem;
    let stopped: ReturnType<typeof stopSharing> | undefined;
    fakeWindow.localStorage.setItem = (k, v) => {
      setItem(k, v);
      if (k === "member:slices:v2" && v.includes("household-sync")) stopped = stopSharing(schema, false, clearPlan);
    };
    try {
      await expect(syncNow(schema)).rejects.toThrow("not_sharing");
      expect(await stopped).toMatchObject({ local: "done", plan: clearPlan ? "cleared" : "kept" });
      expect(await loadDevice()).toBeUndefined();
      const member = readMember(schema);
      if (clearPlan) expect(member.version === 2 && member.slices).toEqual({});
      else expect(member.version === 2 && member.slices).toMatchObject(slices);
    } finally { fakeWindow.localStorage.setItem = setItem; }
  });

  it("removes the first download when another tab stopped and removed the plan just before the write", async () => {
    const { forgetDevice, loadDevice, syncNow } = await import("../../lib/sync/client");
    const { readMember } = await import("../../lib/member/browser");
    const { sealed } = await sharedPlan(map, { base: null, version: 0 });
    store.delete("member:slices:v2");
    fetchSpy.mockResolvedValueOnce(activeState(sealed));
    const setItem = fakeWindow.localStorage.setItem;
    let stopped: Promise<void> | undefined;
    fakeWindow.localStorage.setItem = (k, v) => {
      if (!stopped && k === "member:slices:v2" && v.includes("household-map")) {
        store.set("keepwise:sync-stop", "clear:other-tab");
        stopped = forgetDevice();
      }
      setItem(k, v);
    };
    try {
      await expect(syncNow(schema)).rejects.toThrow("not_sharing");
      await stopped;
      expect(await loadDevice()).toBeUndefined();
      const member = readMember(schema);
      expect(member.version === 2 && member.slices).toEqual({});
      expect(store.has("member:slices:v2")).toBe(false);
    } finally { fakeWindow.localStorage.setItem = setItem; }
  });

  it.each(["clear", "stop mark"])("a peek discards a state reply after a concurrent %s", async (change) => {
    const { peekNow, updateDevice } = await import("../../lib/sync/client");
    const { device, sealed } = await sharedPlan();
    fetchSpy.mockImplementationOnce(async () => {
      if (change === "clear") await updateDevice(device, { cleared: true });
      else store.set("keepwise:sync-stop", "other-tab");
      return activeState(sealed);
    });
    await expect(peekNow()).rejects.toThrow(change === "clear" ? "cleared_here" : "not_sharing");
  });

  const legacy = untaggedStart({ adults: [], children: ["11-12"], older: [] }, "2026-12-09");
  it.each([
    { scenario: "preserves a later deferral on an applied untagged first download", applied: true, programme: false },
    { scenario: "replaces private marks when untagged people match", applied: false, programme: false },
    { scenario: "drops private marks and programme runs when untagged people match", applied: false, programme: true },
  ])("validates the server first, then $scenario", async ({ applied, programme }) => {
    const { contents, loadDevice, syncNow, updateDevice } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const { key, device, base, roster, sealed } = await sharedPlan(legacy);
    await updateDevice(device, { pending: { from: null, to: base, replace: true, ...(applied && { id: "w1" }) } });
    const marks = { version: 1, marks: { "checks:p2": ">2026-12-16" } };
    const run = { p: "new-device", who: "p2", pick: "iphone", on: "2026-12-09", done: { account: "2026-12-10" } };
    const slices = {
      [SLICE]: base.map, "household-marks": marks,
      ...(applied && { "household-sync": { version: 1, applied: "w1" } }),
      ...(programme && { "household-programmes": { version: 1, runs: [run] } }),
    };
    updateMember(schema, (m) => ({ ...m, version: 2, slices }) as never);
    expect(readMember(schema)).toMatchObject({ slices });
    const before = store.get("member:slices:v2");
    const invalid = await sealRecord(key, contents(base, []), { household: "h1", epoch: 1, version: 2 });
    fetchSpy.mockResolvedValueOnce(activeState(invalid));
    await expect(syncNow(schema)).rejects.toThrow("record_rejected");
    expect(store.get("member:slices:v2")).toBe(before);
    expect((await loadDevice())?.pending?.to).toEqual(base);
    fetchSpy.mockImplementation(async (_, init) => JSON.parse(init!.body!).action === "state"
      ? activeState(sealed) : Response.json({ ok: true, version: 3 }));
    await expect(syncNow(schema)).resolves.toMatchObject({ kind: "synced" });
    const saved = (await loadDevice())!;
    expect(saved.pending).toBeNull();
    expect(saved.base!.marks).toEqual(applied ? marks : base.marks);
    expect(saved.base!.map.people.every((p) => p.k)).toBe(true);
    const member = readMember(schema);
    expect(member.version === 2 && member.slices).toEqual({ ...(applied && slices), [SLICE]: saved.base!.map });
    const put = JSON.parse(fetchSpy.mock.calls.at(-1)![1]!.body!);
    expect(await openRecord(key, put, { household: "h1", epoch: 1, version: 3 })).toEqual(contents(saved.base!, roster));
  });

  it("a record that can't be opened is refused as record_rejected, and nothing here changes", async () => {
    const { contents, loadDevice, syncNow } = await import("../../lib/sync/client");
    const { key, base, roster } = await sharedPlan(legacy);
    const before = store.get("member:slices:v2");
    // Sealed with a key this browser doesn't hold, then a ciphertext cut short: both fail inside openRecord itself.
    const wrongKey = await sealRecord(await importHouseholdKey(makeHouseholdKey()), contents(base, roster), { household: "h1", epoch: 1, version: 2 });
    const good = await sealRecord(key, contents(base, roster), { household: "h1", epoch: 1, version: 2 });
    for (const sealed of [wrongKey, { ...good, ct: good.ct.slice(0, 8) }]) {
      fetchSpy.mockResolvedValueOnce(activeState(sealed));
      await expect(syncNow(schema)).rejects.toThrow("record_rejected");
      expect(store.get("member:slices:v2")).toBe(before);
      expect((await loadDevice())?.base).toEqual(base);
    }
  });

  it.each(["remove", "rotate"])("%s tags legacy people without changing their checks or history", async (action) => {
    const { loadDevice, readContents, removeFromHousehold, syncNow, updateDevice } = await import("../../lib/sync/client");
    const plan = markDone(addPerson(legacy, "adult", "2026-12-09"), "checks:p2", 1, "2026-12-10");
    const { sealed, devices, device, base } = await sharedPlan(plan, {}, action === "remove");
    const unsent = { ...base, marks: { version: 1 as const, marks: { router: ">2026-12-16" } } };
    if (action === "remove") {
      await updateDevice(device, { sent: unsent, pending: { from: unsent, to: base, replace: false, id: "w8" } });
    }
    fetchSpy.mockResolvedValueOnce(activeState(sealed, { devices, rotate: action === "rotate" }))
      .mockResolvedValueOnce(Response.json({ ok: true, version: 3 }));
    if (action === "remove") await removeFromHousehold({ adult: "a2" });
    else await expect(syncNow(schema)).resolves.toMatchObject({ kind: "synced" });
    const rotated = JSON.parse(fetchSpy.mock.calls[1][1]!.body!);
    expect(rotated).toMatchObject({ action: "rotate", removeAdults: action === "remove" ? ["a2"] : [] });
    expect(Object.keys(rotated.wraps)).toEqual([device]);
    const saved = (await loadDevice())!;
    const opened = readContents(await openRecord(saved.key!, rotated, { household: "h1", epoch: 2, version: 3 }))!;
    expect(opened.household.map.people).toHaveLength(3);
    expect(opened.household.map.people[2].k).toEqual(plan.people[2].k);
    expect(opened.household).toMatchObject(base);
    expect(saved.base).toEqual(opened.household);
    if (action === "remove") {
      const tagged = { map: opened.household.map, marks: unsent.marks };
      expect(saved.sent).toEqual(tagged);
      expect(saved.pending).toEqual({ from: tagged, to: saved.base, replace: false, id: "w8" });
    }
  });

  it("rejects duplicate tags even when some people still need legacy tags", async () => {
    const { removeFromHousehold } = await import("../../lib/sync/client");
    const mixed = addPerson(legacy, "adult", "2026-12-09");
    mixed.people[1] = { ...mixed.people[1], k: mixed.people[2].k };
    const { sealed, devices } = await sharedPlan(mixed, {}, true);
    fetchSpy.mockResolvedValueOnce(activeState(sealed, { devices }));
    await expect(removeFromHousehold({ adult: "a2" })).rejects.toThrow("record_rejected");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("sync never uploads the legacy child's checks or history against a tagged replacement", async () => {
    const { contents, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const { key, roster } = await sharedPlan(legacy);
    const [mine, marks] = splitHousehold(markDone(legacy, "checks:p2", 1, "2026-12-10"));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: mine, "household-marks": marks } }) as never);
    const [replacement, empty] = splitHousehold(startMap({ adults: [], children: ["5-10"], older: [] }, "2026-12-09"));
    const sealed = await sealRecord(key, contents({ map: replacement, marks: empty }, roster), { household: "h1", epoch: 1, version: 2 });
    fetchSpy.mockImplementation(async () => activeState(sealed));
    await expect(syncNow(schema)).resolves.toMatchObject({ kind: "synced", map: replacement });
    expect(fetchSpy.mock.calls.map(([, init]) => JSON.parse(init!.body!).action)).toEqual(["state"]);
    const member = readMember(schema);
    expect(member.version === 2 && member.slices[SLICE]).toEqual(replacement);
    expect(member.version === 2 && member.slices["household-marks"]).toBeUndefined();
  });

  it.each([false, true])("rechecks the viewer before applying a replacement person (rotation %s)", async (rotate) => {
    const { contents, loadDevice, peekNow, setViewer, syncNow } = await import("../../lib/sync/client");
    const { updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const next = { ...stored, people: stored.people.map((person) => person.id !== "p2" ? person :
      rotate ? { ...person, k: "newadult" } : { ...person, relation: "co-parent" as const }) };
    const sealed = await sealRecord(key, contents({ map: next, marks: { version: 1, marks: {} } }, [{ d: device, k: keys.publicKey }]),
      { household: "h1", epoch: 1, version: 2 });
    await putRecord(record({ key, device, publicKey: keys.publicKey, privateKey: keys.privateKey }));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: stored } }) as never);
    await setViewer("p2");
    fetchSpy.mockImplementation(async (_url, init) => JSON.parse(init?.body ?? "{}").action === "rotate"
      ? Response.json({ ok: true, version: 3 })
      : activeState(sealed, { rotate, devices: [{ id: device, status: "active", publicKey: keys.publicKey }] }));
    await expect(peekNow()).resolves.toMatchObject({ viewer: null, viewerChosen: false });
    expect(await loadDevice()).toMatchObject({ viewer: "p2", viewerAs: "adult:partner" });
    await expect(syncNow(schema)).resolves.toMatchObject({ viewer: null, viewerChosen: false });
    expect(await loadDevice()).toMatchObject({ viewer: null, viewerChosen: false, epoch: rotate ? 2 : 1 });
  });

  it("keeps the unfinished write when the plan can't be written after a key change, and a retry finishes it once", async () => {
    const { contents, loadDevice, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} };
    const base = { map: stored, marks: empty };
    const [theirs] = splitHousehold(addPerson(map, "adult", "2026-12-09"));
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const sealed = await sealRecord(key, contents({ map: theirs, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
    await putRecord(record({ key, base, device, publicKey: keys.publicKey, privateKey: keys.privateKey }));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: stored } }) as never);
    const me = { id: device, status: "active", mine: true, publicKey: keys.publicKey, adult: "a***", adultId: "a1", joined: "2026-12-09" };
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? "{}");
      if (body.action === "rotate") {
        // Storage breaks after the key change is accepted, so this browser can't write the merged plan.
        fakeWindow.localStorage.setItem = () => { throw new Error("quota"); };
        return new Response(JSON.stringify({ ok: true, version: 3 }), { status: 200 });
      }
      return activeState(sealed, { rotate: true, devices: [me] });
    });
    const setItem = fakeWindow.localStorage.setItem;
    try {
      await expect(syncNow(schema)).rejects.toThrow();
      const after = await loadDevice();
      expect(after?.epoch).toBe(2);
      // The write is remembered: from = the plan here, to = the merged plan the key change sent.
      expect(after?.pending?.from?.map.people.length).toBe(stored.people.length);
      expect(after?.pending?.to.map.people.length).toBe(theirs.people.length);
      // Storage works again; the next sync finishes the write before any network call, without adding the person twice.
      fakeWindow.localStorage.setItem = setItem;
      fetchSpy.mockReset();
      fetchSpy.mockImplementation(async () => { throw new Error("offline"); });
      await expect(syncNow(schema)).rejects.toThrow();
      const member = readMember(schema);
      const here = member.version === 2 ? (member.slices[SLICE] as typeof stored) : null;
      expect(here?.people.length).toBe(theirs.people.length);
      expect(new Set(here?.people.map((p) => p.id)).size).toBe(theirs.people.length);
      expect((await loadDevice())?.pending ?? null).toBeNull();
    } finally { fakeWindow.localStorage.setItem = setItem; }
  });

  it("a clear on a new join waiting for its first download is recorded at once and never undone", async () => {
    const { loadDevice, markClearedHere, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    await putRecord(record({ key, base: null, device, publicKey: keys.publicKey, privateKey: keys.privateKey }));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: {} }) as never);
    let release: () => void = () => undefined;
    fetchSpy.mockImplementation(async () => { await new Promise<void>((r) => { release = r; }); throw new Error("held"); });
    const syncing = syncNow(schema);
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
    expect(await markClearedHere()).toBe("marked");
    release();
    await expect(syncing).rejects.toThrow();
    expect((await loadDevice())?.cleared).toBe(true);
    fetchSpy.mockClear();
    await expect(syncNow(schema)).rejects.toThrow("cleared_here");
    expect(fetchSpy).not.toHaveBeenCalled();
    const member = readMember(schema);
    expect(member.version === 2 && member.slices[SLICE]).toBeFalsy();
  });

  it("an unreadable sharing record counts as unknown, never private", async () => {
    const { sharingState, markClearedHere } = await import("../../lib/sync/client");
    await putRecord(record());
    const open = vi.spyOn(indexedDB, "open").mockImplementation(() => { throw new Error("broken"); });
    try {
      expect(await sharingState()).toBe("unknown");
      expect(await markClearedHere()).toBe("unknown");
    } finally { open.mockRestore(); }
    expect(await sharingState()).toBe("shared");
  });

  it("no one can be chosen as you while the first download is accepted but not yet written here", async () => {
    const { setViewer } = await import("../../lib/sync/client");
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    await putRecord(record({ key: {}, pending: { from: null, to: { map: stored, marks: empty }, replace: true, id: "w9" } }));
    await expect(setViewer("p2")).rejects.toThrow("not_ready");
  });
  it("a stale write can't undo a newer viewer choice or clear", async () => {
    const { loadDevice, markClearedHere, setViewer } = await import("../../lib/sync/client");
    await putRecord(record({ key: {} }));
    await setViewer("p2");
    expect(await markClearedHere()).toBe("marked");
    await setViewer(null);
    const now = await loadDevice();
    expect(now?.cleared).toBe(true);
    expect(now?.viewer).toBeNull();
  });
  it("a clear made in another tab stops a sync that was waiting on a valid answer", async () => {
    const { contents, loadDevice, syncNow } = await import("../../lib/sync/client");
    const { updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const [theirs] = splitHousehold(addPerson(map, "adult", "2026-12-09"));
    const sealed = await sealRecord(key, contents({ map: theirs, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
    const live = record({ key, base: { map: stored, marks: empty }, device, publicKey: keys.publicKey, privateKey: keys.privateKey });
    await putRecord(live);
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: stored } }) as never);
    let release: () => void = () => undefined;
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? "{}");
      if (body.action === "put" || body.action === "rotate") return new Response(JSON.stringify({ ok: true, version: 3 }), { status: 200 });
      await new Promise<void>((r) => { release = r; });
      return activeState(sealed);
    });
    const syncing = syncNow(schema);
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
    // Another tab clears: it writes the record directly, so this tab's own stop counter never moves.
    await putRecord({ ...live, cleared: true, base: null });
    release();
    await expect(syncing).rejects.toThrow("cleared_here");
    const sent = fetchSpy.mock.calls.map(([, init]) => JSON.parse((init as { body?: string })?.body ?? "{}").action);
    expect(sent).not.toContain("put");
    expect((await loadDevice())?.cleared).toBe(true);
  });

  it("an older answer can't move the record back", async () => {
    const { loadDevice, updateDevice } = await import("../../lib/sync/client");
    await putRecord(record({ key: {}, epoch: 2, version: 5 }));
    await expect(updateDevice("d1", { epoch: 1, version: 9 })).rejects.toThrow("stale");
    await expect(updateDevice("d1", { epoch: 2, version: 4 })).rejects.toThrow("stale");
    await expect(updateDevice("d2", { version: 6 })).rejects.toThrow("not_sharing");
    const now = await loadDevice();
    expect([now?.epoch, now?.version]).toEqual([2, 5]);
  });
  it("an idle sync with nothing new doesn't write the plan here (no change event loop)", async () => {
    const { contents, syncNow } = await import("../../lib/sync/client");
    const { updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const sealed = await sealRecord(key, contents({ map: stored, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
    await putRecord(record({ key, base: { map: stored, marks: empty }, device, publicKey: keys.publicKey, privateKey: keys.privateKey, version: 2 }));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: stored, "household-marks": empty } }) as never);
    fetchSpy.mockImplementation(async () => activeState(sealed));
    const writes = vi.fn();
    const setItem = fakeWindow.localStorage.setItem;
    fakeWindow.localStorage.setItem = (k: string, v: string) => { writes(k); setItem(k, v); };
    try {
      await syncNow(schema);
      expect(writes).not.toHaveBeenCalled();
    } finally { fakeWindow.localStorage.setItem = setItem; }
  });
  it("joining drops old programme progress even when the household's plan matches the one here", async () => {
    const { contents, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const sealed = await sealRecord(key, contents({ map: stored, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
    await putRecord(record({ key, base: null, device, publicKey: keys.publicKey, privateKey: keys.privateKey, version: 0 }));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: stored, "household-marks": empty, "household-programmes": { version: 1, runs: [] } } }) as never);
    fetchSpy.mockImplementation(async () => activeState(sealed));
    await syncNow(schema);
    const member = readMember(schema);
    expect(member.version === 2 && "household-programmes" in member.slices).toBe(false);
  });
  it("finishing a pending write never clears a newer one stored by another tab", async () => {
    const { loadDevice, updateDevice } = await import("../../lib/sync/client");
    const empty = { version: 1 as const, marks: {} };
    const a = { from: { map: stored, marks: empty }, to: { map: stored, marks: empty }, replace: false };
    const [theirs] = splitHousehold(addPerson(map, "adult", "2026-12-09"));
    const b = { from: { map: stored, marks: empty }, to: { map: theirs, marks: empty }, replace: false };
    await putRecord(record({ key: {}, pending: b }));
    await expect(updateDevice("d1", { pending: null }, { pending: a })).rejects.toThrow("stale");
    expect((await loadDevice())?.pending?.to.map.people.length).toBe(theirs.people.length);
    await updateDevice("d1", { pending: null }, { pending: b });
    expect((await loadDevice())?.pending).toBeNull();
  });
  /** A tiny server double for the put path: one sealed record that puts replace. */
  async function putServer(key: CryptoKey, household: { map: typeof stored; marks: { version: 1; marks: Record<string, string> } }, device: string, publicKey: string) {
    const { contents } = await import("../../lib/sync/client");
    const roster = [{ d: device, k: publicKey }];
    const first = await sealRecord(key, contents(household, roster), { household: "h1", epoch: 1, version: 2 });
    const server = { version: 2, iv: first.iv, ct: first.ct, puts: 0 };
    return server;
  }

  it("a lost answer to a send can't make the retry add this browser's new person twice", async () => {
    const { syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const [mine] = splitHousehold(addPerson(map, "child", "2026-12-09"));
    const [theirs] = splitHousehold(addPerson(map, "older", "2026-12-09"));
    expect(mine.people.at(-1)?.id).toBe(theirs.people.at(-1)?.id); // both new people got the same first free id
    const server = await putServer(key, { map: theirs, marks: empty }, device, keys.publicKey);
    await putRecord(record({ key, base: { map: stored, marks: empty }, device, publicKey: keys.publicKey, privateKey: keys.privateKey, version: 2 }));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: mine } }) as never);
    let lose = true;
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? "{}");
      if (body.action === "put") {
        Object.assign(server, { version: server.version + 1, iv: body.iv, ct: body.ct, puts: server.puts + 1 });
        if (lose) { lose = false; throw new Error("connection lost after the server took it"); }
        return new Response(JSON.stringify({ ok: true, version: server.version }), { status: 200 });
      }
      return activeState({ iv: server.iv, ct: server.ct }, { version: server.version });
    });
    await expect(syncNow(schema)).rejects.toThrow("connection lost");
    await syncNow(schema);
    const member = readMember(schema);
    const here = member.version === 2 ? (member.slices[SLICE] as typeof stored) : null;
    expect(here?.people.length).toBe(stored.people.length + 2);
    expect(here?.people.filter((p) => p.role === "child").length).toBe(1);
    expect(here?.people.filter((p) => p.role === "older").length).toBe(1);
  });

  it("an edit made while a send is in flight stays with the person it was made for", async () => {
    const { syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const [mine] = splitHousehold(addPerson(map, "child", "2026-12-09"));
    const [theirs] = splitHousehold(addPerson(map, "older", "2026-12-09"));
    const server = await putServer(key, { map: theirs, marks: empty }, device, keys.publicKey);
    await putRecord(record({ key, base: { map: stored, marks: empty }, device, publicKey: keys.publicKey, privateKey: keys.privateKey, version: 2 }));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: mine } }) as never);
    let release: () => void = () => undefined; let putting = false;
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? "{}");
      if (body.action === "put") {
        putting = true; await new Promise<void>((r) => { release = r; });
        Object.assign(server, { version: server.version + 1, iv: body.iv, ct: body.ct });
        return new Response(JSON.stringify({ ok: true, version: server.version }), { status: 200 });
      }
      return activeState({ iv: server.iv, ct: server.ct }, { version: server.version });
    });
    const syncing = syncNow(schema);
    await vi.waitFor(() => expect(putting).toBe(true));
    // The adult defers the child's "who they check with" action, on the screen as it is now.
    const now = readMember(schema);
    const child = now.version === 2 ? (now.slices[SLICE] as typeof stored).people.find((p) => p.role === "child") : undefined;
    expect(child).toBeDefined();
    updateMember(schema, (m) => (m.version === 2 ? { ...m, slices: { ...m.slices, "household-marks": { version: 1, marks: { [`checks:${child!.id}`]: ">2026-12-16" } } } } : m));
    release();
    await syncing;
    const after = readMember(schema);
    const people = after.version === 2 ? (after.slices[SLICE] as typeof stored).people : [];
    const marks = after.version === 2 ? (after.slices["household-marks"] as { marks: Record<string, string> } | undefined)?.marks ?? {} : {};
    const deferred = Object.keys(marks).filter((k) => k.startsWith("checks:")).map((k) => k.slice(7));
    expect(deferred).toHaveLength(1);
    expect(people.find((p) => p.id === deferred[0])?.role).toBe("child");
  });
  it("a tab that synced the same version first isn't undone by a slower tab: an edited new person stays one person", async () => {
    const { contents, loadDevice, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const [theirs] = splitHousehold(addPerson(map, "child", "2026-12-09"));
    const roster = [{ d: device, k: keys.publicKey }];
    const sealed = await sealRecord(key, contents({ map: theirs, marks: empty }, roster), { household: "h1", epoch: 1, version: 2 });
    const live = record({ key, base: { map: stored, marks: empty }, device, publicKey: keys.publicKey, privateKey: keys.privateKey, version: 1 });
    await putRecord(live);
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: stored } }) as never);
    let release: () => void = () => undefined; let first = true; const sent: string[] = [];
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? "{}"); sent.push(body.action);
      if (body.action === "put") return new Response(JSON.stringify({ ok: true, version: 3 }), { status: 200 });
      if (first) { first = false; await new Promise<void>((r) => { release = r; }); }
      return activeState(sealed);
    });
    const slow = syncNow(schema);
    await vi.waitFor(() => expect(sent).toContain("state"));
    // Meanwhile another tab took version 2 (the new child), and an adult then edited the child's device here.
    const child = theirs.people.at(-1)!;
    const edited = { ...theirs, people: theirs.people.map((p) => (p.id === child.id ? { ...p, devices: ["iphone"] } : p)) } as typeof theirs;
    await putRecord({ ...live, base: { map: theirs, marks: empty }, version: 2 });
    updateMember(schema, (m) => (m.version === 2 ? { ...m, slices: { [SLICE]: edited } } : m));
    release();
    await slow.catch(() => undefined);
    const after = readMember(schema);
    const people = after.version === 2 ? (after.slices[SLICE] as typeof stored).people : [];
    expect(people.length).toBe(theirs.people.length);
    expect(people.find((p) => p.id === child.id)?.devices).toEqual(["iphone"]);
    expect((await loadDevice())?.pending ?? null).toBeNull();
  });
  it("a plan cleared in another tab while sharing is being started is never sent", async () => {
    const { loadDevice, startHousehold } = await import("../../lib/sync/client");
    const { updateMember } = await import("../../lib/member/browser");
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: stored } }) as never);
    fetchSpy.mockImplementation(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const starting = startHousehold(schema, false);
    // The other tab finds no sharing record yet, so it clears the plan as private (and marks the clear).
    updateMember(schema, (m) => (m.version === 2 ? { ...m, slices: {} } : m));
    store.set("keepwise:sync-stop", "clear:other-tab");
    await expect(starting).rejects.toThrow("cleared_meanwhile");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(await loadDevice()).toBeUndefined();
  });

  it("a plan cleared in another tab while a join request is out keeps no keys and leaves the household", async () => {
    const { loadDevice, joinHousehold } = await import("../../lib/sync/client");
    const { updateMember } = await import("../../lib/member/browser");
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: stored } }) as never);
    const sent: string[] = [];
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      const action = JSON.parse(init?.body ?? "{}").action; sent.push(action);
      if (action === "leave") return new Response(JSON.stringify({ ok: true }), { status: 200 });
      updateMember(schema, (m) => (m.version === 2 ? { ...m, slices: {} } : m)); // cleared in another tab meanwhile
      store.set("keepwise:sync-stop", "clear:other-tab");
      return new Response(JSON.stringify({ household: "h1", device: "d9" }), { status: 200 });
    });
    await expect(joinHousehold("t".repeat(43))).rejects.toThrow("cleared_meanwhile");
    expect(await loadDevice()).toBeUndefined();
    expect(sent).toEqual(["join", "leave"]);
  });
  it("an edit made before retrying after a lost answer keeps one copy of the person, with the edit", async () => {
    const { contents, syncNow } = await import("../../lib/sync/client");
    const { openRecord } = await import("../../lib/sync/crypto");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const [mine] = splitHousehold(addPerson(map, "child", "2026-12-09"));
    const [theirs] = splitHousehold(addPerson(map, "older", "2026-12-09"));
    const server = await putServer(key, { map: theirs, marks: empty }, device, keys.publicKey);
    await putRecord(record({ key, base: { map: stored, marks: empty }, device, publicKey: keys.publicKey, privateKey: keys.privateKey, version: 2 }));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: mine } }) as never);
    let lose = true;
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? "{}");
      if (body.action === "put") {
        Object.assign(server, { version: server.version + 1, iv: body.iv, ct: body.ct });
        if (lose) { lose = false; throw new Error("connection lost after the server took it"); }
        return new Response(JSON.stringify({ ok: true, version: server.version }), { status: 200 });
      }
      return activeState({ iv: server.iv, ct: server.ct }, { version: server.version });
    });
    await expect(syncNow(schema)).rejects.toThrow("connection lost");
    // Before the retry, the adult changes the child's devices.
    updateMember(schema, (m) => (m.version === 2 ? { ...m, slices: { ...m.slices, [SLICE]: { ...(m.slices[SLICE] as typeof stored),
      people: (m.slices[SLICE] as typeof stored).people.map((p) => (p.role === "child" ? { ...p, devices: ["iphone"] } : p)) } } } : m) as never);
    await syncNow(schema);
    const sent = await openRecord(key, { iv: server.iv, ct: server.ct }, { household: "h1", epoch: 1, version: server.version }) as { map?: typeof stored } | null;
    expect(sent?.map).toBeDefined();
    const member = readMember(schema);
    for (const people of [(member.version === 2 ? (member.slices[SLICE] as typeof stored) : null)?.people, sent?.map?.people]) {
      if (!people) continue;
      const children = (people as typeof stored.people).filter((p) => p.role === "child");
      expect(children).toHaveLength(1);
      expect(children[0].devices).toEqual(["iphone"]);
    }
  });

  it("a finished first download whose record update failed isn't written again over a later deferral", async () => {
    const { contents, loadDevice, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const [theirs] = splitHousehold(addPerson(map, "child", "2026-12-09"));
    const child = theirs.people.at(-1)!;
    // The download was written here, then clearing `pending` failed; the adult then set the child's action aside.
    await putRecord(record({ key, base: { map: theirs, marks: empty }, device, publicKey: keys.publicKey, privateKey: keys.privateKey, version: 2,
      pending: { from: null, to: { map: theirs, marks: empty }, replace: true, id: "w1" } }));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: theirs, "household-marks": { version: 1, marks: { [`checks:${child.id}`]: ">2026-12-16" } }, "household-sync": { version: 1, applied: "w1" } } }) as never);
    const sealed = await sealRecord(key, contents({ map: theirs, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? "{}");
      if (body.action === "put") return new Response(JSON.stringify({ ok: true, version: 3 }), { status: 200 });
      return activeState(sealed);
    });
    await syncNow(schema);
    const member = readMember(schema);
    const marks = member.version === 2 ? (member.slices["household-marks"] as { marks: Record<string, string> } | undefined)?.marks : undefined;
    expect(marks?.[`checks:${child.id}`]).toBe(">2026-12-16");
    expect((await loadDevice())?.pending ?? null).toBeNull();
  });

  it("a recovery that finishes after Stop sharing keeps no keys and leaves the household", async () => {
    const { loadDevice, restoreWithCode, stopSharing } = await import("../../lib/sync/client");
    const { wrapForRecovery, makeRecoveryCode } = await import("../../lib/sync/crypto");
    const { contents } = await import("../../lib/sync/client");
    const raw = makeHouseholdKey(); const key = await importHouseholdKey(raw);
    const code = makeRecoveryCode();
    const recovery = await wrapForRecovery(raw, code, "h1", 1);
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const sealed = await sealRecord(key, contents({ map: stored, marks: empty }, [{ d: crypto.randomUUID(), k: (await makeDeviceKeys()).publicKey }]), { household: "h1", epoch: 1, version: 2 });
    const sent: string[] = [];
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? "{}"); sent.push(body.action);
      if (body.action === "recovery") return new Response(JSON.stringify({ household: "h1", epoch: 1, recovery, version: 2, iv: sealed.iv, ciphertext: sealed.ct, active: [] }), { status: 200 });
      if (body.action === "recover") {
        // Stop is pressed while the recover request is out; it finds nothing stored yet.
        await stopSharing(schema, false, false);
        return new Response(JSON.stringify({ ok: true, version: 3 }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });
    await expect(restoreWithCode(code)).rejects.toThrow("not_sharing");
    expect(await loadDevice()).toBeUndefined();
    expect(sent.filter((a) => a === "leave")).toHaveLength(1);
  });
  it("an ordinary result already written isn't applied again over a later edit to an existing person", async () => {
    const { contents, loadDevice, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const withPhone = { ...stored, people: stored.people.map((p) => (p.role === "adult" ? { ...p, devices: ["iphone"] } : p)) } as typeof stored;
    const withAndroid = { ...stored, people: stored.people.map((p) => (p.role === "adult" ? { ...p, devices: ["android-phone"] } : p)) } as typeof stored;
    await putRecord(record({ key, base: { map: withPhone, marks: empty }, device, publicKey: keys.publicKey, privateKey: keys.privateKey, version: 2,
      pending: { from: { map: stored, marks: empty }, to: { map: withPhone, marks: empty }, replace: false, id: "w2" } }));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: withAndroid, "household-sync": { version: 1, applied: "w2" } } }) as never); // edited after the write
    const sealed = await sealRecord(key, contents({ map: withPhone, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? "{}");
      if (body.action === "put") return new Response(JSON.stringify({ ok: true, version: 3 }), { status: 200 });
      return activeState(sealed);
    });
    await syncNow(schema);
    const member = readMember(schema);
    const adult = member.version === 2 ? (member.slices[SLICE] as typeof stored).people.find((p) => p.role === "adult") : undefined;
    expect(adult?.devices).toEqual(["android-phone"]);
    expect((await loadDevice())?.pending ?? null).toBeNull();
  });

  it("a first download not yet written replaces the old map even if it was edited meanwhile", async () => {
    const { contents, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const [theirs] = splitHousehold(addPerson(map, "older", "2026-12-09"));
    const edited = { ...stored, shared: ["router"] } as typeof stored;
    await putRecord(record({ key, base: { map: theirs, marks: empty }, device, publicKey: keys.publicKey, privateKey: keys.privateKey, version: 2,
      pending: { from: { map: stored, marks: empty }, to: { map: theirs, marks: empty }, replace: true, id: "w3" } }));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: edited, "household-programmes": { version: 1, runs: [] } } }) as never);
    const sealed = await sealRecord(key, contents({ map: theirs, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
    fetchSpy.mockImplementation(async () => activeState(sealed));
    await syncNow(schema);
    const member = readMember(schema);
    expect(member.version === 2 && (member.slices[SLICE] as typeof stored).people.length).toBe(theirs.people.length);
    expect(member.version === 2 && "household-programmes" in member.slices).toBe(false);
  });
  it("a cancelled enrolment never removes a newer one another tab made meanwhile", async () => {
    const { loadDevice, joinHousehold } = await import("../../lib/sync/client");
    const sent: string[] = [];
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? "{}"); sent.push(`${body.action}:${body.device ?? ""}`);
      if (body.action === "leave") return new Response(JSON.stringify({ ok: true }), { status: 200 });
      // Another tab stopped sharing and joined again while this join was out.
      store.set("keepwise:sync-stop", "other-tab");
      await putRecord(record({ device: "newer", key: {} }));
      return new Response(JSON.stringify({ household: "h1", device: "d9" }), { status: 200 });
    });
    await expect(joinHousehold("t".repeat(43))).rejects.toThrow("not_sharing");
    expect((await loadDevice())?.device).toBe("newer");
    expect(sent).toContain("leave:d9");
  });
  it("clearing drops the copy of the plan kept from an unanswered send", async () => {
    const { loadDevice, markClearedHere } = await import("../../lib/sync/client");
    const empty = { version: 1 as const, marks: {} };
    await putRecord(record({ key: {}, sent: { map: stored, marks: empty } }));
    expect(await markClearedHere()).toBe("marked");
    const now = await loadDevice();
    expect(now?.sent ?? null).toBeNull();
    expect(now?.base ?? null).toBeNull();
  });
  it("a first download written just after another tab's Clear finished is removed again, never kept", async () => {
    const { contents, loadDevice, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const live = record({ key, base: null, device, publicKey: keys.publicKey, privateKey: keys.privateKey, version: 0 });
    await putRecord(live);
    updateMember(schema, (m) => ({ ...m, version: 2, slices: {} }) as never);
    const sealed = await sealRecord(key, contents({ map: stored, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
    fetchSpy.mockImplementation(async () => activeState(sealed));
    // The other tab's Clear lands as this tab writes the download: its mark first, then the record, then the plan.
    const setItem = fakeWindow.localStorage.setItem; let once = true; let cleared: Promise<void> | null = null;
    fakeWindow.localStorage.setItem = (k: string, v: string) => {
      setItem(k, v);
      if (once && k === "member:slices:v2" && v.includes("household-map")) {
        once = false; store.set("keepwise:sync-stop", "other-tab");
        cleared = putRecord({ ...live, cleared: true });
      }
    };
    try {
      await expect(syncNow(schema)).rejects.toThrow(/cleared_here|not_sharing/);
      await cleared;
      const member = readMember(schema);
      expect(member.version === 2 && member.slices[SLICE]).toBeFalsy();
      expect((await loadDevice())?.cleared).toBe(true);
    } finally { fakeWindow.localStorage.setItem = setItem; }
  });

  it("Clear refuses when it can't tell this browser's other tabs", async () => {
    const { markClearedHere } = await import("../../lib/sync/client");
    const setItem = fakeWindow.localStorage.setItem;
    fakeWindow.localStorage.setItem = () => { throw new Error("quota"); };
    try { expect(await markClearedHere()).toBe("unknown"); }
    finally { fakeWindow.localStorage.setItem = setItem; }
  });

  it("starting sharing gives everyone a tag first, in the plan sent and the plan kept here", async () => {
    const { startHousehold } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const [stored] = splitHousehold(untaggedStart({ adults: ["partner"], children: [], older: [] }, "2026-12-09"));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: stored } }) as never);
    expect(stored.people.some((p) => p.k === undefined)).toBe(true);
    fetchSpy.mockImplementation(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    await startHousehold(schema, false);
    const member = readMember(schema);
    const people = member.version === 2 ? (member.slices[SLICE] as typeof stored).people : [];
    expect(people.length).toBe(stored.people.length);
    expect(people.every((p) => typeof p.k === "string")).toBe(true);
  });
  it("a person moved to a fresh id while a pending result is finished takes their programme progress along", async () => {
    const { loadDevice, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const [mine] = splitHousehold(addPerson(map, "child", "2026-12-09"));
    const [theirs] = splitHousehold(addPerson(map, "older", "2026-12-09"));
    const id = mine.people.at(-1)!.id;
    await putRecord(record({ key: {}, base: { map: theirs, marks: empty }, version: 2,
      pending: { from: { map: stored, marks: empty }, to: { map: theirs, marks: empty }, replace: false, id: "w5" } }));
    const run = { p: "new-device", who: id, pick: "iphone", on: "2026-12-09", done: {} };
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: mine, "household-programmes": { version: 1, runs: [run] } } }) as never);
    await expect(syncNow(schema)).rejects.toThrow();
    const member = readMember(schema);
    const people = member.version === 2 ? (member.slices[SLICE] as typeof stored).people : [];
    const child = people.find((p) => p.role === "child")!;
    expect(child.id).not.toBe(id);
    const runs = member.version === 2 ? (member.slices["household-programmes"] as { runs: Array<{ who: string }> }).runs : [];
    expect(runs.map((r) => r.who)).toEqual([child.id]);
    expect((await loadDevice())?.pending ?? null).toBeNull();
  });
  it("syncs in different tabs run one at a time through the browser's lock", async () => {
    const { syncNow } = await import("../../lib/sync/client");
    const names: string[] = [];
    vi.stubGlobal("navigator", { locks: { request: async (name: string, run: () => Promise<unknown>) => { names.push(name); return run(); } } });
    await expect(syncNow(schema)).resolves.toEqual({ kind: "off" });
    expect(names).toEqual(["keepwise-sync"]);
  });

  it("a later attempt never replaces the copy sent earlier without an answer", async () => {
    const { contents, loadDevice, syncNow } = await import("../../lib/sync/client");
    const { updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const [first] = splitHousehold(addPerson(map, "child", "2026-12-09"));
    const later = { ...first, shared: ["router"] } as typeof first;
    await putRecord(record({ key, base: { map: stored, marks: empty }, device, publicKey: keys.publicKey, privateKey: keys.privateKey, version: 2,
      sent: { map: first, marks: empty } }));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: later } }) as never);
    const sealed = await sealRecord(key, contents({ map: first, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      if (JSON.parse(init?.body ?? "{}").action === "put") throw new Error("never reached the server");
      return activeState(sealed);
    });
    await expect(syncNow(schema)).rejects.toThrow("never reached");
    expect((await loadDevice())?.sent?.map.shared).toEqual(first.shared);
  });

  it("a shared record is refused unless every person has their own tag", async () => {
    const { contents, readContents } = await import("../../lib/sync/client");
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const roster = [{ d: crypto.randomUUID(), k: (await makeDeviceKeys()).publicKey }];
    const [untagged] = splitHousehold(untaggedStart({ adults: ["partner"], children: ["5-10"], older: [] }, "2026-12-09"));
    expect(readContents(contents({ map: stored, marks: empty }, roster))).not.toBeNull();
    expect(readContents(contents({ map: untagged, marks: empty }, roster))).toBeNull();
    const twins = { ...stored, people: stored.people.map((p) => ({ ...p, k: "aaaaaaaa" })) };
    expect(readContents(contents({ map: twins, marks: empty }, roster))).toBeNull();
  });

  it("someone added here without a tag (an older page) is tagged here before the plan is sent", async () => {
    const { contents, syncNow } = await import("../../lib/sync/client");
    const { openRecord } = await import("../../lib/sync/crypto");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const [withChild] = splitHousehold(addPerson(map, "child", "2026-12-09"));
    const child = withChild.people.at(-1)!;
    const mine = { ...withChild, people: withChild.people.map((p) => { if (p.id !== child.id) return p; const { k: _k, ...rest } = p; return rest; }) };
    await putRecord(record({ key, base: { map: stored, marks: empty }, device, publicKey: keys.publicKey, privateKey: keys.privateKey, version: 2 }));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: mine } }) as never);
    const sealed = await sealRecord(key, contents({ map: stored, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
    let put: { iv: string; ct: string } | null = null;
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? "{}");
      if (body.action === "put") { put = body; return new Response(JSON.stringify({ ok: true, version: 3 }), { status: 200 }); }
      return activeState(sealed);
    });
    await syncNow(schema);
    const member = readMember(schema);
    const people = member.version === 2 ? (member.slices[SLICE] as typeof stored).people : [];
    expect(people.every((p) => typeof p.k === "string")).toBe(true);
    expect(put).not.toBeNull();
    const sent = await openRecord(key, put!, { household: "h1", epoch: 1, version: 3 }) as { map: typeof stored };
    expect(sent.map.people.map((p) => p.k)).toEqual(people.map((p) => p.k));
    expect(sent.map.people.length).toBe(withChild.people.length);
  });

  it("a child another adult put in place of a removed child doesn't take over the old child's programme progress", async () => {
    const { contents, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const [mine] = splitHousehold(addPerson(map, "child", "2026-12-09"));
    const id = mine.people.at(-1)!.id;
    // Same id, a different child (their own tag).
    const theirs = { ...mine, people: mine.people.map((p) => (p.id === id ? { ...p, k: "zzzzzzzz" } : p)) };
    await putRecord(record({ key, base: { map: mine, marks: empty }, device, publicKey: keys.publicKey, privateKey: keys.privateKey, version: 2 }));
    const run = { p: "new-device", who: id, pick: "iphone", on: "2026-12-09", done: {} };
    const kept = { p: "new-device", who: "p1", pick: "iphone", on: "2026-12-09", done: {} };
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: mine, "household-programmes": { version: 1, runs: [run, kept] } } }) as never);
    const sealed = await sealRecord(key, contents({ map: theirs, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 3 });
    fetchSpy.mockImplementation(async () => activeState(sealed, { version: 3 }));
    await syncNow(schema);
    const member = readMember(schema);
    const runs = member.version === 2 ? (member.slices["household-programmes"] as { runs: { who: string }[] }).runs : [];
    expect(runs.map(({ who }) => who)).toEqual(["p1"]);
    expect(member.version === 2 && (member.slices[SLICE] as typeof stored).people.find((p) => p.id === id)?.k).toBe("zzzzzzzz");
  });

  it("Stop isn't reported as done when the other tabs can't be told, and the plan isn't cleared on that claim", async () => {
    const { stopSharing } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    await putRecord(record());
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: stored } }) as never);
    const setItem = fakeWindow.localStorage.setItem;
    fakeWindow.localStorage.setItem = (k: string, v: string) => { if (k === "keepwise:sync-stop") throw new Error("quota"); setItem(k, v); };
    try {
      const result = await stopSharing(schema, false, true);
      expect(result).toMatchObject({ local: "unconfirmed", othersTold: false, plan: "kept" });
      const member = readMember(schema);
      expect(member.version === 2 && member.slices[SLICE]).toEqual(stored);
    } finally { fakeWindow.localStorage.setItem = setItem; }
  });

  it("opening Sharing after Clear fetches and opens nothing", async () => {
    const { peekNow } = await import("../../lib/sync/client");
    await putRecord(record({ cleared: true, base: null }));
    await expect(peekNow()).rejects.toThrow("cleared_here");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("an older unfinished write with no id is never replayed over a later edit; the plans are merged again", async () => {
    const { contents, loadDevice, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const [theirs] = splitHousehold(addPerson(map, "child", "2026-12-09"));
    const child = theirs.people.at(-1)!;
    // Written here already (by an older page, no id), then the adult set the child's action aside.
    await putRecord(record({ key, base: { map: theirs, marks: empty }, device, publicKey: keys.publicKey, privateKey: keys.privateKey, version: 2,
      pending: { from: { map: stored, marks: empty }, to: { map: theirs, marks: empty }, replace: false } }));
    const deferral = { [`checks:${child.id}`]: ">2026-12-16" };
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: theirs, "household-marks": { version: 1, marks: deferral } } }) as never);
    const sealed = await sealRecord(key, contents({ map: theirs, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
    const actions: string[] = [];
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? "{}"); actions.push(body.action);
      if (body.action === "put") return new Response(JSON.stringify({ ok: true, version: 3 }), { status: 200 });
      return activeState(sealed);
    });
    await syncNow(schema);
    const member = readMember(schema);
    expect(member.version === 2 && (member.slices["household-marks"] as { marks: Record<string, string> }).marks).toEqual(deferral);
    expect(member.version === 2 && (member.slices[SLICE] as typeof stored).people.length).toBe(theirs.people.length);
    expect(actions).toContain("put");
    expect((await loadDevice())?.pending ?? null).toBeNull();
  });

  it("an older first download with no id, already written here, isn't written again over a later deferral", async () => {
    const { contents, loadDevice, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const [theirs] = splitHousehold(addPerson(map, "child", "2026-12-09"));
    const child = theirs.people.at(-1)!;
    await putRecord(record({ key, base: { map: theirs, marks: empty }, device, publicKey: keys.publicKey, privateKey: keys.privateKey, version: 2,
      pending: { from: null, to: { map: theirs, marks: empty }, replace: true } }));
    const deferral = { [`checks:${child.id}`]: ">2026-12-16" };
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: theirs, "household-marks": { version: 1, marks: deferral } } }) as never);
    const sealed = await sealRecord(key, contents({ map: theirs, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
    const actions: string[] = [];
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? "{}"); actions.push(body.action);
      if (body.action === "put") return new Response(JSON.stringify({ ok: true, version: 3 }), { status: 200 });
      return activeState(sealed);
    });
    await syncNow(schema);
    const member = readMember(schema);
    expect(member.version === 2 && (member.slices["household-marks"] as { marks: Record<string, string> }).marks).toEqual(deferral);
    expect(actions).toContain("put");
    expect((await loadDevice())?.pending ?? null).toBeNull();
  });

  it("an older first download with no id, not yet written, still replaces the map made before joining", async () => {
    const { contents, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const [theirs] = splitHousehold(addPerson(map, "child", "2026-12-09"));
    const [before] = splitHousehold(startMap({ adults: [], children: ["13-14"], older: [] }, "2026-12-09"));
    await putRecord(record({ key, base: { map: theirs, marks: empty }, device, publicKey: keys.publicKey, privateKey: keys.privateKey, version: 2,
      pending: { from: null, to: { map: theirs, marks: empty }, replace: true } }));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: before } }) as never);
    const sealed = await sealRecord(key, contents({ map: theirs, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
    fetchSpy.mockImplementation(async () => activeState(sealed));
    await syncNow(schema);
    const member = readMember(schema);
    expect(member.version === 2 && member.slices[SLICE]).toEqual(theirs);
  });

  it("an older first download with no id isn't taken as written when someone was added only here (they'd be sent)", async () => {
    const { contents, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const [private_] = splitHousehold(addPerson(map, "child", "2026-12-09"));
    await putRecord(record({ key, base: { map: stored, marks: empty }, device, publicKey: keys.publicKey, privateKey: keys.privateKey, version: 2,
      pending: { from: null, to: { map: stored, marks: empty }, replace: true } }));
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: private_ } }) as never);
    const sealed = await sealRecord(key, contents({ map: stored, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
    const actions: string[] = [];
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => { actions.push(JSON.parse(init?.body ?? "{}").action); return activeState(sealed); });
    await syncNow(schema);
    expect(actions).not.toContain("put");
    const member = readMember(schema);
    expect(member.version === 2 && member.slices[SLICE]).toEqual(stored);
  });

  it("whole-household programme progress stays through an ordinary sync", async () => {
    const { contents, syncNow } = await import("../../lib/sync/client");
    const { readMember, updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const [theirs] = splitHousehold(addPerson(map, "adult", "2026-12-09"));
    await putRecord(record({ key, base: { map: stored, marks: empty }, device, publicKey: keys.publicKey, privateKey: keys.privateKey, version: 2 }));
    const { PROGRAMMES } = await import("../../lib/programmes/catalogue");
    const home = Object.values(PROGRAMMES).find((p) => p.household)!;
    const run = { p: home.id, who: "home", on: "2026-12-09", done: {} };
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: stored, "household-programmes": { version: 1, runs: [run] } } }) as never);
    const sealed = await sealRecord(key, contents({ map: theirs, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 3 });
    fetchSpy.mockImplementation(async () => activeState(sealed, { version: 3 }));
    await syncNow(schema);
    const member = readMember(schema);
    expect(member.version === 2 && (member.slices["household-programmes"] as { runs: { who: string }[] }).runs.map(({ who }) => who)).toEqual(["home"]);
  });

  it("a first download that can't be removed again after another tab's Clear says so", async () => {
    const { contents, syncNow } = await import("../../lib/sync/client");
    const { updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const empty = { version: 1 as const, marks: {} as Record<string, string> };
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const live = record({ key, base: null, device, publicKey: keys.publicKey, privateKey: keys.privateKey, version: 0 });
    await putRecord(live);
    updateMember(schema, (m) => ({ ...m, version: 2, slices: {} }) as never);
    const sealed = await sealRecord(key, contents({ map: stored, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
    fetchSpy.mockImplementation(async () => activeState(sealed));
    const setItem = fakeWindow.localStorage.setItem; let written = false;
    fakeWindow.localStorage.setItem = (k: string, v: string) => {
      if (written && k === "member:slices:v2") throw new Error("quota");
      setItem(k, v);
      if (k === "member:slices:v2" && v.includes("household-map") && !written) {
        written = true; store.set("keepwise:sync-stop", "other-tab"); cleared = putRecord({ ...live, cleared: true });
      }
    };
    const removeItem = fakeWindow.localStorage.removeItem;
    fakeWindow.localStorage.removeItem = (k: string) => { if (written && k === "member:slices:v2") throw new Error("quota"); removeItem(k); };
    let cleared: Promise<void> | null = null;
    try { await expect(syncNow(schema)).rejects.toThrow("clear_incomplete"); await cleared; }
    finally { fakeWindow.localStorage.setItem = setItem; fakeWindow.localStorage.removeItem = removeItem; }
  });
});

describe("choosing which person you are (Codex, PR 76)", () => {
  it("is refused until the household's own plan has arrived, and allowed after", async () => {
    const { loadDevice, setViewer } = await import("../../lib/sync/client");
    await putRecord(record({ key: undefined, base: null, viewerChosen: false }));
    await expect(setViewer("p2" as never)).rejects.toThrow("not_ready");
    expect((await loadDevice())?.viewerChosen).toBe(false);
    await putRecord(record({ key: {}, viewerChosen: false }));
    await setViewer("p2" as never);
    expect(await loadDevice()).toMatchObject({ viewer: "p2", viewerChosen: true });
  });
});

