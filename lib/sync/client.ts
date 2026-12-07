"use client";
/**
 * G3-SYNC in the browser (docs/sync/G3-SYNC-DESIGN.md). Keys are made and used here; only public keys,
 * wrapped keys and ciphertext are sent to /api/sync. The household slices are read and written only
 * through the member record (lib/member/browser.ts) and Team 3's strict readers.
 */
import { readMember, updateMember } from "../member/browser";
import type { MemberSchema } from "../member/types";
import { MARKS_SLICE, SLICE, readHouseholdMap, readHouseholdMarks } from "../household/state";
import {
  forget, makeDeviceKeys, makeHouseholdKey, makeRecoveryCode, openRecord, safetyCode, sealRecord, unwrapForDevice,
  unwrapWithRecovery, importHouseholdKey, wrapForDevice, wrapForRecovery, type Sealed,
} from "./crypto";
import { mergeHousehold, type Notice, type SyncedHousehold } from "./merge";

/* ---------- This device's sync record (IndexedDB "keepwise-sync") ---------- */

export interface DeviceRecord {
  household: string; device: string; privateKey: CryptoKey; publicKey: string;
  /** The newest epoch and version this device has seen: a lower one from the server is refused. */
  epoch: number; version: number;
  /** The last synced copy, for three-way merges. Null until the first sync after joining. */
  base: SyncedHousehold | null;
}
const DB = "keepwise-sync";
const STORE = "device";
const ME = "me";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => { request.result.createObjectStore(STORE); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function inStore<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = work(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result as T);
      tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
export const loadDevice = () => inStore<DeviceRecord | undefined>("readonly", (store) => store.get(ME));
const saveDevice = (record: DeviceRecord) => inStore<unknown>("readwrite", (store) => store.put(record, ME));
/** Forget sharing on this browser: the key pair and the last synced copy. The household plan itself stays. */
export function forgetDevice(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB);
    request.onsuccess = () => resolve(); request.onerror = () => reject(request.error); request.onblocked = () => resolve();
  });
}

/* ---------- Server calls ---------- */

