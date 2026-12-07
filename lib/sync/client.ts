"use client";
/**
 * G3-SYNC in the browser (docs/sync/G3-SYNC-DESIGN.md). Keys are made and used here; only public keys,
 * wrapped keys and ciphertext are sent to /api/sync. The household slices are read and written only
 * through the member record (lib/member/browser.ts) and Team 3's strict readers.
 *
 * The server is not trusted with keys or with who is in the household:
 * - Each device keeps the current household key (non-extractable) and its fingerprint. A new epoch's key is
 *   accepted only if the previous key opens its link, and a key unwrapped from the server must match the
 *   fingerprint before it is passed on.
 * - A joiner's first key is checked by eight digits both adults compare.
 * - Who gets a new key on rotation comes from the roster inside the encrypted record, never from server rows.
 */
import { readMember, updateMember } from "../member/browser";
import type { MemberSchema } from "../member/types";
import { MARKS_SLICE, SLICE, isPersonId, readHouseholdMap, readHouseholdMarks, type PersonId } from "../household/state";
import {
  checkDigits, forget, importHouseholdKey, isPublicKey, keyFingerprint, makeDeviceKeys, makeHouseholdKey, makeRecoveryCode,
  openKeyLink, openRecord, safetyCode, sealKeyLink, sealRecord, unwrapForDevice, unwrapWithRecovery, wrapForDevice,
  wrapForRecovery,
} from "./crypto";
import { mergeHousehold, type Notice, type SyncedHousehold } from "./merge";

/* ---------- This device's sync record (IndexedDB "keepwise-sync") ---------- */

export interface DeviceRecord {
  household: string; device: string; privateKey: CryptoKey; publicKey: string;
  /** The newest epoch and version this device has seen: a lower one from the server is refused. */
  epoch: number; version: number;
  /** The last synced copy, for three-way merges. Null until the first sync after joining. */
  base: SyncedHousehold | null;
  /** The verified key for `epoch` (non-extractable) and its fingerprint. Absent until a joiner confirms. */
  key?: CryptoKey; fp?: string;
  /** Which person on the map this adult is. Null means the map's "you" entry (whoever made it). */
  viewer: PersonId | null;
}
const DB = "keepwise-sync";
const STORE = "device";
const ME = "me";
export const VIEWER_EVENT = "keepwise:sync-viewer";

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
/** Forget sharing on this browser: the key pair, keys and the last synced copy. The household plan itself stays. */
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

/* ---------- The record: the two slices plus the roster of approved devices ---------- */

export interface RosterEntry { d: string; k: string }
export interface Contents { household: SyncedHousehold; roster: RosterEntry[] }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function readContents(value: unknown): Contents | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const { v, map, marks, roster } = value as Record<string, unknown>;
  if (v !== 1 || Object.keys(value).length !== 4 || !Array.isArray(roster) || roster.length < 1 || roster.length > 12) return null;
  const entries = roster.filter((entry): entry is RosterEntry => typeof entry === "object" && entry !== null
    && Object.keys(entry).sort().join() === "d,k" && UUID.test((entry as RosterEntry).d) && isPublicKey((entry as RosterEntry).k));
  if (entries.length !== roster.length || new Set(entries.map(({ d }) => d)).size !== entries.length) return null;
  const m = readHouseholdMap(map); const k = readHouseholdMarks(marks);
  return m && k ? { household: { map: m, marks: k }, roster: entries } : null;
}
export const contents = (household: SyncedHousehold, roster: RosterEntry[]) => ({ v: 1, map: household.map, marks: household.marks, roster });
const plain = (value: SyncedHousehold) => JSON.stringify({ map: value.map, marks: value.marks });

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

/* ---------- Server state and keys ---------- */

export interface Member { id: string; status: "pending" | "active"; mine: boolean; publicKey: string; adult: string; adultId: string; joined: string }
interface ActiveState {
  status: "active"; household: string; epoch: number; version: number; iv: string; ciphertext: string;
  wrapped: unknown; keyEpoch: number; hasRecovery: boolean; rotate: boolean; devices: Member[]; links: Record<string, unknown>;
}
type ServerState = ActiveState | { status: "pending"; household: string } | { status: "none" };

async function activeState(me: DeviceRecord): Promise<ActiveState> {
  const state = await api<ServerState>({ action: "state", device: me.device });
  if (state.status !== "active" || state.household !== me.household) throw new SyncProblem("not_sharing");
  return state;
}

/**
 * The verified key for the server's current epoch. Follows the key links from this device's last verified key,
 * so a key the server made up is refused. Saves the new key on this device.
 */
