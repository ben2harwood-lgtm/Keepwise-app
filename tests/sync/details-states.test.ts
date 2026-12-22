/**
 * Every state of the child-details flow (lib/sync/details.ts, lib/sync/client.ts, SharingApp's prompt), one test
 * each. The table these follow: /mnt/project-files/dashboard/gemini/child-details-states.md. Gemini's recheck of
 * 22 Dec 2026: /mnt/project-files/gemini-384-fixes-2026-12-22.md.
 */
import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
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
const adult = map.people.find((p) => p.role !== "child")!.id;
const [plain] = splitHousehold(map);
const [withSpend] = splitHousehold(setChildRule(map, child, "spend", "ask"));
const empty = { version: 1 as const, marks: {} };
const fetchSpy = vi.fn(async (_url?: unknown, _init?: { body?: string }): Promise<Response> => { throw new Error("no network in this test"); });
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
const sent = () => fetchSpy.mock.calls.map(([, init]) => JSON.parse(String(init?.body ?? "{}")).action as string);

/** A browser in household h1 whose plan here is `local`, whose base is `base`, with the household holding `remote`. */
async function enrolled(local: typeof plain, remote: typeof plain, record: Record<string, unknown> = {}, server: Record<string, unknown> = {}) {
  const { contents } = await import("../../lib/sync/client");
  const { updateMember } = await import("../../lib/member/browser");
  const key = await importHouseholdKey(makeHouseholdKey());
  const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
  const sealed = await sealRecord(key, contents({ map: remote, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version: 2 });
  await putRecord({ household: "h1", device, privateKey: keys.privateKey, publicKey: keys.publicKey, epoch: 1, version: 2,
    base: { map: plain, marks: empty }, key, fp: "fp", viewer: null, viewerChosen: true, ...record });
  updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: local } }) as never);
  fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
    const body = JSON.parse(init?.body ?? "{}");
    if (body.action === "put" || body.action === "rotate") return new Response(JSON.stringify({ ok: true, version: 3 }), { status: 200 });
    return new Response(JSON.stringify({ status: "active", household: "h1", epoch: 1, version: 2, iv: sealed.iv, ciphertext: sealed.ct,
      wrapped: null, keyEpoch: 1, hasRecovery: false, rotate: false, devices: [], links: {},
      ...(typeof server === "function" ? (server as (d: string, k: string) => object)(device, keys.publicKey) : server) }), { status: 200 });
  });
}

beforeEach(() => {
  store.clear();
  vi.stubGlobal("window", fakeWindow);
  vi.stubGlobal("fetch", fetchSpy);
  fetchSpy.mockReset();
  vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "notice");
});
afterEach(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  await new Promise((r) => { const d = indexedDB.deleteDatabase("keepwise-sync"); d.onsuccess = r; d.onerror = r; });
});

