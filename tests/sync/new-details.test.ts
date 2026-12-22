/**
 * Newer child details (school rules, spending rules, two homes) are listed on the sharing screens only once the
 * "notice" wording is approved. A browser that started or joined before then sends none of them until its adult
 * has read the line and agreed (lib/sync/details.ts). Received details are never held back.
 */
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import { getMemberSchema } from "../../lib/member/content";
import { SLICE, setChildRule, splitHousehold, startMap as untaggedStart, tagEveryone, type PersonId } from "../../lib/household/state";
import { addsNewDetails } from "../../lib/sync/details";
import { importHouseholdKey, makeDeviceKeys, makeHouseholdKey, sealRecord } from "../../lib/sync/crypto";

const startMap = (...args: Parameters<typeof untaggedStart>) => { const m = untaggedStart(...args); return { ...m, people: tagEveryone(m).people }; };
const store = new Map<string, string>();
const fakeWindow = {
  localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } },
  dispatchEvent: () => true, addEventListener: () => undefined, removeEventListener: () => undefined,
};
const schema = { ...getMemberSchema(), sliceReaders };
const map = startMap({ adults: ["partner"], children: ["11-12"], older: [] }, "2026-12-09");
const child = map.people.find((p) => p.role === "child")!.id as PersonId;
const [plain] = splitHousehold(map);
const [withSpend] = splitHousehold(setChildRule(map, child, "spend", "ask"));
const empty = { version: 1 as const, marks: {} };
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
});
afterEach(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  await new Promise((r) => { const d = indexedDB.deleteDatabase("keepwise-sync"); d.onsuccess = r; d.onerror = r; });
});

describe("which changes count as new child details", () => {
  it("only a detail this browser adds or changes, never one the household copy already has", () => {
    expect(addsNewDetails(plain, null)).toBe(false);
    expect(addsNewDetails(withSpend, null)).toBe(true);
    expect(addsNewDetails(withSpend, plain)).toBe(true);
    expect(addsNewDetails(withSpend, withSpend)).toBe(false);
    const [changed] = splitHousehold(setChildRule(map, child, "spend", "none"));
    expect(addsNewDetails(changed, withSpend)).toBe(true);
    // Removing a detail sends nothing new.
    expect(addsNewDetails(plain, withSpend)).toBe(false);
  });
});

describe("a browser that shares before the details were listed", () => {
  async function setup(local: typeof plain, remote: typeof plain, extra: Record<string, unknown> = {}) {
    const { contents } = await import("../../lib/sync/client");
    const { updateMember } = await import("../../lib/member/browser");
    const key = await importHouseholdKey(makeHouseholdKey());
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const sealed = await sealRecord(key, contents({ map: remote, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
    await putRecord({ household: "h1", device, privateKey: keys.privateKey, publicKey: keys.publicKey, epoch: 1, version: 2,
      base: { map: plain, marks: empty }, key, fp: "fp", viewer: null, viewerChosen: true, ...extra });
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: local } }) as never);
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? "{}");
      if (body.action === "put") return new Response(JSON.stringify({ ok: true, version: 3 }), { status: 200 });
      return new Response(JSON.stringify({ status: "active", household: "h1", epoch: 1, version: 2, iv: sealed.iv, ciphertext: sealed.ct,
        wrapped: null, keyEpoch: 1, hasRecovery: false, rotate: false, devices: [], links: {} }), { status: 200 });
    });
  }
  const puts = () => fetchSpy.mock.calls.filter(([, init]) => JSON.parse(String(init?.body ?? "{}")).action === "put").length;

  it("keeps a new spending rule here and sends nothing until the adult agrees", async () => {
    const { agreeToNewDetails, loadDevice, syncNow } = await import("../../lib/sync/client");
    const { readMember } = await import("../../lib/member/browser");
    await setup(withSpend, plain);
    await expect(syncNow(schema)).rejects.toThrow("new_details");
    expect(puts()).toBe(0);
    const member = readMember(schema);
    expect(member.version === 2 && member.slices[SLICE]).toEqual(withSpend);
    // The line isn't approved yet, so there is nothing to agree to.
    await expect(agreeToNewDetails()).rejects.toThrow("new_details");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "notice");
    await agreeToNewDetails();
    expect((await loadDevice())?.details).toBe(1);
    await expect(syncNow(schema)).resolves.toMatchObject({ kind: "synced" });
    expect(puts()).toBe(1);
  });

  it("still takes in details another adult shared", async () => {
    const { syncNow } = await import("../../lib/sync/client");
    const { readMember } = await import("../../lib/member/browser");
    await setup(plain, withSpend);
    await expect(syncNow(schema)).resolves.toMatchObject({ kind: "synced" });
    expect(puts()).toBe(0);
    const member = readMember(schema);
    expect(member.version === 2 && member.slices[SLICE]).toEqual(withSpend);
  });

  it("a browser that has seen the line sends as usual", async () => {
    const { syncNow } = await import("../../lib/sync/client");
    await setup(withSpend, plain, { details: 1 });
    await expect(syncNow(schema)).resolves.toMatchObject({ kind: "synced" });
    expect(puts()).toBe(1);
  });
});

describe("starting to share", () => {
  it("won't send new details while the start screen can't list them, and records the line once it can", async () => {
    const { startHousehold, loadDevice } = await import("../../lib/sync/client");
    const { updateMember } = await import("../../lib/member/browser");
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: withSpend } }) as never);
    await expect(startHousehold(schema, false)).rejects.toThrow("new_details");
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "notice");
    fetchSpy.mockImplementation(async () => new Response("{}", { status: 200, headers: { "content-type": "application/json" } }));
    await startHousehold(schema, false);
    expect((await loadDevice())?.details).toBe(1);
  });
});
