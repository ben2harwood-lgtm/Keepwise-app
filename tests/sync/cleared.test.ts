/**
 * A plan cleared in a browser that still shares is never merged or sent (Neon PR 58 round 2), and a stopped
 * browser's record can't be brought back by a request still in flight.
 */
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import { getMemberSchema } from "../../lib/member/content";
import { SLICE } from "../../lib/household/state";
import { addPerson, startMap, splitHousehold } from "../../lib/household/state";
import { importHouseholdKey, makeDeviceKeys, makeHouseholdKey, sealRecord } from "../../lib/sync/crypto";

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
  base: { map: stored, marks: { version: 1, marks: {} } }, key: null, fp: "fp", viewer: null, ...extra,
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
  fetchSpy.mockClear();
});
afterEach(async () => {
  vi.unstubAllGlobals();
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
    fetchSpy.mockImplementationOnce(async () => { seen = sharingHint(); return new Response("{}", { status: 200, headers: { "content-type": "application/json" } }); });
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
    const ok = () => new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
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
    const { isSharingHere, SHARING_HINT } = await import("../../lib/sync/client");
    store.set(SHARING_HINT, JSON.stringify({ state: "starting", at: Date.now() }));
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
    fetchSpy.mockImplementationOnce(async () => new Response("{}", { status: 200, headers: { "content-type": "application/json" } }));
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