describe("states of the child-details flow", () => {
  it("S1 new browser, list shown: starting records the agreement (the start screen lists the details)", async () => {
    const { startHousehold, loadDevice } = await import("../../lib/sync/client");
    const { updateMember } = await import("../../lib/member/browser");
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: withSpend } }) as never);
    fetchSpy.mockImplementation(async () => new Response("{}", { status: 200, headers: { "content-type": "application/json" } }));
    await startHousehold(schema, false);
    expect((await loadDevice())?.details).toBe(1);
  });

  it("S2 new browser, list not shown: starting sends nothing", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "");
    const { startHousehold } = await import("../../lib/sync/client");
    const { updateMember } = await import("../../lib/member/browser");
    updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: plain } }) as never);
    await expect(startHousehold(schema, false)).rejects.toThrow("new_details");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("S3 restored, before the first download: no prompt, and the restore form warns the plan here is replaced", async () => {
    const { detailsWaiting } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { base: null });
    expect(await detailsWaiting(schema)).toBe(false);
    const app = readFileSync("components/sync/SharingApp.tsx", "utf8");
    const form = app.slice(app.indexOf("function RestoreForm"), app.indexOf("export function SharingOff"));
    expect(form).toContain("The household’s plan then replaces any household plan in this browser.");
    expect(form).toContain('<a href="/library/household">Download a copy first</a> if you want to keep yours.');
    // A restore while the list is shown records the agreement, as starting and joining do.
    expect(readFileSync("lib/sync/client.ts", "utf8")).toMatch(/viewerChosen: false,\s*\/\/ The restore form[^\n]*\n\s*\.\.\.\(detailsListed\(\) && \{ details: DETAILS_VERSION \}\)/);
  });

  it("S4 joined, first download still pending: no prompt", async () => {
    const { detailsWaiting } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { pending: { from: null, to: { map: plain, marks: empty }, replace: true, id: "w1" } });
    expect(await detailsWaiting(schema)).toBe(false);
  });

  it("S5 joined, no key yet (waiting for the digits): no prompt", async () => {
    const { detailsWaiting } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { key: null });
    expect(await detailsWaiting(schema)).toBe(false);
  });

  it("S5b joined and digits confirmed, before the first download: no prompt, and the first sync sends nothing", async () => {
    const { detailsWaiting, syncNow } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { base: null });
    expect(await detailsWaiting(schema)).toBe(false);
    await expect(syncNow(schema)).resolves.toMatchObject({ kind: "synced" });
    expect(sent()).not.toContain("put");
  });

  it("S6 agreed to the current list: edits are sent, no prompt", async () => {
    const { detailsWaiting, syncNow } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 1 });
    expect(await detailsWaiting(schema)).toBe(false);
    await expect(syncNow(schema)).resolves.toMatchObject({ kind: "synced" });
    expect(sent()).toContain("put");
  });

  it("S7 list reworded since agreeing (older version): held and prompted; agreeing sends, then saves", async () => {
    const { agreeToNewDetails, detailsWaiting, loadDevice, syncNow } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 0 });
    expect(await detailsWaiting(schema)).toBe(true);
    await expect(syncNow(schema)).rejects.toThrow("new_details");
    expect(sent()).not.toContain("put");
    await expect(agreeToNewDetails(schema)).resolves.toMatchObject({ kind: "synced" });
    expect(sent()).toContain("put");
    expect((await loadDevice())?.details).toBe(1);
  });

  it("S8 list reworded, but nothing new on this browser: no prompt, other changes still go", async () => {
    const { detailsWaiting, syncNow } = await import("../../lib/sync/client");
    const [renamed] = splitHousehold({ ...map, people: map.people.map((p) => p.id === child ? { ...p, apps: ["roblox" as const] } : p) });
    await enrolled(renamed, plain, { details: 0 });
    expect(await detailsWaiting(schema)).toBe(false);
    await expect(syncNow(schema)).resolves.toMatchObject({ kind: "synced" });
  });

  it("S9 list not shown (lapsed): held even after agreeing, and there is nothing to agree to", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "");
    const { agreeToNewDetails, syncNow } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 1 });
    await expect(syncNow(schema)).rejects.toThrow("new_details");
    await expect(agreeToNewDetails(schema)).rejects.toThrow("new_details");
    expect(sent()).not.toContain("put");
  });

  it("S10 removed from the household meanwhile: agreeing saves nothing and reports removed, not success", async () => {
    const { agreeToNewDetails, loadDevice } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 0 }, { status: "none" });
    await expect(agreeToNewDetails(schema)).resolves.toMatchObject({ kind: "removed" });
    expect((await loadDevice())?.details).toBe(0);
    const app = readFileSync("components/sync/SharingApp.tsx", "utf8");
    expect(app).toContain('if ((await agreeToNewDetails(schema)).kind === "synced") setMessage("The new details are now on the shared plan.");');
  });

  it("S11 sharing stopped on this browser (no record): agreeing refuses", async () => {
    const { agreeToNewDetails } = await import("../../lib/sync/client");
    await expect(agreeToNewDetails(schema)).rejects.toThrow("not_sharing");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("S12 sync fails while agreeing: nothing saved, still held next time", async () => {
    const { agreeToNewDetails, loadDevice, syncNow } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 0 });
    const working = fetchSpy.getMockImplementation()!;
    fetchSpy.mockImplementation(async () => { throw new TypeError("offline"); });
    await expect(agreeToNewDetails(schema)).rejects.toThrow();
    expect((await loadDevice())?.details).toBe(0);
    fetchSpy.mockImplementation(working);
    await expect(syncNow(schema)).rejects.toThrow("new_details");
  });

  it("S12b the plan went out but the reply was lost: says it may already be shared, saves nothing", async () => {
    const { agreeToNewDetails, loadDevice } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 0 });
    const working = fetchSpy.getMockImplementation()!;
    fetchSpy.mockImplementation(async (url: unknown, init?: { body?: string }) => {
      if (JSON.parse(init?.body ?? "{}").action === "put") throw new TypeError("reply lost");
      return working(url, init);
    });
    await expect(agreeToNewDetails(schema)).rejects.toThrow("agree_unconfirmed");
    expect((await loadDevice())?.details).toBe(0);
    expect(readFileSync("components/sync/SharingApp.tsx", "utf8")).toContain('agree_unconfirmed: "We couldn’t confirm whether the new details reached the shared plan, so they may already be there."');
  });

  it("S12c the server refused the write (ok: false), then the retry failed before sending: says nothing was sent", async () => {
    const { agreeToNewDetails, loadDevice } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 0 });
    const working = fetchSpy.getMockImplementation()!;
    let states = 0;
    fetchSpy.mockImplementation(async (url: unknown, init?: { body?: string }) => {
      const action = JSON.parse(init?.body ?? "{}").action;
      if (action === "put") return new Response(JSON.stringify({ ok: false }), { status: 200 });
      if (action === "state" && ++states > 1) throw new TypeError("offline");
      return working(url, init);
    });
    const error = await agreeToNewDetails(schema).catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).not.toBe("agree_unconfirmed");
    expect((await loadDevice())?.details).toBe(0);
  });

  it("S12f a write was stored, then a later attempt was refused and failed: still “may already be there”", async () => {
    const { agreeToNewDetails } = await import("../../lib/sync/client");
    const client = readFileSync("lib/sync/client.ts", "utf8");
    // Once stored, a later refusal never moves it back to "nothing was sent".
    expect(client).toContain('answer: (stored) => { if (written !== "stored") written = stored ? "stored" : "none"; } };');
    void agreeToNewDetails;
  });

  it("S12d the server refused with an error (rate limit): that error, not “may already be there”", async () => {
    const { agreeToNewDetails } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 0 });
    const working = fetchSpy.getMockImplementation()!;
    fetchSpy.mockImplementation(async (url: unknown, init?: { body?: string }) =>
      JSON.parse(init?.body ?? "{}").action === "put" ? new Response(JSON.stringify({ error: "sync_slow_down" }), { status: 429 }) : working(url, init));
    await expect(agreeToNewDetails(schema)).rejects.toThrow("sync_slow_down");
  });

  it("S12e stopped in another tab just after the sync went through: reports the sync, records nothing", () => {
    const client = readFileSync("lib/sync/client.ts", "utf8");
    expect(client).toMatch(/try \{ await updateDevice\(me\.device, \{ details: DETAILS_VERSION \}\); \}\s*catch \(error\) \{ if \(!\(error instanceof SyncProblem && error\.message === "not_sharing"\)\) throw error; \}/);
  });

  it("S17 agreeing when the key also has to change: the rotation carries the plan, and the agreement is recorded", async () => {
    const { agreeToNewDetails, loadDevice } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 0 }, ((device: string, publicKey: string) => ({ rotate: true,
      devices: [{ id: device, adultId: "a1", status: "active", publicKey, label: "This browser", addedAt: "2026-12-01" }] })) as never);
    await expect(agreeToNewDetails(schema)).resolves.toMatchObject({ kind: "synced" });
    expect(sent()).toContain("rotate");
    expect(sent()).not.toContain("put");
    expect((await loadDevice())?.details).toBe(1);
  });

  it("S13 plan cleared here while still sharing: agreeing sends nothing and saves nothing", async () => {
    const { agreeToNewDetails, loadDevice } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 0, cleared: true });
    await expect(agreeToNewDetails(schema)).rejects.toThrow("cleared_here");
    expect((await loadDevice())?.details).toBe(0);
    expect(sent()).not.toContain("put");
  });

  it("S14 an adult's new phone date is sent as before; a child's is held", () => {
    const edit = (id: string) => splitHousehold({ ...map, people: map.people.map((p) => p.id === id ? { ...p, swapped: "2026-12-12" } : p) })[0];
    expect(addsNewDetails(edit(adult), plain)).toBe(false);
    expect(addsNewDetails(edit(child), plain)).toBe(true);
  });

  it("S15 details only received from another adult never cause a hold", async () => {
    const { syncNow } = await import("../../lib/sync/client");
    await enrolled(plain, withSpend, { details: 0 });
    await expect(syncNow(schema)).resolves.toMatchObject({ kind: "synced" });
    expect(sent()).not.toContain("put");
  });
});