async function currentKey(me: DeviceRecord, state: ActiveState): Promise<{ me: DeviceRecord; key: CryptoKey }> {
  if (!me.key || !me.fp) throw new SyncProblem("not_confirmed");
  if (state.epoch < me.epoch || (state.epoch === me.epoch && state.version < me.version)) throw new SyncProblem("rollback");
  if (state.epoch === me.epoch) return { me, key: me.key };
  let key = me.key; let fp = me.fp;
  for (let epoch = me.epoch + 1; epoch <= state.epoch; epoch += 1) {
    const raw = await openKeyLink(key, state.links[String(epoch)], me.household, epoch).catch(() => { throw new SyncProblem("key_unverified"); });
    try { key = await importHouseholdKey(raw); fp = await keyFingerprint(raw, me.household, epoch); }
    finally { forget(raw); }
  }
  const next = { ...me, key, fp, epoch: state.epoch };
  await saveDevice(next);
  return { me: next, key };
}

/** The raw current key, only to pass it on to a new device. Must match this device's fingerprint. */
async function verifiedRaw(me: DeviceRecord, state: ActiveState): Promise<Uint8Array<ArrayBuffer>> {
  if (state.keyEpoch !== state.epoch || me.epoch !== state.epoch) throw new SyncProblem("stale_key");
  const raw = await unwrapForDevice(state.wrapped, me.privateKey, { household: me.household, device: me.device, epoch: state.epoch });
  if (await keyFingerprint(raw, me.household, state.epoch) !== me.fp) { forget(raw); throw new SyncProblem("key_unverified"); }
  return raw;
}

async function openContents(key: CryptoKey, household: string, state: { epoch: number; version: number; iv: string; ciphertext: string }) {
  const value = readContents(await openRecord(key, { iv: state.iv, ct: state.ciphertext }, { household, epoch: state.epoch, version: state.version }));
  if (!value) throw new SyncProblem("record_rejected");
  return value;
}

/* ---------- Starting, joining, approving ---------- */

/** Start sharing this browser's household plan. A printed recovery code is optional. */
export async function startHousehold(schema: MemberSchema, withRecovery: boolean): Promise<{ recoveryCode: string | null }> {
  const local = readLocal(schema);
  if (!local) throw new SyncProblem("no_plan");
  const household = crypto.randomUUID(); const device = crypto.randomUUID();
  const keys = await makeDeviceKeys(); const raw = makeHouseholdKey();
  try {
    const key = await importHouseholdKey(raw); const fp = await keyFingerprint(raw, household, 1);
    const wrapped = await wrapForDevice(raw, keys.publicKey, { household, device, epoch: 1 });
    const sealed = await sealRecord(key, contents(local, [{ d: device, k: keys.publicKey }]), { household, epoch: 1, version: 1 });
    const recoveryCode = withRecovery ? makeRecoveryCode() : null;
    const recovery = recoveryCode ? await wrapForRecovery(raw, recoveryCode, household, 1) : null;
    await api({ action: "create", household, device, publicKey: keys.publicKey, wrapped, ...sealed, recovery });
    await saveDevice({ household, device, privateKey: keys.privateKey, publicKey: keys.publicKey, epoch: 1, version: 1, base: local, key, fp, viewer: null });
    return { recoveryCode };
  } finally { forget(raw); }
}

/** Use an invite link's token. Returns the join code to read out to the adult who approves. */
export async function joinHousehold(token: string): Promise<string> {
  const keys = await makeDeviceKeys();
  const joined = await api<{ household: string; device: string }>({ action: "join", token, publicKey: keys.publicKey });
  await saveDevice({ household: joined.household, device: joined.device, privateKey: keys.privateKey, publicKey: keys.publicKey,
    epoch: 0, version: 0, base: null, viewer: null });
  return safetyCode(joined.household, keys.publicKey);
}

/**
 * Approve a pending device after the people checked its join code. Adds it to the encrypted roster in the
 * same change. Returns the eight check digits the joiner's screen must also show.
 */
export async function approveDevice(target: Member): Promise<string> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const stored = await loadDevice(); if (!stored) throw new SyncProblem("not_sharing");
    const state = await activeState(stored);
    const pending = state.devices.find((device) => device.id === target.id && device.status === "pending");
    if (!pending || pending.publicKey !== target.publicKey) throw new SyncProblem("request_changed");
    const { me, key } = await currentKey(stored, state);
    const now = await openContents(key, me.household, state);
    const roster = [...now.roster.filter(({ d }) => d !== pending.id), { d: pending.id, k: pending.publicKey }];
    const raw = await verifiedRaw(me, state);
    try {
      const wrapped = await wrapForDevice(raw, pending.publicKey, { household: me.household, device: pending.id, epoch: state.epoch });
      const sealed = await sealRecord(key, contents(now.household, roster), { household: me.household, epoch: state.epoch, version: state.version + 1 });
      const result = await api<{ ok: boolean; version?: number }>({ action: "approve", device: me.device, target: pending.id, epoch: state.epoch, wrapped, base: state.version, ...sealed });
      if (!result.ok) continue;
      return checkDigits(me.fp!);
    } finally { forget(raw); }
  }
  throw new SyncProblem("busy");
}
export const declineDevice = async (target: string) => {
  const me = await loadDevice(); if (!me) throw new SyncProblem("not_sharing");
  await api({ action: "decline", device: me.device, target });
};
export const codeFor = (household: string, member: Member) => safetyCode(household, member.publicKey);

