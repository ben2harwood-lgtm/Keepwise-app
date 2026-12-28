/**
 * G3-SYNC end to end, short of the browser: two adults' devices run the real crypto, merge and server
 * handler (lib/sync/server.ts) through supabase-js, the local stand-in and real PostgreSQL.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { startStack } from "../scripts/local-stack/stack.mjs";
import { KEYS } from "../scripts/local-stack/config.mjs";
import {
  checkDigits, forget, importHouseholdKey, keyFingerprint, makeDeviceKeys, makeHouseholdKey, openRecord, safetyCode, verifyKeyLink,
  sealKeyLink, sealRecord, unwrapForDevice, wrapForDevice, type DeviceKeys,
} from "../lib/sync/crypto";
import { contents, newInviteCode, readContents, type RosterEntry } from "../lib/sync/client";
import { handleSync, readSyncRequest } from "../lib/sync/server";
import { mergeHousehold, type SyncedHousehold } from "../lib/sync/merge";
import { markDone, splitHousehold, startMap, tagEveryone, updatePerson, type HouseholdMap } from "../lib/household/state";

let stack: Awaited<ReturnType<typeof startStack>>;
let db: SupabaseClient;
const freePort = () => new Promise<number>((resolve, reject) => {
  const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
    const { port } = probe.address() as AddressInfo; probe.close(() => resolve(port));
  });
});
beforeAll(async () => {
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "sync-flow"), pgPort: await freePort(), apiPort: 0,
    appUrl: "http://localhost:3996", reset: false });
  db = createClient(stack.apiUrl, KEYS.service, { auth: { persistSession: false } });
});
afterAll(async () => { await stack?.stop(); });

async function adult() {
  const subject = randomUUID();
  const result = await stack.sql("insert into users (email, auth_subject) values ($1, $2) returning id", [`flow-${subject}@example.test`, subject]);
  return ((Array.isArray(result) ? result : result.rows) as { id: string }[])[0].id;
}
/** Every call goes through the same strict reader and handler as the route. */
async function send(user: string, body: Record<string, unknown>, canStart = true) {
  const request = readSyncRequest(body);
  if (!request) throw new Error(`refused shape: ${String(body.action)}`);
  const result = await handleSync(db, user, request, canStart);
  if (result.status !== 200) throw new Error(String(result.body.error));
  return result.body as Record<string, any>;
}
const pack = (map: HouseholdMap): SyncedHousehold => { const [m, marks] = splitHousehold(map); return { map: tagEveryone(m), marks }; };

interface Device { user: string; id: string; keys: DeviceKeys }
async function read(device: Device, household: string) {
  const state = await send(device.user, { action: "state", device: device.id });
  const raw = await unwrapForDevice(state.wrapped, device.keys.privateKey, { household, device: device.id, epoch: state.epoch });
  const key = await importHouseholdKey(raw); forget(raw);
  const opened = readContents(await openRecord(key, { iv: state.iv, ct: state.ciphertext }, { household, epoch: state.epoch, version: state.version }))!;
  return { state, key, value: opened.household, roster: opened.roster };
}

