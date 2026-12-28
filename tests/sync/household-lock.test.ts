/**
 * Sharing writes this browser's household record only while holding the household lock (lib/household/lock.ts), the
 * lock every save, restore and clear in this browser's tabs takes: an incoming change waits for a save in another tab,
 * and is merged with it rather than written over it. Also: the recovery code request, and the abuse question before
 * starting, joining, inviting, approving, removing and stopping (rolling/shared-words.md item 1).
 */
import { IDBFactory } from "fake-indexeddb";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import { MARKS_SLICE, SLICE, markDone, splitHousehold, startMap, updatePerson, type HouseholdMap } from "../../lib/household/state";
import { HOUSEHOLD_LOCK } from "../../lib/household/lock";
import { readMember, updateMember, updateMemberHeld } from "../../lib/member/browser";
import { getMemberSchema } from "../../lib/member/content";
import { contents, loadDevice, makeInvite, makeRecoveryCode, startHousehold, syncNow, type Member } from "../../lib/sync/client";
import { RECORD_BYTES, importHouseholdKey, makeDeviceKeys, makeHouseholdKey, normaliseRecoveryCode, sealRecord, unwrapWithRecovery } from "../../lib/sync/crypto";
import { readSyncRequest, tokenHash, type SyncRequest } from "../../lib/sync/server";
import { MAX_MAP_CHARS } from "../../lib/household/state";
import { WATCHED } from "../../components/sync/AbuseFirst";
import { PLAN_SAFETY } from "../../lib/household/plan-safety-copy";

const schema = { ...getMemberSchema(), sliceReaders };
const day = "2026-12-09";
const first = startMap({ adults: [], children: ["11-12"], older: [] }, day);

/** Web Locks as the browser gives them: one holder per name, the rest wait in turn. Records who holds what. */
function fakeLocks() {
  const held = new Set<string>();
  const queue = new Map<string, Promise<unknown>>();
  const request = (name: string, options: unknown, callback?: () => unknown) => {
    const work = (typeof options === "function" ? options : callback) as () => unknown;
    const run = (queue.get(name) ?? Promise.resolve()).then(async () => {
      held.add(name);
      try { return await work(); } finally { held.delete(name); }
    });
    queue.set(name, run.catch(() => undefined));
    return run;
  };
  return { held, locks: { request } };
}

let locks: ReturnType<typeof fakeLocks>;
/** Each write to the member record, and whether the household lock was held while it was made. */
let writes: boolean[];
const api = vi.fn<(request: SyncRequest) => Response>();
beforeEach(() => {
  locks = fakeLocks(); writes = [];
  const data = new Map<string, string>();
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.stubGlobal("navigator", { locks: locks.locks });
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => { if (!key.startsWith("keepwise:sync")) writes.push(locks.held.has(HOUSEHOLD_LOCK)); data.set(key, value); },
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
afterEach(() => { vi.unstubAllGlobals(); });

const pack = (plan: HouseholdMap) => { const [map, marks] = splitHousehold(plan); return { map, marks }; };
const save = (plan: HouseholdMap) => updateMember(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: pack(plan).map, [MARKS_SLICE]: pack(plan).marks } }));
const plan = (): HouseholdMap => {
  const member = readMember(schema);
  if (member.version !== 2) throw new Error("Expected slices");
  return { ...(member.slices[SLICE] as HouseholdMap), marks: (member.slices[MARKS_SLICE] as { marks: HouseholdMap["marks"] } | undefined)?.marks ?? {} };
};

async function started() {
  await save(first);
  api.mockReturnValueOnce(Response.json({ ok: true }));
  await startHousehold(schema, false);
  const created = api.mock.lastCall![0];
  if (created.action !== "create") throw new Error("Expected create");
  const { household, device, publicKey, iv, ct, wrapped } = created;
  const owner: Member = { id: device, publicKey, status: "active", mine: true, adult: "A", adultId: "a".repeat(32), joined: day };
  const state = { status: "active", household, epoch: 1, version: 1, iv, ciphertext: ct, wrapped, keyEpoch: 1, hasRecovery: false, rotate: false, devices: [owner], links: {} };
  const me = (await loadDevice())!;
  const base: HouseholdMap = { ...me.base!.map, marks: me.base!.marks.marks } as HouseholdMap;
  /** Version 2 from another adult: the server's answer to the next "state". */
  const remote = async (next: HouseholdMap) => {
    const sealed = await sealRecord(me.key!, contents(pack(next), [{ d: device, k: publicKey }]), { household, epoch: 1, version: 2 });
    return { ...state, version: 2, iv: sealed.iv, ciphertext: sealed.ct };
  };
  return { state, base, remote, device };
}

it("writes an incoming change only while holding the household lock", async () => {
  const { base, remote } = await started();
  const theirs = updatePerson(base, "p2", { devices: ["iphone"] });
  api.mockReturnValueOnce(Response.json(await remote(theirs)));
  writes = [];
  await expect(syncNow(schema)).resolves.toMatchObject({ kind: "synced" });
  expect(plan().people.find((p) => p.id === "p2")?.devices).toEqual(["iphone"]);
  expect(writes.length).toBeGreaterThan(0);
  expect(writes.every(Boolean)).toBe(true);
});