/** After approval, the joiner's check digits, from the key this device received. Nothing is used until confirmed. */
async function joinerCheck(me: DeviceRecord, state: ActiveState): Promise<string> {
  const raw = await unwrapForDevice(state.wrapped, me.privateKey, { household: me.household, device: me.device, epoch: state.keyEpoch });
  try { return checkDigits(await keyFingerprint(raw, me.household, state.keyEpoch)); } finally { forget(raw); }
}
/** The joiner pressed "The numbers match": keep this key from now on. */
export async function confirmJoin(expected: string): Promise<void> {
  const me = await loadDevice(); if (!me) throw new SyncProblem("not_sharing");
  const state = await activeState(me);
  const raw = await unwrapForDevice(state.wrapped, me.privateKey, { household: me.household, device: me.device, epoch: state.keyEpoch });
  try {
    const fp = await keyFingerprint(raw, me.household, state.keyEpoch);
    if (checkDigits(fp) !== expected || state.keyEpoch !== state.epoch) throw new SyncProblem("request_changed");
    await saveDevice({ ...me, key: await importHouseholdKey(raw), fp, epoch: state.epoch, version: 0 });
  } finally { forget(raw); }
}

export async function makeInvite(): Promise<{ token: string; expires: string }> {
  const me = await loadDevice(); if (!me) throw new SyncProblem("not_sharing");
  return api({ action: "invite", device: me.device });
}
export async function cancelInvites(): Promise<void> {
  const me = await loadDevice(); if (!me) throw new SyncProblem("not_sharing");
  await api({ action: "cancel-invites", device: me.device });
}

/** Which person on the map this adult is. Kept on this device only. */
export async function setViewer(viewer: PersonId | null): Promise<void> {
  const me = await loadDevice(); if (!me) throw new SyncProblem("not_sharing");
  if (viewer !== null && !isPersonId(viewer)) throw new SyncProblem("invalid");
  await saveDevice({ ...me, viewer });
  window.dispatchEvent(new Event(VIEWER_EVENT));
}

/* ---------- Syncing ---------- */

export type SyncStatus =
  | { kind: "off" }
  | { kind: "pending"; code: string }
  | { kind: "confirm"; check: string }
  | { kind: "removed" }
  | { kind: "synced"; household: string; members: Member[]; hasRecovery: boolean; notices: Notice[]; viewer: PersonId | null; map: SyncedHousehold["map"] };

/**
 * Bring this browser and the household record together: decrypt, merge, write locally, send if changed,
 * and rotate first if someone left or the server lists a device that is not on the roster.
 */
export async function syncNow(schema: MemberSchema): Promise<SyncStatus> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const stored = await loadDevice();
    if (!stored) return { kind: "off" };
    const state = await api<ServerState>({ action: "state", device: stored.device });
    if (state.status === "none") return { kind: "removed" };
    if (state.status === "pending") return { kind: "pending", code: await safetyCode(stored.household, stored.publicKey) };
    if (state.household !== stored.household) throw new SyncProblem("wrong_household");
    if (!stored.key) return { kind: "confirm", check: await joinerCheck(stored, state) };

    const { me, key } = await currentKey(stored, state);
    const remote = await openContents(key, me.household, state);
    if (!remote.roster.some(({ d, k }) => d === me.device && k === me.publicKey)) throw new SyncProblem("not_on_roster");
    const local = readLocal(schema);
    // First sync after joining: the household's plan replaces this browser's (the join screen said so).
    const { value, notices } = me.base === null || local === null
      ? { value: remote.household, notices: [] as Notice[] } : mergeHousehold(me.base, local, remote.household);
    if (local === null || plain(value) !== plain(local)) writeLocal(schema, value);

    const rogue = state.devices.filter((device) => device.status === "active"
      && !remote.roster.some(({ d, k }) => d === device.id && k === device.publicKey)).map(({ id }) => id);
    if (state.rotate || rogue.length) {
      if (!await rotate(me, state, key, value, remote.roster, rogue)) continue;
      return { kind: "synced", household: me.household, members: state.devices.filter(({ id }) => !rogue.includes(id)),
        hasRecovery: false, notices, viewer: me.viewer, map: value.map };
    }
    let version = state.version;
    if (plain(value) !== plain(remote.household)) {
      const sealed = await sealRecord(key, contents(value, remote.roster), { household: me.household, epoch: state.epoch, version: version + 1 });
      const put = await api<{ ok: boolean; version?: number }>({ action: "put", device: me.device, epoch: state.epoch, base: version, ...sealed });
      if (!put.ok) continue;
      version = put.version!;
    }
    await saveDevice({ ...me, version, base: value });
    return { kind: "synced", household: me.household, members: state.devices, hasRecovery: state.hasRecovery, notices, viewer: me.viewer, map: value.map };
  }
  throw new SyncProblem("busy");
}