describe("encrypted household sync, two adults", () => {
  it("starts, invites, checks the code, approves, merges a clash, removes and rotates", async () => {
    const today = "2026-12-07";
    const base = pack(startMap({ adults: ["partner"], children: ["11-12"], older: [] }, today));

    // Adult A starts sharing.
    const a: Device = { user: await adult(), id: randomUUID(), keys: await makeDeviceKeys() };
    const household = randomUUID(); const raw = makeHouseholdKey();
    const wrapped = await wrapForDevice(raw, a.keys.publicKey, { household, device: a.id, epoch: 1 });
    const sealed = await sealRecord(await importHouseholdKey(raw), contents(base, [{ d: a.id, k: a.keys.publicKey }]), { household, epoch: 1, version: 1 });
    const aCheck = checkDigits(await keyFingerprint(raw, household, 1));
    forget(raw);
    await expect(send(a.user, { action: "create", household, device: a.id, publicKey: a.keys.publicKey, wrapped, ...sealed, recovery: null, recoveryCheck: null }, false))
      .rejects.toThrow("membership_required");
    await send(a.user, { action: "create", household, device: a.id, publicKey: a.keys.publicKey, wrapped, ...sealed, recovery: null, recoveryCheck: null });

    // A invites B. B joins with a fresh key pair and is pending, with nothing to read.
    // The browser makes the code and sends only its hash; the server keeps no code and returns none.
    const { token, tokenHash } = await newInviteCode();
    const invited = await send(a.user, { action: "invite", device: a.id, tokenHash });
    expect(Object.keys(invited)).toEqual(["expires"]);
    expect(JSON.stringify(invited)).not.toContain(token);
    await expect(send(a.user, { action: "invite", device: a.id })).rejects.toThrow("refused shape: invite");
    const bKeys = await makeDeviceKeys(); const bUser = await adult();
    const joined = await send(bUser, { action: "join", token, publicKey: bKeys.publicKey }, false);
    const b: Device = { user: bUser, id: joined.device, keys: bKeys };
    expect(await send(b.user, { action: "state", device: b.id })).toEqual({ status: "pending", household });

    // Both screens show the same code; A approves after checking it.
    const seen = (await send(a.user, { action: "state", device: a.id })).devices.find((d: { id: string }) => d.id === b.id);
    expect(await safetyCode(household, seen.publicKey)).toBe(await safetyCode(household, b.keys.publicKey));
    const forB = await read(a, household);
    const exported = await unwrapForDevice(forB.state.wrapped, a.keys.privateKey, { household, device: a.id, epoch: 1 });
    const roster: RosterEntry[] = [...forB.roster, { d: b.id, k: seen.publicKey }];
    expect(await send(a.user, { action: "approve", device: a.id, target: b.id, epoch: 1, base: forB.state.version,
      wrapped: await wrapForDevice(exported, seen.publicKey, { household, device: b.id, epoch: 1 }),
      ...await sealRecord(forB.key, contents(forB.value, roster), { household, epoch: 1, version: 2 }) })).toEqual({ ok: true, version: 2 });
    forget(exported);
    // B's check digits, from the key it received, match the ones A's screen shows.
    const bState = await send(b.user, { action: "state", device: b.id });
    const bRaw = await unwrapForDevice(bState.wrapped, b.keys.privateKey, { household, device: b.id, epoch: 1 });
    expect(checkDigits(await keyFingerprint(bRaw, household, 1))).toBe(aCheck);
    forget(bRaw);
    const bRead = await read(b, household);
    expect(bRead.value).toEqual(forB.value);
    expect(bRead.roster.map(({ d }) => d)).toEqual([a.id, b.id]);

    // Both edit from version 1. A writes first; B clashes, merges and writes.
    const aEdit = pack(markDone({ ...base.map, marks: {} } as HouseholdMap, "codeword", 1, today));
    const s1 = await read(a, household);
    expect(await send(a.user, { action: "put", device: a.id, epoch: 1, base: 2,
      ...await sealRecord(s1.key, contents(aEdit, s1.roster), { household, epoch: 1, version: 3 }) })).toEqual({ ok: true, version: 3 });
    const bEdit = pack(updatePerson({ ...base.map, marks: {} } as HouseholdMap, "p2", { devices: ["iphone"] }));
    const sB = await read(b, household);
    expect(await send(b.user, { action: "put", device: b.id, epoch: 1, base: 2,
      ...await sealRecord(sB.key, contents(bEdit, sB.roster), { household, epoch: 1, version: 3 }) })).toMatchObject({ ok: false, reason: "clash" });
    const latest = await read(b, household);
    const merged = mergeHousehold(base, bEdit, { map: latest.value.map, marks: latest.value.marks }).value;
    await send(b.user, { action: "put", device: b.id, epoch: 1, base: 3, ...await sealRecord(latest.key, contents(merged, latest.roster), { household, epoch: 1, version: 4 }) });
    const both = (await read(a, household)).value;
    expect(both.marks.marks.codeword).toBe(`${today}/1`);
    expect(both.map.people.find((p) => p.id === "p2")?.devices).toEqual(["iphone"]);

    // A removes B: new key for A only, linked to the old key; B can no longer read, and its old key opens nothing new.
    const before = await read(a, household);
    const next = makeHouseholdKey();
    const rotated = await send(a.user, { action: "rotate", device: a.id, remove: [b.id], epoch: 2, base: before.state.version,
      ...await sealRecord(await importHouseholdKey(next), contents(both, [{ d: a.id, k: a.keys.publicKey }]), { household, epoch: 2, version: before.state.version + 1 }),
      wraps: { [a.id]: await wrapForDevice(next, a.keys.publicKey, { household, device: a.id, epoch: 2 }) }, recovery: null,
      link: await sealKeyLink(before.key, next, household, 2), removeAdults: [] });
    expect(rotated).toMatchObject({ ok: true, epoch: 2 });
    expect(await send(b.user, { action: "state", device: b.id })).toEqual({ status: "none" });
    const now = await send(a.user, { action: "state", device: a.id });
    await expect(openRecord(latest.key, { iv: now.iv, ct: now.ciphertext }, { household, epoch: 2, version: now.version })).rejects.toThrow("record_rejected");
    expect((await read(a, household)).value).toEqual(both);
    // A device that held epoch 1 accepts the epoch 2 key only through the link.
    expect(await verifyKeyLink(before.key, now.links["2"], next, household, 2)).toBe(true);
    forget(next);
  });
});
