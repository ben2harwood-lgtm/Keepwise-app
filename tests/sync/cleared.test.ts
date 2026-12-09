/**
 * A plan cleared in a browser that still shares is never merged or sent (Neon PR 58 round 2), and a stopped
 * browser's record can't be brought back by a request still in flight.
 */
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import { getMemberSchema } from "../../lib/member/content";
import { SLICE } from "../../lib/household/state";
import { startMap, splitHousehold } from "../../lib/household/state";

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
const fetchSpy = vi.fn(async () => { throw new Error("no network in this test"); });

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
});