export class SyncProblem extends Error {}
async function api<T = Record<string, unknown>>(body: Record<string, unknown>): Promise<T> {
  const response = await fetch("/api/sync", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store", credentials: "same-origin",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new SyncProblem(typeof data?.error === "string" ? data.error : "sync_unavailable");
  return data as T;
}

/* ---------- The household slices in this browser ---------- */

function readLocal(schema: MemberSchema): SyncedHousehold | null {
  const member = readMember(schema);
  if (member.version !== 2) return null;
  const map = member.slices[SLICE] === undefined ? null : readHouseholdMap(member.slices[SLICE]);
  if (!map) return null;
  const marks = member.slices[MARKS_SLICE] === undefined ? { version: 1 as const, marks: {} } : readHouseholdMarks(member.slices[MARKS_SLICE]);
  return marks ? { map, marks } : null;
}
function writeLocal(schema: MemberSchema, value: SyncedHousehold): void {
  updateMember(schema, (member) => {
    if (member.version !== 2) throw new Error("Not opted in");
    const slices = { ...member.slices, [SLICE]: value.map } as typeof member.slices;
    if (Object.keys(value.marks.marks).length) slices[MARKS_SLICE] = value.marks; else delete slices[MARKS_SLICE];
    return { ...member, slices };
  });
}
function readSynced(value: unknown): SyncedHousehold | null {
  if (typeof value !== "object" || value === null) return null;
  const { v, map, marks } = value as Record<string, unknown>;
  const m = readHouseholdMap(map); const k = readHouseholdMarks(marks);
  return v === 1 && m && k && Object.keys(value).length === 3 ? { map: m, marks: k } : null;
}
const plain = (value: SyncedHousehold) => ({ v: 1, map: value.map, marks: value.marks });

/* ---------- Starting, joining, approving ---------- */

export interface Started { recoveryCode: string | null }

/** Start sharing this browser's household plan. A printed recovery code is optional. */
export async function startHousehold(schema: MemberSchema, withRecovery: boolean): Promise<Started> {
  const local = readLocal(schema);
  if (!local) throw new SyncProblem("no_plan");
  const household = crypto.randomUUID(); const device = crypto.randomUUID();
  const keys = await makeDeviceKeys(); const raw = makeHouseholdKey();
  try {
    const wrapped = await wrapForDevice(raw, keys.publicKey, { household, device, epoch: 1 });
    const sealed = await sealRecord(await importHouseholdKey(raw), plain(local), { household, epoch: 1, version: 1 });
    const recoveryCode = withRecovery ? makeRecoveryCode() : null;
    const recovery = recoveryCode ? await wrapForRecovery(raw, recoveryCode, household, 1) : null;
    await api({ action: "create", household, device, publicKey: keys.publicKey, wrapped, ...sealed, recovery });
    await saveDevice({ household, device, privateKey: keys.privateKey, publicKey: keys.publicKey, epoch: 1, version: 1, base: local });
    return { recoveryCode };
  } finally { forget(raw); }
}

/** Use an invite link's token. Returns the safety code to read out to the adult who approves. */
export async function joinHousehold(token: string): Promise<string> {
  const keys = await makeDeviceKeys();
  const joined = await api<{ household: string; device: string }>({ action: "join", token, publicKey: keys.publicKey });
  await saveDevice({ household: joined.household, device: joined.device, privateKey: keys.privateKey, publicKey: keys.publicKey, epoch: 0, version: 0, base: null });
  return safetyCode(joined.household, keys.publicKey);
}

export interface Member { id: string; status: "pending" | "active"; mine: boolean; publicKey: string; adult: string; adultId: string; joined: string }
interface ActiveState {
  status: "active"; household: string; epoch: number; version: number; iv: string; ciphertext: string;
  wrapped: unknown; keyEpoch: number; hasRecovery: boolean; rotate: boolean; devices: Member[];
}
type ServerState = ActiveState | { status: "pending"; household: string } | { status: "none" };

async function householdKey(me: DeviceRecord, state: ActiveState): Promise<Uint8Array<ArrayBuffer>> {
  if (state.keyEpoch !== state.epoch) throw new SyncProblem("stale_key");
  return unwrapForDevice(state.wrapped, me.privateKey, { household: me.household, device: me.device, epoch: state.epoch });
}

/** Approve a pending device after the people checked the safety code matches. */
export async function approveDevice(target: Member): Promise<void> {
  const me = await loadDevice(); if (!me) throw new SyncProblem("not_sharing");
  const state = await api<ServerState>({ action: "state", device: me.device });
  if (state.status !== "active" || state.household !== me.household) throw new SyncProblem("not_sharing");
  const pending = state.devices.find((device) => device.id === target.id && device.status === "pending");
  if (!pending || pending.publicKey !== target.publicKey) throw new SyncProblem("request_changed");
  const raw = await householdKey(me, state);
  try {
    const wrapped = await wrapForDevice(raw, pending.publicKey, { household: me.household, device: pending.id, epoch: state.epoch });
    await api({ action: "approve", device: me.device, target: pending.id, epoch: state.epoch, wrapped });
  } finally { forget(raw); }
}
export const declineDevice = async (target: string) => {
  const me = await loadDevice(); if (!me) throw new SyncProblem("not_sharing");
  await api({ action: "decline", device: me.device, target });
};
export const codeFor = (household: string, member: Member) => safetyCode(household, member.publicKey);

export async function makeInvite(): Promise<{ token: string; expires: string }> {
  const me = await loadDevice(); if (!me) throw new SyncProblem("not_sharing");
  return api({ action: "invite", device: me.device });
}
export async function cancelInvites(): Promise<void> {
  const me = await loadDevice(); if (!me) throw new SyncProblem("not_sharing");
  await api({ action: "cancel-invites", device: me.device });
}

/* ---------- Syncing ---------- */

export type SyncStatus =
  | { kind: "off" }
  | { kind: "pending"; code: string }
  | { kind: "removed" }
  | { kind: "synced"; household: string; members: Member[]; hasRecovery: boolean; notices: Notice[] };

/**
 * Bring this browser and the household record together: decrypt, merge, write locally, send if changed,
 * and rotate first if someone left. Retries a clash a few times, then gives up until next time.
 */
export async function syncNow(schema: MemberSchema): Promise<SyncStatus> {
  const me = await loadDevice();
  if (!me) return { kind: "off" };
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const state = await api<ServerState>({ action: "state", device: me.device });
    if (state.status === "none") return { kind: "removed" };
    if (state.status === "pending") return { kind: "pending", code: await safetyCode(me.household, me.publicKey) };
    if (state.household !== me.household) throw new SyncProblem("wrong_household");
    if (state.epoch < me.epoch || (state.epoch === me.epoch && state.version < me.version)) throw new SyncProblem("rollback");

    const raw = await householdKey(me, state);
    try {
      const key = await importHouseholdKey(raw);
      const remote = readSynced(await openRecord(key, { iv: state.iv, ct: state.ciphertext },
        { household: me.household, epoch: state.epoch, version: state.version }));
      if (!remote) throw new SyncProblem("record_rejected");
      const local = readLocal(schema);
      // First sync after joining: the household's plan replaces this browser's (the join screen said so).
      const { value, notices } = me.base === null || local === null ? { value: remote, notices: [] as Notice[] } : mergeHousehold(me.base, local, remote);
      if (local === null || JSON.stringify(plain(value)) !== JSON.stringify(plain(local))) writeLocal(schema, value);
      const changed = JSON.stringify(plain(value)) !== JSON.stringify(plain(remote));

      if (state.rotate) {
        const rotated = await rotate(me, state, value, []);
        if (!rotated) continue;
        return { kind: "synced", household: me.household, members: rotated.members, hasRecovery: false, notices };
      }
      let version = state.version;
      if (changed) {
        const sealed: Sealed = await sealRecord(key, plain(value), { household: me.household, epoch: state.epoch, version: version + 1 });
        const put = await api<{ ok: boolean; version?: number; reason?: string }>({ action: "put", device: me.device, epoch: state.epoch, base: version, ...sealed });
        if (!put.ok) continue;
        version = put.version!;
      }
      await saveDevice({ ...me, epoch: state.epoch, version, base: value });
      return { kind: "synced", household: me.household, members: state.devices, hasRecovery: state.hasRecovery, notices };
    } finally { forget(raw); }
  }
  throw new SyncProblem("busy");
}

