/**
 * Every state of the child-details flow (lib/sync/details.ts, lib/sync/client.ts, SharingApp's prompt), one test
 * each. The table these follow: /mnt/project-files/dashboard/gemini/child-details-states.md. Gemini's recheck of
 * 22 Dec 2026: /mnt/project-files/gemini-384-fixes-2026-12-22.md.
 */
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import { getMemberSchema } from "../../lib/member/content";
import { SLICE, addPerson, setChildRule, splitHousehold, startMap as untaggedStart, tagEveryone, type PersonId } from "../../lib/household/state";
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
function getRecord(): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("keepwise-sync", 1);
    open.onsuccess = () => {
      const read = open.result.transaction("device", "readonly").objectStore("device").get("me");
      read.onsuccess = () => { open.result.close(); resolve(read.result); }; read.onerror = () => reject(read.error);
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
  vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "notice,sharing-details");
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
    fetchSpy.mockImplementation(async () => new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } }));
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
    // The restore form's warning is checked on the rendered page: tests/sync/sharing-agree-browser.mjs (S3).
    expect(await detailsWaiting(schema)).toBe(false);
  });

  it("S3b restoring while the list is shown records the agreement, as starting and joining do", async () => {
    const { contents, loadDevice, restoreWithCode } = await import("../../lib/sync/client");
    const { wrapForRecovery, makeRecoveryCode } = await import("../../lib/sync/crypto");
    const raw = makeHouseholdKey(); const key = await importHouseholdKey(raw);
    const code = makeRecoveryCode();
    const recovery = await wrapForRecovery(raw, code, "h1", 1);
    const sealed = await sealRecord(key, contents({ map: plain, marks: empty }, [{ d: crypto.randomUUID(), k: (await makeDeviceKeys()).publicKey }]), { household: "h1", epoch: 1, version: 2 });
    fetchSpy.mockImplementation(async (_url: unknown, init?: { body?: string }) => {
      const body = JSON.parse(init?.body ?? "{}");
      if (body.action === "recovery") return new Response(JSON.stringify({ household: "h1", epoch: 1, recovery, version: 2, iv: sealed.iv, ciphertext: sealed.ct, active: [] }), { status: 200 });
      if (body.action === "recover") return new Response(JSON.stringify({ ok: true, version: 3 }), { status: 200 });
      throw new TypeError("offline");
    });
    await restoreWithCode(code);
    expect((await loadDevice())?.details).toBe(1);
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
    await expect(agreeToNewDetails(schema)).resolves.toMatchObject({ confirmed: true, status: { kind: "synced" } });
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
    await expect(agreeToNewDetails(schema)).resolves.toMatchObject({ confirmed: false });
    expect(sent()).not.toContain("put");
  });

  it("S10 removed from the household meanwhile: agreeing saves nothing and reports removed, not success", async () => {
    const { agreeToNewDetails, loadDevice } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 0 }, { status: "none" });
    // The screen shows the removed state, and the "couldn't confirm" line above it (tests/sync/sharing-agree-browser.mjs).
    await expect(agreeToNewDetails(schema)).resolves.toEqual({ confirmed: false, status: { kind: "removed" } });
    expect((await loadDevice())?.details).toBe(0);
  });

  it("S11 sharing stopped on this browser (no record): nothing is sent, the page shows sharing off, nothing confirmed", async () => {
    const { agreeToNewDetails } = await import("../../lib/sync/client");
    await expect(agreeToNewDetails(schema)).resolves.toEqual({ confirmed: false, status: { kind: "off" } });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("S12 sync fails while agreeing: nothing saved, still held next time", async () => {
    const { agreeToNewDetails, loadDevice, syncNow } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 0 });
    const working = fetchSpy.getMockImplementation()!;
    fetchSpy.mockImplementation(async () => { throw new TypeError("offline"); });
    await expect(agreeToNewDetails(schema)).rejects.toThrow("agree_unconfirmed");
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
  });

  it("S12c the server refused the write (ok: false), then the retry failed: “couldn’t confirm”, never “nothing was sent”", async () => {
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
    await expect(agreeToNewDetails(schema)).rejects.toThrow("agree_unconfirmed");
    expect((await loadDevice())?.details).toBe(0);
  });

  it("S12d the server refused with an error (rate limit): still only “couldn’t confirm”", async () => {
    const { agreeToNewDetails } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 0 });
    const working = fetchSpy.getMockImplementation()!;
    fetchSpy.mockImplementation(async (url: unknown, init?: { body?: string }) =>
      JSON.parse(init?.body ?? "{}").action === "put" ? new Response(JSON.stringify({ error: "sync_slow_down" }), { status: 429 }) : working(url, init));
    await expect(agreeToNewDetails(schema)).rejects.toThrow("agree_unconfirmed");
  });

  it("S12e stopped in another tab just after the sync went through: “couldn’t confirm”, the page looks again, nothing recorded", async () => {
    const { agreeToNewDetails, loadDevice } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 0 });
    // Writes to this browser's record after the plan went out: the sync's own (accepting the result, which also
    // finishes it here), then the agreement's. Another tab stops sharing just as the agreement's write reads the record,
    // so updateDevice itself finds no record and refuses with not_sharing (its transaction aborts, keeping details 0).
    const get = IDBObjectStore.prototype.get;
    let writes = 0; let stoppedAt = 0;
    const spy = vi.spyOn(IDBObjectStore.prototype, "get").mockImplementation(function (this: IDBObjectStore, key: IDBValidKey | IDBKeyRange) {
      if (this.transaction.mode === "readwrite" && sent().includes("put") && ++writes === 2) { stoppedAt = writes; this.delete("me"); }
      return get.call(this, key);
    });
    try {
      // No status: the page looks again, rather than assume this browser no longer shares.
      await expect(agreeToNewDetails(schema)).resolves.toEqual({ confirmed: false });
      expect(sent()).toContain("put");
      // The second write was the last one: the sync had finished, and only the agreement's write was refused.
      expect([stoppedAt, writes]).toEqual([2, 2]);
      expect((await loadDevice())?.details).toBe(0);
    } finally { spy.mockRestore(); }
  });

  it("S12k a write was stored, then the browser turned out removed: the removed state and “couldn’t confirm”", async () => {
    const { agreeToNewDetails, loadDevice } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 0 });
    const working = fetchSpy.getMockImplementation()!;
    let puts = 0;
    fetchSpy.mockImplementation(async (url: unknown, init?: { body?: string }) => {
      const action = JSON.parse(init?.body ?? "{}").action;
      if (action === "state" && puts > 0) return new Response(JSON.stringify({ status: "none" }), { status: 200 });
      if (action !== "put") return working(url, init);
      puts += 1;
      // Stored, but another tab moves this browser's record on meanwhile, so the result can't be accepted here.
      const record = await getRecord() as { base: unknown; version: number };
      await putRecord({ ...record, base: { map: splitHousehold(addPerson(map, "older", "2026-12-09"))[0], marks: empty } });
      return new Response(JSON.stringify({ ok: true, version: 3 }), { status: 200 });
    });
    await expect(agreeToNewDetails(schema)).resolves.toEqual({ confirmed: false, status: { kind: "removed" } });
    expect(puts).toBe(1);
    expect((await loadDevice())?.details).toBe(0);
  });

  it("S12l a server error (5xx, even with a code) or an unnamed error is “unavailable”, never a refusal", async () => {
    const { syncNow } = await import("../../lib/sync/client");
    await enrolled(plain, plain, { details: 1 });
    for (const [status, body] of [[502, { error: "gateway_timeout" }], [500, { error: "sync_slow_down" }], [400, { error: "" }], [503, {}]] as const) {
      fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
      await expect(syncNow(schema)).rejects.toThrow("sync_unavailable");
    }
    fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify({ error: "sync_slow_down" }), { status: 429 }));
    await expect(syncNow(schema)).rejects.toThrow("sync_slow_down");
  });

  it("S12f a write was stored, the next attempt was refused, then it failed: “couldn’t confirm”, never “nothing was sent”", async () => {
    const { agreeToNewDetails } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 0 });
    const working = fetchSpy.getMockImplementation()!;
    let puts = 0;
    fetchSpy.mockImplementation(async (url: unknown, init?: { body?: string }) => {
      if (JSON.parse(init?.body ?? "{}").action !== "put") return working(url, init);
      puts += 1;
      if (puts === 1) {
        // Stored, but another tab moves this browser's record on meanwhile, so this attempt can't be accepted here.
        const record = await getRecord() as { base: unknown; version: number };
        // (Its base now has a person neither copy has, so the next attempt still has this browser's change to send.)
        await putRecord({ ...record, base: { map: splitHousehold(addPerson(map, "older", "2026-12-09"))[0], marks: empty } });
        return new Response(JSON.stringify({ ok: true, version: 3 }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: "sync_slow_down" }), { status: 429 });
    });
    await expect(agreeToNewDetails(schema)).rejects.toThrow("agree_unconfirmed");
    expect(puts).toBe(2);
  });

  it("S12g a write answered 200 with an unreadable body: “couldn’t confirm”", async () => {
    const { agreeToNewDetails, loadDevice } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 0 });
    const working = fetchSpy.getMockImplementation()!;
    fetchSpy.mockImplementation(async (url: unknown, init?: { body?: string }) =>
      JSON.parse(init?.body ?? "{}").action === "put" ? new Response("<html>cut off", { status: 200 }) : working(url, init));
    await expect(agreeToNewDetails(schema)).rejects.toThrow("agree_unconfirmed");
    expect((await loadDevice())?.details).toBe(0);
  });

  it("S12h browser storage fails after a good sync: “couldn’t confirm”, never “nothing was sent”", async () => {
    const { agreeToNewDetails } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 0 });
    const put = IDBObjectStore.prototype.put;
    const spy = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
      if ((value as { details?: number }).details === 1) throw new DOMException("full", "QuotaExceededError");
      return put.call(this, value, key);
    });
    try {
      await expect(agreeToNewDetails(schema)).rejects.toThrow("agree_unconfirmed");
      expect(sent()).toContain("put");
    } finally { spy.mockRestore(); }
  });

  it("S12i the rotation path: a refusal and a lost answer both say “couldn’t confirm”", async () => {
    const { agreeToNewDetails } = await import("../../lib/sync/client");
    const rotating = ((device: string, publicKey: string) => ({ rotate: true,
      devices: [{ id: device, adultId: "a1", status: "active", publicKey, label: "This browser", addedAt: "2026-12-01" }] })) as never;
    await enrolled(withSpend, plain, { details: 0 }, rotating);
    let working = fetchSpy.getMockImplementation()!;
    fetchSpy.mockImplementation(async (url: unknown, init?: { body?: string }) =>
      JSON.parse(init?.body ?? "{}").action === "rotate" ? new Response(JSON.stringify({ error: "sync_slow_down" }), { status: 429 }) : working(url, init));
    await expect(agreeToNewDetails(schema)).rejects.toThrow("agree_unconfirmed");
    await new Promise((r) => { const d = indexedDB.deleteDatabase("keepwise-sync"); d.onsuccess = r; d.onerror = r; });
    await enrolled(withSpend, plain, { details: 0 }, rotating);
    working = fetchSpy.getMockImplementation()!;
    fetchSpy.mockImplementation(async (url: unknown, init?: { body?: string }) => {
      if (JSON.parse(init?.body ?? "{}").action === "rotate") throw new TypeError("reply lost");
      return working(url, init);
    });
    await expect(agreeToNewDetails(schema)).rejects.toThrow("agree_unconfirmed");
  });

  it("S17 agreeing when the key also has to change: the rotation carries the plan, and the agreement is recorded", async () => {
    const { agreeToNewDetails, loadDevice } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 0 }, ((device: string, publicKey: string) => ({ rotate: true,
      devices: [{ id: device, adultId: "a1", status: "active", publicKey, label: "This browser", addedAt: "2026-12-01" }] })) as never);
    await expect(agreeToNewDetails(schema)).resolves.toMatchObject({ confirmed: true, status: { kind: "synced" } });
    expect(sent()).toContain("rotate");
    expect(sent()).not.toContain("put");
    expect((await loadDevice())?.details).toBe(1);
  });

  it("S13 plan cleared here while still sharing: agreeing sends nothing and saves nothing (and still only “couldn’t confirm”)", async () => {
    const { agreeToNewDetails, loadDevice } = await import("../../lib/sync/client");
    await enrolled(withSpend, plain, { details: 0, cleared: true });
    // The problem the sync ended on travels with it, so the screen also says what to do about it.
    await expect(agreeToNewDetails(schema)).rejects.toMatchObject({ message: "agree_unconfirmed", cause_: "cleared_here" });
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