it("waits for a save another tab is making, then keeps both changes", async () => {
  const { base, remote } = await started();
  const theirs = updatePerson(base, "p2", { devices: ["iphone"] });
  api.mockReturnValueOnce(Response.json(await remote(theirs)));
  // Another tab holds the lock: it has read the plan and saves its tick once it is let go.
  let release!: () => void;
  const otherTab = locks.locks.request(HOUSEHOLD_LOCK, {}, async () => {
    await new Promise<void>((resolve) => { release = resolve; });
    const ticked = markDone(plan(), "checks:p2", 1, day);
    updateMemberHeld(schema, (m) => ({ ...m, version: 2, slices: { [SLICE]: pack(ticked).map, [MARKS_SLICE]: pack(ticked).marks } }));
  });
  const sync = syncNow(schema);
  await new Promise((resolve) => setTimeout(resolve, 100));
  // The sync has fetched and merged, but written nothing while the other tab holds the lock.
  expect(plan().people.find((p) => p.id === "p2")?.devices ?? []).not.toContain("iphone");
  release(); await otherTab;
  await expect(sync).resolves.toMatchObject({ kind: "synced" });
  // Both: the other adult's change came in, and the tick saved in the other tab wasn't written over.
  expect(plan().people.find((p) => p.id === "p2")?.devices).toContain("iphone");
  expect(Object.keys(plan().marks)).toContain("checks:p2");
});

it("makes a new recovery code for the current key, which opens it", async () => {
  const { state } = await started();
  api.mockReturnValueOnce(Response.json(state)).mockReturnValueOnce(Response.json({ ok: true }));
  const code = await makeRecoveryCode();
  expect(normaliseRecoveryCode(code)).not.toBeNull();
  const sent = api.mock.lastCall![0];
  if (sent.action !== "set-recovery") throw new Error("Expected set-recovery");
  expect(sent).toMatchObject({ epoch: 1 });
  const raw = await unwrapWithRecovery(sent.recovery, code, state.household, 1);
  expect(raw.length).toBe(32);
  // The request carries the locked key and a check value only: never the code.
  expect(JSON.stringify(sent)).not.toContain(normaliseRecoveryCode(code)!);
});

it("refuses a recovery request with the wrong shape", () => {
  expect(readSyncRequest({ action: "set-recovery", device: "00000000-0000-4000-8000-000000000000", epoch: 1, recovery: null, recoveryCheck: "a".repeat(64) })).toBeNull();
  expect(readSyncRequest({ action: "set-recovery", device: "00000000-0000-4000-8000-000000000000", epoch: 1, recovery: { v: 1 }, recoveryCheck: "a".repeat(64), extra: 1 })).toBeNull();
});

it("asks the abuse question before starting, joining, inviting, approving, removing and stopping", () => {
  const source = readFileSync("components/sync/SharingApp.tsx", "utf8");
  for (const id of ["start-watched", "join-watched", "invite-watched", "watched-${member.id}", "remove-watched", "stop-watched"]) {
    expect(source).toContain(`<AbuseFirst id=${id.includes("$") ? `{\`${id}\`}` : `"${id}"`} />`);
  }
  // No browser dialog: the removal is confirmed on the page, after the question.
  expect(source).not.toContain("window.confirm");
  // The account page can leave every household at once, so it asks first too, above the button.
  const account = readFileSync("app/account/page.tsx", "utf8");
  expect(account.indexOf('<AbuseFirst id="leave-watched" />')).toBeGreaterThan(0);
  expect(account.indexOf('<AbuseFirst id="leave-watched" />')).toBeLessThan(account.indexOf("Leave shared households"));
  // Word for word the shared item 1, as the household plan's safety copy has it.
  expect(WATCHED).toBe(PLAN_SAFETY.watched);
});

it("takes an invite code out of the page's address as soon as it is read", () => {
  const source = readFileSync("components/sync/SharingApp.tsx", "utf8");
  expect(source).toMatch(/if \(match\) \{ setToken\(match\[1\]\); history\.replaceState\(/);
});

it("makes the invite code in this browser and sends only its hash", async () => {
  await started();
  api.mockReturnValueOnce(Response.json({ expires: "2026-12-29T12:00:00Z" }));
  const { token, expires } = await makeInvite();
  expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(expires).toBe("2026-12-29T12:00:00Z");
  const sent = api.mock.lastCall![0];
  expect(sent).toEqual({ action: "invite", device: expect.any(String), tokenHash: tokenHash(token) });
  expect(JSON.stringify(sent)).not.toContain(token);
});

it("the largest record the readers allow fits in the fixed size", async () => {
  // The map and the marks are each capped at MAX_MAP_CHARS of JSON made only of fixed ASCII values; the roster at 12.
  const roster = await Promise.all(Array.from({ length: 12 }, async () => ({ d: crypto.randomUUID(), k: (await makeDeviceKeys()).publicKey })));
  const largest = { v: 1, map: "m".repeat(MAX_MAP_CHARS), marks: "k".repeat(MAX_MAP_CHARS), roster };
  expect(new TextEncoder().encode(JSON.stringify(largest)).length).toBeLessThanOrEqual(RECORD_BYTES - 4);
  const key = await importHouseholdKey(makeHouseholdKey());
  await expect(sealRecord(key, largest, { household: "h", epoch: 1, version: 1 })).resolves.toBeTruthy();
  await expect(sealRecord(key, { ...largest, map: "m".repeat(RECORD_BYTES) }, { household: "h", epoch: 1, version: 1 })).rejects.toThrow("record_too_large");
});
