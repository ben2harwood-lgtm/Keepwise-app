/**
 * Child details (age-band dates, charging places, phone replacement dates, school rules, spending rules, two homes)
 * are listed on the sharing screens only once the "sharing-details" wording is approved. A browser whose adult hasn't agreed
 * to the current list, or whose list isn't shown, sends none it would add or change (lib/sync/details.ts). Details
 * only received from the household's copy never cause a hold. Gemini's check of 22 Dec 2026 (/mnt/project-files/gemini-384-child-details-2026-12-22.md).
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
    // Every child gets an age-band date when added, so a new household always has details to agree to.
    expect(addsNewDetails(plain, null)).toBe(true);
    expect(addsNewDetails(withSpend, null)).toBe(true);
    expect(addsNewDetails(withSpend, plain)).toBe(true);
    expect(addsNewDetails(withSpend, withSpend)).toBe(false);
    const [changed] = splitHousehold(setChildRule(map, child, "spend", "none"));
    expect(addsNewDetails(changed, withSpend)).toBe(true);
    // Removing a detail sends nothing new.
    expect(addsNewDetails(plain, withSpend)).toBe(false);
  });

  it("includes age-band dates, charging places and phone replacement dates (Gemini P2)", () => {
    const edit = (patch: Record<string, unknown>) => splitHousehold({ ...map, people: map.people.map((p) => p.id === child ? { ...p, ...patch } : p) })[0];
    expect(addsNewDetails(edit({ charge: "kitchen" }), plain)).toBe(true);
    expect(addsNewDetails(edit({ swapped: "2026-12-10" }), plain)).toBe(true);
    expect(addsNewDetails(edit({ bandOn: "2026-12-11" }), plain)).toBe(true);
  });
});

describe("a browser that shares before the details were listed", () => {
  async function setup(local: typeof plain, remote: typeof plain, extra: Record<string, unknown> = {}, server: Record<string, unknown> = {}) {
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
      if (body.action === "put" || body.action === "rotate") return new Response(JSON.stringify({ ok: true, version: 3 }), { status: 200 });
      return new Response(JSON.stringify({ status: "active", household: "h1", epoch: 1, version: 2, iv: sealed.iv, ciphertext: sealed.ct,
        wrapped: null, keyEpoch: 1, hasRecovery: false, rotate: false, devices: [], links: {},
        ...(typeof server === "function" ? (server as (d: string, k: string) => object)(device, keys.publicKey) : server) }), { status: 200 });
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
    // The line isn't approved yet, so there is nothing to agree to: nothing goes, and nothing is confirmed.
    await expect(agreeToNewDetails(schema)).resolves.toMatchObject({ confirmed: false });
    expect(puts()).toBe(0);
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "notice,sharing-details");
    await expect(agreeToNewDetails(schema)).resolves.toMatchObject({ confirmed: true, status: { kind: "synced" } });
    expect(puts()).toBe(1);
    expect((await loadDevice())?.details).toBe(1);
  });

  it("saves the agreement only once that sync has gone through (Gemini P2)", async () => {
    const { agreeToNewDetails, loadDevice, syncNow } = await import("../../lib/sync/client");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "notice,sharing-details");
    await setup(withSpend, plain);
    const working = fetchSpy.getMockImplementation()!;
    fetchSpy.mockImplementation(async () => { throw new TypeError("offline"); });
    await expect(agreeToNewDetails(schema)).rejects.toThrow();
    expect((await loadDevice())?.details).toBeUndefined();
    // Back online: the automatic sync still holds the details, as the screen said nothing was sent.
    fetchSpy.mockImplementation(working);
    await expect(syncNow(schema)).rejects.toThrow("new_details");
    expect(puts()).toBe(0);
  });

  it("holds them again for an adult who agreed, while the list isn't shown (Gemini P1)", async () => {
    const { syncNow } = await import("../../lib/sync/client");
    await setup(withSpend, plain, { details: 1 });
    await expect(syncNow(schema)).rejects.toThrow("new_details");
    expect(puts()).toBe(0);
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

  it("still changes the key after someone leaves, re-sealing only the household's copy (reviewer, 22 Dec)", async () => {
    const { syncNow } = await import("../../lib/sync/client");
    await setup(withSpend, plain, {}, ((device: string, publicKey: string) => ({ rotate: true,
      devices: [{ id: device, adultId: "a1", status: "active", publicKey, label: "This browser", addedAt: "2026-12-01" }] })) as never);
    await expect(syncNow(schema)).rejects.toThrow("new_details");
    const sent = fetchSpy.mock.calls.map(([, init]) => JSON.parse(String(init?.body ?? "{}")));
    expect(sent.some((b) => b.action === "rotate")).toBe(true);
    expect(puts()).toBe(0);
  });

  it("a browser that has seen the line sends as usual", async () => {
    const { syncNow } = await import("../../lib/sync/client");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "notice,sharing-details");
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
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "notice,sharing-details");
    fetchSpy.mockImplementation(async () => new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } }));
    await startHousehold(schema, false);
    expect((await loadDevice())?.details).toBe(1);
  });
});

describe("sharing itself", () => {
  it("can't open before both the notice and the sharing screens' wording are approved, whatever the launch list says (Gemini P2)", async () => {
    const { syncLive, syncPaused } = await import("../../lib/sync/switch");
    for (const copy of ["dashboard,times", "dashboard,notice", "dashboard,sharing-details"]) {
      vi.stubEnv("KEEPWISE_DASHBOARD_COPY", copy);
      expect(syncLive("1", "r1", undefined), copy).toBe(false);
      // On the launch list without its wording, sharing is paused: nothing is shared, and anyone can still leave.
      expect(syncPaused(undefined, "1", "r1", undefined), copy).toBe(true);
    }
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,notice,sharing-details");
    expect(syncLive("1", "r1", undefined)).toBe(true);
  });
});