/**
 * New key for everyone left on the roster, linked to the old key, the record re-sealed under it, sent as one
 * change. Server rows that are not on the roster get nothing and are removed. False if the household moved on.
 */
async function rotate(me: DeviceRecord, state: ActiveState, key: CryptoKey, value: SyncedHousehold, roster: RosterEntry[], remove: string[]): Promise<boolean> {
  const active = state.devices.filter((device) => device.status === "active");
  const keep = roster.filter(({ d, k }) => !remove.includes(d) && active.some((device) => device.id === d && device.publicKey === k));
  if (!keep.some(({ d }) => d === me.device)) throw new SyncProblem("not_on_roster");
  const drop = active.filter((device) => !keep.some(({ d }) => d === device.id)).map(({ id }) => id);
  const epoch = state.epoch + 1; const raw = makeHouseholdKey();
  try {
    const wraps: Record<string, unknown> = {};
    for (const { d, k } of keep) wraps[d] = await wrapForDevice(raw, k, { household: me.household, device: d, epoch });
    const next = await importHouseholdKey(raw);
    const sealed = await sealRecord(next, contents(value, keep), { household: me.household, epoch, version: state.version + 1 });
    const link = await sealKeyLink(key, raw, me.household, epoch);
    const result = await api<{ ok: boolean; version?: number }>({ action: "rotate", device: me.device, remove: [...new Set([...remove, ...drop])],
      epoch, base: state.version, ...sealed, wraps, recovery: null, link });
    if (!result.ok) return false;
    await saveDevice({ ...me, key: next, fp: await keyFingerprint(raw, me.household, epoch), epoch, version: result.version!, base: value });
    return true;
  } finally { forget(raw); }
}

/** Remove devices (one, or every device of one adult) and rotate the key so they get nothing new. */
export async function removeDevices(schema: MemberSchema, ids: string[]): Promise<void> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    await syncNow(schema);
    const stored = await loadDevice(); if (!stored) throw new SyncProblem("not_sharing");
    if (ids.includes(stored.device)) throw new SyncProblem("use_leave");
    const state = await activeState(stored);
    const { me, key } = await currentKey(stored, state);
    const now = await openContents(key, me.household, state);
    const value = readLocal(schema) ?? now.household;
    if (await rotate(me, state, key, value, now.roster, ids.filter((id) => state.devices.some((device) => device.id === id)))) return;
  }
  throw new SyncProblem("busy");
}

/** Leave: this browser, or every device of mine. The plan stays in this browser unless `clearPlan`. */
export async function leaveHousehold(schema: MemberSchema, everywhere: boolean, clearPlan: boolean): Promise<void> {
  const me = await loadDevice();
  if (me) await api({ action: "leave", device: me.device, everywhere });
  await forgetDevice();
  window.dispatchEvent(new Event(VIEWER_EVENT));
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
  const found = await api<{ household: string; epoch: number; recovery: unknown; version: number; iv: string; ciphertext: string }>({ action: "recovery" });
  const raw = await unwrapWithRecovery(found.recovery, code, found.household, found.epoch).catch(() => { throw new SyncProblem("wrong_code"); });
  try {
    const key = await importHouseholdKey(raw);
    const now = await openContents(key, found.household, found);
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const wrapped = await wrapForDevice(raw, keys.publicKey, { household: found.household, device, epoch: found.epoch });
    const sealed = await sealRecord(key, contents(now.household, [...now.roster, { d: device, k: keys.publicKey }]),
      { household: found.household, epoch: found.epoch, version: found.version + 1 });
    const result = await api<{ ok: boolean; version?: number }>({ action: "recover", household: found.household, device, publicKey: keys.publicKey,
      epoch: found.epoch, wrapped, base: found.version, ...sealed });
    if (!result.ok) throw new SyncProblem("busy");
    await saveDevice({ household: found.household, device, privateKey: keys.privateKey, publicKey: keys.publicKey, epoch: found.epoch,
      version: result.version!, base: null, key, fp: await keyFingerprint(raw, found.household, found.epoch), viewer: null });
  } finally { forget(raw); }
}