/** New key for everyone left, the record re-sealed under it, sent as one change. Null if the household moved on. */
async function rotate(me: DeviceRecord, state: ActiveState, value: SyncedHousehold, remove: string[]): Promise<{ members: Member[] } | null> {
  const keep = state.devices.filter((device) => device.status === "active" && !remove.includes(device.id));
  const epoch = state.epoch + 1; const raw = makeHouseholdKey();
  try {
    const wraps: Record<string, unknown> = {};
    for (const device of keep) wraps[device.id] = await wrapForDevice(raw, device.publicKey, { household: me.household, device: device.id, epoch });
    const sealed = await sealRecord(await importHouseholdKey(raw), plain(value), { household: me.household, epoch, version: state.version + 1 });
    const result = await api<{ ok: boolean; version?: number }>({ action: "rotate", device: me.device, remove, epoch, base: state.version, ...sealed, wraps, recovery: null });
    if (!result.ok) return null;
    await saveDevice({ ...me, epoch, version: result.version!, base: value });
    return { members: state.devices.filter((device) => !remove.includes(device.id)) };
  } finally { forget(raw); }
}

/** Remove devices (one, or every device of one adult) and rotate the key so they get nothing new. */
export async function removeDevices(schema: MemberSchema, ids: string[]): Promise<void> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    await syncNow(schema);
    const me = await loadDevice(); if (!me) throw new SyncProblem("not_sharing");
    if (ids.includes(me.device)) throw new SyncProblem("use_leave");
    const state = await api<ServerState>({ action: "state", device: me.device });
    if (state.status !== "active") throw new SyncProblem("not_sharing");
    const value = readLocal(schema) ?? me.base;
    if (!value) throw new SyncProblem("no_plan");
    if (await rotate(me, state, value, ids.filter((id) => state.devices.some((device) => device.id === id)))) return;
  }
  throw new SyncProblem("busy");
}

/** Leave: this browser, or every device of mine. The plan stays in this browser unless `clearPlan`. */
export async function leaveHousehold(schema: MemberSchema, everywhere: boolean, clearPlan: boolean): Promise<void> {
  const me = await loadDevice();
  if (me) await api({ action: "leave", device: me.device, everywhere });
  await forgetDevice();
  if (clearPlan) {
    updateMember(schema, (member) => {
      if (member.version !== 2) return member;
      const slices = { ...member.slices }; delete slices[SLICE]; delete slices[MARKS_SLICE];
      return { ...member, slices };
    });
  }
}

/** After losing every device: a signed-in adult rejoins on this browser with the printed recovery code. */
export async function restoreWithCode(code: string): Promise<void> {
  const found = await api<{ household: string; epoch: number; recovery: unknown }>({ action: "recovery" });
  const raw = await unwrapWithRecovery(found.recovery, code, found.household, found.epoch).catch(() => { throw new SyncProblem("wrong_code"); });
  try {
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const wrapped = await wrapForDevice(raw, keys.publicKey, { household: found.household, device, epoch: found.epoch });
    await api({ action: "recover", household: found.household, device, publicKey: keys.publicKey, epoch: found.epoch, wrapped });
    await saveDevice({ household: found.household, device, privateKey: keys.privateKey, publicKey: keys.publicKey, epoch: 0, version: 0, base: null });
  } finally { forget(raw); }
}
