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
// Every write sharing makes to this browser's household record (the plan, its marks and programmes) runs inside the household
// lock (lib/household/lock.ts), with its last checks inside the lock too: a save, restore or clear in another tab waits for it,
// and it waits for them. Nothing here asks for the lock while holding it. See `underHouseholdLock`.
import { readMember, updateMemberHeld, withHouseholdLock } from "../member/browser";
import { canHoldHouseholdLock } from "../household/lock";
import { SHARING_HINT } from "./hint-key";
import type { MemberSchema } from "../member/types";
import { portableMap, MARKS_SLICE, OUTSIDE_VIEWER, SLICE, SYNC_SLICE, isPersonId, readHouseholdMap, readHouseholdMarks, readHouseholdSync, tagEveryone, type PersonId, type StoredMap } from "../household/state";
import { EMPTY, PROGRAMMES_SLICE, readProgrammes } from "../programmes/state";
import {
  checkDigits, forget, importHouseholdKey, sameKey, toBase64, isPublicKey, keyFingerprint, makeDeviceKeys, makeHouseholdKey, makeRecoveryCode as newRecoveryCode,
  openRecord, recoveryCheck, recoveryProof, safetyCode, sealKeyLink, verifyKeyLink, sealRecord, unwrapForDevice, unwrapWithRecovery,
  wrapForDevice, wrapForRecovery,
} from "./crypto";
import { mergeHousehold, renumberAll, type Notice, type SyncedHousehold } from "./merge";

/* ---------- This device's sync record (IndexedDB "keepwise-sync") ---------- */

export interface DeviceRecord {
  household: string; device: string; privateKey: CryptoKey; publicKey: string;
  /** The newest epoch and version this device has seen: a lower one from the server is refused. */
  epoch: number; version: number;
  /** The last synced copy, for three-way merges. Null until the first sync after joining. */
  base: SyncedHousehold | null;
  /** The verified key for `epoch` (non-extractable) and its fingerprint. Absent until a joiner confirms. */
  key?: CryptoKey; fp?: string;
  /**
   * Which person on the map this adult is. Null means the map's "you" entry (whoever made it); OUTSIDE_VIEWER means
   * they said they aren't on the map, so nobody reads as "You".
   */
  viewer: PersonId | null;
  /**
   * False until the adult says which person they are: a browser that joined or recovered must choose before the
   * map is shown, or it would read as the map's "you" entry (the adult who made it). True for the browser that made
   * the map, and once chosen. (Sharing has never been served live, so every record carries it.)
   */
  viewerChosen?: boolean;
  /**
   * Who the chosen person was when chosen: their role and relation ("adult:partner"). A person id can be handed to
   * someone new (remove the partner, add a grandparent, before this browser syncs), so a synced map whose person
   * under that id no longer matches asks this adult to choose again rather than show the newcomer as "You"
   * (Astra, PR 76 round 7). Absent for the maker (null) and "not on this map".
   */
  viewerAs?: string;
  /**
   * The plan was cleared in this browser while it still shared. From then on nothing is merged or sent (an old
   * base must never be merged against a new map, which would read as everyone removed) until sharing is stopped.
   */
  cleared?: boolean;
  /**
   * A result the server accepted that this browser's plan doesn't hold yet: `from` is the plan as read when the
   * merge was made, `to` the accepted value (the new base). Finished before anything else, so a failed local write
   * never leaves the base ahead of the plan here (which the next merge would read as deletions or new people).
   */
  pending?: { from: SyncedHousehold | null; to: SyncedHousehold; replace: boolean; id?: string } | null;
  /** This browser's plan at its first unconfirmed send (the next merge's ancestor for local additions). */
  sent?: SyncedHousehold | null;
}
const DB = "keepwise-sync";
const STORE = "device";
const ME = "me";
export const VIEWER_EVENT = "keepwise:sync-viewer";
/** Other tabs and windows of this browser are told when this browser starts, changes or stops sharing. */
export const RECORD_CHANNEL = "keepwise-sync-record";
function announce(): void {
  try { const channel = new BroadcastChannel(RECORD_CHANNEL); channel.postMessage("changed"); channel.close(); } catch { /* none here */ }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(VIEWER_EVENT));
}

/**
 * A note every window of this browser can read at once (and is told of by the "storage" event, even without
 * BroadcastChannel): this browser is starting to share the household plan, or shares it. A window that still
 * says "kept in this browser only" checks it before saving any change, so nothing made under that promise is sent
 * (lib/sync/viewer.ts, components/household/HouseholdApp.tsx). The sharing record itself stays in IndexedDB.
 */
export { SHARING_HINT };
/**
 * A start that never finished (the tab closed mid-way) stops holding other windows after this long without a beat.
 * The starting window renews the note every START_BEAT_MS while it waits, so a slow start keeps holding them; a start
 * whose beats lapsed (the tab was frozen) is undone rather than finished (Astra, PR 76 round 7).
 */
export const STALE_START_MS = 10 * 60_000;
export const START_BEAT_MS = 60_000;
export type SharingHint = { state: "starting" | "shared"; at: number };
export function sharingHint(now = Date.now()): SharingHint | null {
  try {
    const value = JSON.parse(window.localStorage.getItem(SHARING_HINT) ?? "null") as SharingHint | null;
    if (!value || (value.state !== "starting" && value.state !== "shared") || typeof value.at !== "number") return null;
    return value.state === "starting" && now - value.at > STALE_START_MS ? null : value;
  } catch { return null; }
}
function setHint(state: SharingHint["state"], at = Date.now()): void {
  try { window.localStorage.setItem(SHARING_HINT, JSON.stringify({ state, at })); } catch { /* storage blocked */ }
}
function clearHint(): void {
  try { window.localStorage.removeItem(SHARING_HINT); } catch { /* storage blocked */ }
}
/**
 * A "shares" note left behind with no sharing record (site data partly cleared): forgotten, but only when the read
 * that found no record began after the note was written, since an enrolment writes the note after the record.
 */
export function forgetStaleHint(readBegan: number): void {
  const hint = sharingHint();
  if (hint?.state === "shared" && hint.at < readBegan) clearHint();
}
/**
 * Runs a sharing write to this browser's household record holding the household lock, with its checks inside: `work` may
 * await reads of the sharing record (IndexedDB) first, but must make its last check and its write with nothing awaited
 * in between. Never called while holding the lock. Without Web Locks nothing is written: sharing's checks wait on the
 * network and on IndexedDB, so two tabs could each read the same plan and write over each other's saved choices
 * (Astra roll-93 Q02 J01-3). Such a browser can't start, join or recover sharing either (`needLocks`).
 */
async function underHouseholdLock<T>(work: () => Promise<T> | T): Promise<T> {
  needLocks();
  return await withHouseholdLock(work);
}
/** Refuses, before anything is sent or written, in a browser without Web Locks (Astra roll-93 Q02 J01-3). */
function needLocks(): void {
  if (!canHoldHouseholdLock()) throw new SyncProblem("no_locks");
}
/** Ask every sharing view in this window to look again now. */
export const recheckSharing = () => { if (typeof window !== "undefined") window.dispatchEvent(new Event(VIEWER_EVENT)); };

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
/**
 * Change fields of this browser's existing record, applied to the record as it is now (inside one transaction),
 * so a slow write from one tab can't undo a newer viewer choice, version or clear from another. Refused when the
 * record is gone or is another device's (sharing was stopped meanwhile), so a request still in flight can never
 * bring stopped sharing back. A clear is never undone here, and the epoch and version never go backwards.
 */
export async function updateDevice(device: string, patch: Partial<Omit<DeviceRecord, "device" | "household">>,
  expect: Pick<Partial<DeviceRecord>, "pending" | "base" | "sent"> = {}): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      const read = store.get(ME);
      let refused: "" | "not_sharing" | "stale" = ""; let changed = false;
      read.onsuccess = () => {
        const current = read.result as DeviceRecord | undefined;
        const sameEpoch = patch.epoch === undefined || patch.epoch === current?.epoch;
        // A result older than what another tab already stored is refused (its base and plan would undo newer changes).
        const stale = !!current && sameEpoch && patch.version !== undefined && patch.version < current.version;
        if (current?.device !== device) { refused = "not_sharing"; tx.abort(); return; }
        if ((patch.epoch !== undefined && patch.epoch < current.epoch) || stale) { refused = "stale"; tx.abort(); return; }
        // Never finish, merge or migrate a copy another tab has already moved on from.
        for (const field of ["pending", "base", "sent"] as const) {
          if (field in expect && JSON.stringify(current[field] ?? null) !== JSON.stringify(expect[field] ?? null)) {
            refused = "stale"; tx.abort(); return;
          }
        }
        const version = patch.epoch !== undefined && patch.epoch > current.epoch ? patch.version ?? current.version
          : Math.max(current.version, patch.version ?? current.version);
        // Once cleared, the record keeps no readable copy and nothing pending.
        const cleared = current.cleared || patch.cleared;
        // Check the latest choice in this transaction, before the new map can be shown (including after rotation).
        if (!cleared && patch.base && viewerChanged(current, patch.base.map)) {
          patch = { ...patch, viewer: null, viewerChosen: false, viewerAs: undefined };
        }
        // What other tabs show depends on these: tell them (not on every sync's version or base update).
        changed = ("viewer" in patch && patch.viewer !== current.viewer) || ("viewerChosen" in patch && patch.viewerChosen !== current.viewerChosen)
          || ("key" in patch && !!patch.key !== !!current.key) || !!cleared !== !!current.cleared;
        store.put({ ...current, ...patch, version, cleared, ...(cleared ? { base: null, pending: null, sent: null, viewerAs: undefined } : {}) }, ME);
      };
      tx.oncomplete = () => { if (changed) announce(); resolve(); };
      tx.onabort = () => reject(refused ? new SyncProblem(refused) : tx.error); tx.onerror = () => reject(tx.error);
    });
  } finally { db.close(); }
}
/** Goes up each time sharing is stopped in this tab: a sync that started before a stop writes nothing after it. */
let stops = 0;
/**
 * Changed by Stop sharing and by clearing the plan, in any tab of this browser. Joining, starting and recovery take
 * several requests and save this browser's keys at the end; if this changed meanwhile, nothing is sent after that
 * and no keys are kept, so a Stop or Clear reported as done is never undone by an enrolment still in flight.
 * A time and a random number, prefixed with "clear:" when the plan should also be removed.
 */
export const STOP_MARK = "keepwise:sync-stop";
/** False when it couldn't be saved: then other tabs can't be told, and callers say so rather than claim success. */
function bumpStopMark(clearPlan: boolean): boolean {
  const mark = `${clearPlan ? "clear:" : ""}${Date.now()}.${Math.random().toString(36).slice(2, 10)}`;
  try { window.localStorage.setItem(STOP_MARK, mark); return window.localStorage.getItem(STOP_MARK) === mark; } catch { return false; }
}
function readStopMark(): string | null {
  try { return window.localStorage.getItem(STOP_MARK); } catch { return "unreadable"; }
}
interface Start { gen: number; mark: string | null }
const started = (): Start => ({ gen: stops, mark: readStopMark() });
const interrupted = (start: Start) => start.gen !== stops || readStopMark() !== start.mark;
/**
 * Whether this browser shares the household plan: "private" only when that is known. A database that exists but
 * can't be read is "unknown", and callers treat it like shared: no local-only promise, no wholesale replacement.
 * Doesn't create the database when it isn't there.
 */
export type SharingState = "private" | "shared" | "unknown";
export async function sharingState(): Promise<SharingState> {
  // A file restored during enrolment could be sent on the first sync. Check again after the database read.
  const withoutRecord = () => sharingHint()?.state === "starting" ? "shared" : "private";
  if (sharingHint()?.state === "starting") return "shared";
  // No IndexedDB here (some private modes): a record made earlier can't be checked, so this is not "private".
  if (typeof indexedDB === "undefined") return "unknown";
  if (typeof indexedDB.databases === "function") {
    const dbs = await indexedDB.databases().catch(() => null);
    if (dbs && !dbs.some(({ name }) => name === DB)) return withoutRecord();
  }
  try { return (await loadDevice()) ? "shared" : withoutRecord(); } catch { return "unknown"; }
}
/** @deprecated use sharingState(); unknown counts as sharing. */
export async function isSharingHere(): Promise<boolean> { return (await sharingState()) !== "private"; }

/**
 * Record, at the moment the person clears the household plan here, that it was cleared: any sync already in
 * flight in this tab writes and sends nothing more, and this browser never merges or sends again until sharing is
 * stopped (a new join waiting for its first download is told apart by this flag too). Works with sharing switched
 * off for the site. "unknown" means the record couldn't be read or written, so the clear must not go ahead.
 */
export async function markClearedHere(): Promise<"private" | "marked" | "unknown"> {
  stops += 1;
  // Other tabs (a join or recovery in flight) learn of the clear only through this mark: without it, not cleared.
  if (!bumpStopMark(true)) return "unknown";
  const state = await sharingState();
  if (state !== "shared") return state;
  try {
    const me = await loadDevice();
    if (!me) return "private";
    await markCleared(me.device);
    return "marked";
  } catch { return "unknown"; }
}

/** Forget sharing on this browser: the key pair, keys and the last synced copy. The household plan itself stays. */
export function forgetDevice(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB);
    // "blocked" means another tab still has it open: report failure rather than claim it is gone.
    request.onsuccess = () => { clearHint(); announce(); resolve(); }; request.onerror = () => reject(request.error); request.onblocked = () => reject(new Error("blocked"));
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
/**
 * `gone`: the tags of people removed from the shared plan, newest last (at most MAX_GONE). A browser whose send landed
 * but whose answer was lost still holds the person it added, absent from both its base and the shared plan: without
 * this list it can't tell a person another adult removed since from one that never arrived, and would add them back
 * (Astra roll-93 Q02 J01-1). Tags are random for every person added, so a tag never names anyone else.
 */
export interface Contents { household: SyncedHousehold; roster: RosterEntry[]; gone: string[] }
export const MAX_GONE = 60;
const TAG = /^[a-z0-9]{8}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function readContents(value: unknown): Contents | null {
  const parsed = parseContents(value);
  return parsed && hasDistinctTags(parsed.household.map) ? parsed : null;
}

/** Only the migration below may use a record before checking the person tags. */
function parseContents(value: unknown): Contents | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const { v, map, marks, roster, gone = [] } = value as Record<string, unknown>;
  const keys = Object.keys(value).sort().join();
  if (v !== 1 || (keys !== "map,marks,roster,v" && keys !== "gone,map,marks,roster,v") || !Array.isArray(roster) || roster.length < 1 || roster.length > 12) return null;
  if (!Array.isArray(gone) || gone.length > MAX_GONE || !gone.every((tag) => typeof tag === "string" && TAG.test(tag)) || new Set(gone).size !== gone.length) return null;
  const entries = roster.filter((entry): entry is RosterEntry => typeof entry === "object" && entry !== null
    && Object.keys(entry).sort().join() === "d,k" && UUID.test((entry as RosterEntry).d) && isPublicKey((entry as RosterEntry).k));
  if (entries.length !== roster.length || new Set(entries.map(({ d }) => d)).size !== entries.length) return null;
  const m = readHouseholdMap(map); const k = readHouseholdMarks(marks);
  return m && k ? { household: { map: m, marks: k }, roster: entries, gone: gone as string[] } : null;
}
const hasDistinctTags = (map: SyncedHousehold["map"]) => map.people.every(({ k }) => k !== undefined)
  && new Set(map.people.map(({ k }) => k)).size === map.people.length;
export const contents = (household: SyncedHousehold, roster: RosterEntry[], gone: readonly string[] = []) =>
  ({ v: 1, map: portableMap(household.map), marks: household.marks, roster, ...(gone.length ? { gone: [...gone] } : {}) });
/** The removed people's tags after a merge: the shared list, plus everyone in `before` that `after` no longer holds. */
export function goneAfter(gone: readonly string[], before: ReadonlyArray<SyncedHousehold | null | undefined>, after: SyncedHousehold): string[] {
  const kept = new Set(after.map.people.map(({ k }) => k));
  const out = [...gone];
  for (const plan of before) for (const { k } of plan?.map.people ?? []) {
    if (k !== undefined && !kept.has(k) && !out.includes(k)) out.push(k);
  }
  return out.filter((k) => !kept.has(k)).slice(-MAX_GONE);
}
/** This browser must be on the encrypted roster, by id and public key, before a plan is shown or a change made (Astra roll-93 Q02 J01-5). */
function onRoster(me: Pick<DeviceRecord, "device" | "publicKey">, roster: RosterEntry[]): void {
  if (!roster.some(({ d, k }) => d === me.device && k === me.publicKey)) throw new SyncProblem("not_on_roster");
}
const plain = (value: SyncedHousehold) => JSON.stringify({ map: value.map, marks: value.marks });

/**
 * All browsers (including one offline during rotation) need the same tag for the same legacy slot.
 * Derive it from the random household id, person id and role, never from mutable answers or checks. Never
 * adopt a tag already on the other side just because the id matches: that could be a replacement.
 */
async function tagLegacyPeople(plan: SyncedHousehold, household: string): Promise<SyncedHousehold> {
  if (hasDistinctTags(plan.map)) return plan;
  const people = await Promise.all(plan.map.people.map(async (person) => {
    if (person.k !== undefined) return person;
    const input = new TextEncoder().encode(JSON.stringify(["keepwise-sync legacy", household, person.id, person.role]));
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", input));
    const k = Array.from(hash.subarray(0, 8), (byte) => (byte % 36).toString(36)).join("");
    return { ...person, k };
  }));
  const map = readHouseholdMap({ ...plan.map, people });
  if (!map || !hasDistinctTags(map)) throw new SyncProblem("record_rejected");
  return { map, marks: plan.marks };
}

const savedPlans = (me: DeviceRecord) => [me.base, me.sent, me.pending?.from, me.pending?.to];

async function tagLegacyCopies(me: DeviceRecord) {
  const tag = (plan: SyncedHousehold) => tagLegacyPeople(plan, me.household);
  const pending = me.pending;
  return {
    base: me.base && await tag(me.base),
    sent: me.sent && await tag(me.sent),
    pending: pending && { ...pending, from: pending.from && await tag(pending.from), to: await tag(pending.to) },
  };
}

/** Reuse only a legacy tag from this browser's own copies. New local additions need fresh random tags. */
async function tagLocalPeople(local: SyncedHousehold, me: DeviceRecord): Promise<SyncedHousehold> {
  const tagged = await tagLegacyPeople(local, me.household);
  const known = savedPlans(me);
  const people = tagged.map.people.map((person, i) => known.some((plan) => plan?.map.people.some((p) => p.id === person.id && p.k === person.k))
    ? person : local.map.people[i]);
  return { ...local, map: tagEveryone({ ...local.map, people }) };
}

/* ---------- The household slices in this browser ---------- */

function readLocal(schema: MemberSchema): SyncedHousehold | null {
  const member = readMember(schema);
  if (member.version !== 2) return null;
  const map = member.slices[SLICE] === undefined ? null : readHouseholdMap(member.slices[SLICE]);
  if (!map) return null;
  const marks = member.slices[MARKS_SLICE] === undefined ? { version: 1 as const, marks: {} } : readHouseholdMarks(member.slices[MARKS_SLICE]);
  return marks ? { map: portableMap(map), marks } : null;
}
/**
 * `replace` is the first sync after joining: the household's plan replaces this browser's, so programme progress
 * kept here (keyed by person ids on the old map) is dropped rather than attached to different people. Otherwise
 * progress for people another adult removed is dropped (lib/household/store.ts).
 */
function writeLocal(schema: MemberSchema, value: SyncedHousehold, replace: boolean, applied?: string,
  renames: ReadonlyArray<readonly [string, string]> = []): void {
  updateMemberHeld(schema, (member) => {
    if (member.version !== 2) throw new Error("Not opted in");
    const slices = { ...member.slices, [SLICE]: value.map } as typeof member.slices;
    // Kept small on purpose (no plan or content imports here): the same rule as lib/household/store.ts.
    const before = member.slices[SLICE] === undefined ? null : readHouseholdMap(member.slices[SLICE]);
    // Preserve local-only legacy choices on the same people, never on a replacement household.
    const clean = portableMap(value.map);
    slices[SLICE] = replace || !before ? clean : {
      ...clean, people: clean.people.map(person => {
        const old = before.people.find(p => p.k ? p.k === person.k : p.id === person.id && p.role === person.role);
        if (!old) return person;
        const trusted = old.trusted?.flatMap(t => {
          if (!isPersonId(t)) return [t];
          const adult = before.people.find(p => p.id === t);
          const match = clean.people.find(p => p.role !== "child" && (adult?.k ? p.k === adult.k : p.id === t));
          return match ? [match.id] : [];
        });
        return { ...person, ...(old.routine && { routine: old.routine }), ...(trusted?.length && { trusted }) };
      }),
    };
    if (replace) delete slices[PROGRAMMES_SLICE];
    else if (slices[PROGRAMMES_SLICE] !== undefined) {
      // Programme progress stays with the person it belongs to: people of this browser's that the merge moved to a
      // fresh id take it with them; progress for someone removed, or whose id now names someone else (another
      // adult replaced that child), is dropped rather than shown as the new person's.
      const moved = new Map<string, string>(renames);
      const tagBefore = new Map((before?.people ?? []).map(({ id, k }) => [id as string, k]));
      const after = new Map(value.map.people.map(({ id, k }) => [id as string, k]));
      const stored = readProgrammes(slices[PROGRAMMES_SLICE]) ?? EMPTY;
      const runs = stored.runs.flatMap((run) => {
        // Whole-household programmes belong to no one person: kept whatever the map's people do.
        if (run.who === "home") return [run];
        const who = moved.get(run.who) ?? run.who;
        if (!after.has(who)) return [];
        const was = tagBefore.get(run.who); const now = after.get(who);
        return was !== undefined && now !== undefined && was !== now ? [] : [{ ...run, who: who as typeof run.who }];
      });
      if (runs.length) slices[PROGRAMMES_SLICE] = { ...stored, runs }; else delete slices[PROGRAMMES_SLICE];
    }
    if (Object.keys(value.marks.marks).length) slices[MARKS_SLICE] = value.marks; else delete slices[MARKS_SLICE];
    if (applied) slices[SYNC_SLICE] = { version: 1, applied };
    return { ...member, slices };
  });
}

/**
 * Give this browser's own new people the fresh ids a merge chose, in this browser's copy, before anything is sent.
 * Applied to the plan as it is now (one storage update), so edits made meanwhile move with the person, and a lost
 * server answer can't make a retry read the same person as new again. False (nothing written) if a target id is
 * already used here now; the sync then starts again.
 */
function renameLocal(schema: MemberSchema, renames: ReadonlyArray<readonly [string, string]>): boolean {
  let done = false;
  updateMemberHeld(schema, (member) => {
    if (member.version !== 2) return member;
    const map = member.slices[SLICE] === undefined ? null : readHouseholdMap(member.slices[SLICE]);
    if (!map) return member;
    const used = new Set<string>(map.people.map(({ id }) => id));
    if (renames.some(([from, to]) => used.has(to) || !used.has(from))) return member;
    const marks = member.slices[MARKS_SLICE] === undefined ? { version: 1 as const, marks: {} } : readHouseholdMarks(member.slices[MARKS_SLICE]);
    if (!marks) return member;
    const next = renumberAll({ map, marks }, renames);
    const slices = { ...member.slices, [SLICE]: next.map } as typeof member.slices;
    if (Object.keys(next.marks.marks).length) slices[MARKS_SLICE] = next.marks; else delete slices[MARKS_SLICE];
    const programmes = slices[PROGRAMMES_SLICE] === undefined ? null : readProgrammes(slices[PROGRAMMES_SLICE]);
    if (programmes) {
      const moved = new Map<string, string>(renames);
      slices[PROGRAMMES_SLICE] = { ...programmes, runs: programmes.runs.map((run) => (moved.has(run.who) ? { ...run, who: moved.get(run.who) as typeof run.who } : run)) };
    }
    done = true;
    return { ...member, slices };
  });
  return done;
}

/* ---------- Server state and keys ---------- */

export interface Member { id: string; status: "pending" | "active"; mine: boolean; publicKey: string; adult: string; adultId: string; joined: string }
interface ActiveState {
  status: "active"; household: string; epoch: number; version: number; iv: string; ciphertext: string;
  wrapped: unknown; keyEpoch: number; hasRecovery: boolean; rotate: boolean; devices: Member[]; links: Record<string, unknown>;
  /** When the current printed recovery code was made (YYYY-MM-DD, London) and whether this adult made it. */
  recoveryMadeOn?: string | null; recoveryMine?: boolean;
  /** Goes up each time the recovery code is made or deleted: a new code replaces only the revision read (Astra roll-93 Q01 J01-2). */
  recoveryRev?: number;
}
type ServerState = ActiveState | { status: "pending"; household: string } | { status: "none" };

async function activeState(me: DeviceRecord): Promise<ActiveState> {
  const state = await api<ServerState>({ action: "state", device: me.device });
  if (state.status !== "active" || state.household !== me.household) throw new SyncProblem("not_sharing");
  return state;
}

/**
 * The verified key for the server's current epoch. A new key is accepted only if this device's last verified
 * key opens the link naming it, so a key the server made up is refused. A device that missed more than one
 * change of key cannot check the chain and must be added again. Saves the new key on this device.
 */
async function currentKey(me: DeviceRecord, state: ActiveState): Promise<{ me: DeviceRecord; key: CryptoKey }> {
  if (!me.key || !me.fp) throw new SyncProblem("not_confirmed");
  // Versions only go up, across key changes too: an older record from the server is refused.
  if (state.epoch < me.epoch || state.version < me.version || (state.epoch > me.epoch && state.version <= me.version)) throw new SyncProblem("rollback");
  if (state.epoch === me.epoch) return { me, key: me.key };
  if (state.epoch !== me.epoch + 1 || state.keyEpoch !== state.epoch) throw new SyncProblem("key_unverified");
  const raw = await unwrapForDevice(state.wrapped, me.privateKey, { household: me.household, device: me.device, epoch: state.epoch })
    .catch(() => { throw new SyncProblem("key_unverified"); });
  try {
    if (!await verifyKeyLink(me.key, state.links[String(state.epoch)], raw, me.household, state.epoch)) throw new SyncProblem("key_unverified");
    const next = { ...me, key: await importHouseholdKey(raw), fp: await keyFingerprint(raw, me.household, state.epoch), epoch: state.epoch, version: state.version };
    // Keep the new key only once it opens the current record, with the version it opened: a record older than that
    // is refused from then on (Astra roll-93 Q02 J01-4).
    await openContents(next.key, me.household, state);
    await updateDevice(me.device, { key: next.key, fp: next.fp, epoch: next.epoch, version: next.version });
    return { me: next, key: next.key };
  } finally { forget(raw); }
}

/**
 * Remember the newest version this browser has opened and checked, before it is shown or used, so an older record
 * from the server is refused afterwards (Astra roll-93 Q02 J01-4). Only this browser's sharing record changes. A newer
 * version stored by another tab meanwhile stays.
 */
async function sawVersion(me: DeviceRecord, state: { epoch: number; version: number }): Promise<void> {
  if (state.epoch !== me.epoch || state.version <= me.version) return;
  try { await updateDevice(me.device, { version: state.version }); }
  catch (problem) { if (!(problem instanceof SyncProblem && problem.message === "stale")) throw problem; }
}

/** The raw current key, only to pass it on to a new device. Must match this device's fingerprint. */
async function verifiedRaw(me: DeviceRecord, state: ActiveState): Promise<Uint8Array<ArrayBuffer>> {
  if (state.keyEpoch !== state.epoch || me.epoch !== state.epoch) throw new SyncProblem("stale_key");
  const raw = await unwrapForDevice(state.wrapped, me.privateKey, { household: me.household, device: me.device, epoch: state.epoch });
  if (await keyFingerprint(raw, me.household, state.epoch) !== me.fp) { forget(raw); throw new SyncProblem("key_unverified"); }
  return raw;
}

async function openContents(key: CryptoKey, household: string, state: { epoch: number; version: number; iv: string; ciphertext: string }) {
  const value = parseContents(await openRecord(key, { iv: state.iv, ct: state.ciphertext }, { household, epoch: state.epoch, version: state.version }));
  if (!value) throw new SyncProblem("record_rejected");
  const tagged = await tagLegacyPeople(value.household, household);
  return { household: tagged, roster: value.roster, gone: value.gone, upgraded: tagged !== value.household };
}

/* ---------- Starting, joining, approving ---------- */

/** Start sharing this browser's household plan. A printed recovery code is optional. */
/**
 * Save the keys of a browser that just started, joined or recovered, unless sharing was stopped or the plan was
 * cleared (in any tab) since it began. Then the server is asked to drop the new browser and nothing is kept, so it
 * can't read anything. Checked again after saving, for a stop that landed while the record was written.
 */
/** One transaction: read the stored record and, if `ok` allows, write or delete. False when `ok` refused. */
async function swapRecord(ok: (current: DeviceRecord | undefined) => boolean, next: DeviceRecord | null): Promise<boolean> {
  const db = await openDb();
  try {
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite"); const store = tx.objectStore(STORE);
      let done = false;
      const read = store.get(ME);
      read.onsuccess = () => {
        if (!ok(read.result as DeviceRecord | undefined)) return;
        done = true;
        if (next) store.put(next, ME); else store.delete(ME);
      };
      tx.oncomplete = () => resolve(done); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
async function saveEnrolment(record: DeviceRecord, start: Start, held = () => true): Promise<void> {
  const stopped = () => interrupted(start) || !held();
  // Don't wait for storage after a lapse. Check again inside the transaction and once it commits.
  // Never replace another live enrolment made in another tab.
  const saved = !stopped() && await swapRecord((current) =>
    !stopped() && (!current || current.cleared === true || current.device === record.device), record);
  if (!saved || stopped()) {
    const reason = interrupted(start) ? "cleared_here" : !held() ? "start_interrupted" : "busy";
    // Only this enrolment's own record is removed: another tab may have stopped and enrolled again meanwhile.
    if (saved && await swapRecord((current) => current?.device === record.device, null).catch(() => false)) {
      if (held()) clearHint();
      announce();
    }
    await retryLeave(record.device, false);
    throw new SyncProblem(reason);
  }
  setHint("shared"); announce();
}

export async function startHousehold(schema: MemberSchema, withRecovery: boolean): Promise<{ recoveryCode: string | null }> {
  needLocks();
  // Other windows are told before the plan is read, so from this moment none of them saves a change under "kept in
  // this browser only": anything sent later was made after they knew (Astra, PR 76 round 6).
  if (sharingHint()?.state === "starting") throw new SyncProblem("busy");
  let lastBeat = Date.now();
  setHint("starting", lastBeat); announce();
  // Never revive an expired note or overwrite another window's newer start.
  const held = () => {
    const hint = sharingHint();
    return hint?.state === "starting" && hint.at === lastBeat;
  };
  const timer = setInterval(() => {
    if (held()) { lastBeat = Date.now(); setHint("starting", lastBeat); }
  }, START_BEAT_MS);
  let saved = false;
  try {
    const result = await startWith(schema, withRecovery, held);
    saved = true;
    return result;
  } finally {
    clearInterval(timer);
    if (!saved && !(await loadDevice().catch(() => undefined)) && held()) { clearHint(); announce(); }
  }
}
async function startWith(schema: MemberSchema, withRecovery: boolean, held: () => boolean): Promise<{ recoveryCode: string | null }> {
  const start = started();
  const found = readLocal(schema);
  if (!found) throw new SyncProblem("no_plan");
  // Everyone in a shared plan has a tag (the merge tells people apart by it): people from the first questions
  // get one here, written to this browser's plan before anything is sent.
  const local = { ...found, map: tagEveryone(found.map) };
  if (local.map !== found.map && !await underHouseholdLock(() => {
    // Changed in another tab since it was read: nothing is written, and the person starts again.
    const again = readLocal(schema);
    if (!again || plain(again) !== plain(found)) return false;
    writeLocal(schema, local, false);
    return true;
  })) throw new SyncProblem("busy");
  const household = crypto.randomUUID(); const device = crypto.randomUUID();
  const keys = await makeDeviceKeys(); const raw = makeHouseholdKey();
  try {
    const key = await importHouseholdKey(raw); const fp = await keyFingerprint(raw, household, 1);
    const wrapped = await wrapForDevice(raw, keys.publicKey, { household, device, epoch: 1 });
    const sealed = await sealRecord(key, contents(local, [{ d: device, k: keys.publicKey }]), { household, epoch: 1, version: 1 });
    const recoveryCode = withRecovery ? newRecoveryCode() : null;
    const recovery = recoveryCode ? await wrapForRecovery(raw, recoveryCode, household, 1) : null;
    const check = recoveryCode && recovery ? await recoveryCheck(await recoveryProof(recoveryCode, recovery, household, 1)) : null;
    // The plan sent must still be the plan here: cleared or changed meanwhile, nothing is sent.
    const now = readLocal(schema);
    if (interrupted(start) || !now || plain(now) !== plain(local)) throw new SyncProblem(now && !interrupted(start) ? "busy" : "cleared_here");
    if (!held()) throw new SyncProblem("start_interrupted");
    await api({ action: "create", household, device, publicKey: keys.publicKey, wrapped, ...sealed, recovery, recoveryCheck: check });
    await saveEnrolment({ household, device, privateKey: keys.privateKey, publicKey: keys.publicKey, epoch: 1, version: 1, base: local, key, fp, viewer: null, viewerChosen: true },
      start, held);
    return { recoveryCode };
  } finally { forget(raw); }
}

/** Use an invite link's token. Returns the join code to read out to the adult who approves. */
export async function joinHousehold(token: string): Promise<string> {
  needLocks();
  const start = started();
  const keys = await makeDeviceKeys();
  if (interrupted(start)) throw new SyncProblem("cleared_here");
  const joined = await api<{ household: string; device: string }>({ action: "join", token, publicKey: keys.publicKey });
  await saveEnrolment({ household: joined.household, device: joined.device, privateKey: keys.privateKey, publicKey: keys.publicKey,
    epoch: 0, version: 0, base: null, viewer: null, viewerChosen: false }, start);
  return safetyCode(joined.household, keys.publicKey);
}

/** Approved browsers on the server that the encrypted roster doesn't list: they get no key and are removed. */
const rogueDevices = (state: ActiveState, roster: RosterEntry[]) => state.devices.filter((device) => device.status === "active"
  && !roster.some(({ d, k }) => d === device.id && k === device.publicKey)).map(({ id }) => id);
/** The roster without browsers the server no longer has (left or removed). */
const activeRoster = (state: ActiveState, roster: RosterEntry[]) => roster.filter(({ d, k }) =>
  state.devices.some((device) => device.status === "active" && device.id === d && device.publicKey === k));

/**
 * Approve a pending device after the people checked its join code. Adds it to the encrypted roster in the
 * same change. Returns the eight check digits the joiner's screen must also show.
 */
export async function approveDevice(target: Member): Promise<string> {
  const gen = started();
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const stored = await loadDevice(); if (!stored) throw new SyncProblem("not_sharing");
    const ready = () => sharingStill(gen, stored.device);
    const state = await activeState(stored);
    const pending = state.devices.find((device) => device.id === target.id && device.status === "pending");
    if (!pending || pending.publicKey !== target.publicKey) throw new SyncProblem("request_changed");
    const { me, key } = await currentKey(stored, state);
    const now = await openContents(key, me.household, state);
    onRoster(me, now.roster);
    await sawVersion(me, state);
    // Someone left, or the server lists a browser that isn't on the roster: change the key first, so the new
    // browser never gets a key someone who left still holds. The shared record is used as is.
    const rogue = rogueDevices(state, now.roster);
    if (state.rotate || rogue.length) { await rotate(me, state, key, now.household, now.roster, rogue, [], ready, undefined, now.gone); continue; }
    // Only browsers the server still has, so a stale roster can't grow past the limit.
    const roster = [...activeRoster(state, now.roster).filter(({ d }) => d !== pending.id), { d: pending.id, k: pending.publicKey }];
    if (roster.length > 12) throw new SyncProblem("household_full");
    const raw = await verifiedRaw(me, state);
    try {
      const wrapped = await wrapForDevice(raw, pending.publicKey, { household: me.household, device: pending.id, epoch: state.epoch });
      const sealed = await sealRecord(key, contents(now.household, roster, now.gone), { household: me.household, epoch: state.epoch, version: state.version + 1 });
      await ready();
      const result = await api<{ ok: boolean; version?: number }>({ action: "approve", device: me.device, target: pending.id, epoch: state.epoch, wrapped, base: state.version, ...sealed });
      if (!result.ok) continue;
      await updateDevice(me.device, { version: result.version! });
      return checkDigits(me.fp!);
    } finally { forget(raw); }
  }
  throw new SyncProblem("busy");
}
/**
 * A new printed recovery code for the household's current key, replacing any earlier one (which then stops working).
 * Every key change ends it, so after someone leaves or is removed a household has none until an adult makes a new one.
 * Changes the key first if someone left since the last change, so the code never opens a key a leaver still holds.
 */
/**
 * `seenRev` is the recovery code's revision the adult was shown (SyncStatus recoveryRev): if another adult or browser
 * has made or ended a code since, nothing is replaced ("recovery_changed"), so two adults are never both told their
 * code works (Astra roll-93 Q01 J01-2). A key change made here first ends the code, and the code is then made only over
 * the revision that key change left, never over whatever is read next (Astra roll-100 Q01 J01-2, Q02 J01-6, Q03 J01-6).
 */
export async function makeRecoveryCode(seenRev?: number): Promise<string> {
  return (await makeRecoveryCodeAt(seenRev)).code;
}
/** The same, with the revision the new code has, so a screen can stop showing it once that revision has gone (Astra roll-100 Q01 J01-8). */
export async function makeRecoveryCodeAt(seenRev?: number): Promise<{ code: string; rev: number }> {
  const gen = started();
  let expected = seenRev;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const stored = await loadDevice(); if (!stored) throw new SyncProblem("not_sharing");
    const ready = () => sharingStill(gen, stored.device);
    const state = await activeState(stored);
    const { me, key } = await currentKey(stored, state);
    const now = await openContents(key, me.household, state);
    onRoster(me, now.roster);
    await sawVersion(me, state);
    const rogue = rogueDevices(state, now.roster);
    if (state.rotate || rogue.length) {
      // The code the adult was shown has already changed: nothing is changed here, and the screen looks again.
      if (expected !== undefined && expected !== (state.recoveryRev ?? 0)) throw new SyncProblem("recovery_changed");
      // A key change deletes any code, which raises the revision once. The code is then made only over that revision,
      // so one another adult makes before this browser reads again is never replaced unseen (Astra roll-100 Q01 J01-2).
      if (await rotate(me, state, key, now.household, now.roster, rogue, [], ready, undefined, now.gone)) {
        expected = (state.recoveryRev ?? 0) + (state.hasRecovery ? 1 : 0);
      }
      continue;
    }
    const recoveryRev = expected ?? state.recoveryRev ?? 0;
    const raw = await verifiedRaw(me, state);
    try {
      const code = newRecoveryCode();
      const recovery = await wrapForRecovery(raw, code, me.household, state.epoch);
      const check = await recoveryCheck(await recoveryProof(code, recovery, me.household, state.epoch));
      // Checked here before anything is sent, without the server learning the code: the new code opens exactly the
      // current key, and its proof matches the check value stored with it.
      const opened = await unwrapWithRecovery(recovery, code, me.household, state.epoch);
      const opens = sameKey(opened, raw); forget(opened);
      if (!opens || await recoveryCheck(await recoveryProof(code, recovery, me.household, state.epoch)) !== check) throw new SyncProblem("recovery_unchecked");
      // Stopped or cleared while the code was being made: nothing is sent (Astra roll-93 Q02 J01-7).
      await ready();
      const result = await api<{ ok: boolean; reason?: string; recoveryRev?: number }>({ action: "set-recovery", device: me.device, epoch: state.epoch, recoveryRev, recovery, recoveryCheck: check });
      if (!result.ok && result.reason === "recovery_changed") throw new SyncProblem("recovery_changed");
      if (!result.ok) continue;
      // And checked again before the code is shown.
      await ready();
      return { code, rev: typeof result.recoveryRev === "number" ? result.recoveryRev : recoveryRev + 1 };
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
    // The first record must open with this key and list this browser before the join is complete, and its version is
    // remembered, so an older record is refused from the first sync on (Astra roll-93 Q02 J01-4, J01-5).
    const key = await importHouseholdKey(raw);
    const first = await openContents(key, me.household, state);
    onRoster(me, first.roster);
    await updateDevice(me.device, { key, fp, epoch: state.epoch, version: state.version });
  } finally { forget(raw); }
}

/** A new invite code (32 random bytes, base64url) and the SHA-256 hex of it, the only part the server is sent. */
export async function newInviteCode(): Promise<{ token: string; tokenHash: string }> {
  const token = toBase64(globalThis.crypto.getRandomValues(new Uint8Array(32))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const digest = new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)));
  return { token, tokenHash: Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("") };
}
export async function makeInvite(): Promise<{ token: string; expires: string }> {
  const me = await loadDevice(); if (!me) throw new SyncProblem("not_sharing");
  // The code is made here and only its SHA-256 is sent, so the server never has it until someone uses the link.
  const { token, tokenHash } = await newInviteCode();
  const made = await api<{ expires: string }>({ action: "invite", device: me.device, tokenHash });
  return { token, expires: made.expires };
}
export async function cancelInvites(): Promise<void> {
  const me = await loadDevice(); if (!me) throw new SyncProblem("not_sharing");
  await api({ action: "cancel-invites", device: me.device });
}

/**
 * The household's plan has been accepted (it is the base) but not yet written into this browser's plan, which may
 * still be a map made before joining: nobody on it can be chosen as "you" until the download is written.
 */
export const firstDownloadPending = (me: DeviceRecord) => !!me.pending && (me.pending.replace || me.pending.from === null);
const personMark = (person: StoredMap["people"][number]) => `${person.role}:${person.relation ?? ""}`;
/** A recycled id can even have the same role and relation. Compare the engine's person tags too. */
function viewerChanged(me: DeviceRecord, map: StoredMap): boolean {
  if (!me.viewerAs || me.viewer === null || me.viewer === OUTSIDE_VIEWER) return false;
  const person = map.people.find(({ id }) => id === me.viewer);
  if (!person) return false; // viewerStands already prompts for a missing person.
  const before = me.base?.map.people.find(({ id }) => id === me.viewer);
  return personMark(person) !== me.viewerAs || before?.k !== person.k;
}
function viewerStatus(me: DeviceRecord, map: StoredMap) {
  return viewerChanged(me, map) ? { viewer: null, viewerChosen: false } : { viewer: me.viewer, viewerChosen: me.viewerChosen !== false };
}
/** Which person on the map this adult is. Kept on this device only. */
export async function setViewer(viewer: PersonId | null): Promise<void> {
  const me = await loadDevice(); if (!me) throw new SyncProblem("not_sharing");
  if (viewer !== null && viewer !== OUTSIDE_VIEWER && !isPersonId(viewer)) throw new SyncProblem("invalid");
  // Only once the household's own plan is here: a person on an older map in this browser may be someone else there.
  if (!me.key || (me.base === null && !me.cleared) || firstDownloadPending(me)) throw new SyncProblem("not_ready");
  let viewerAs: string | undefined;
  if (viewer !== null && viewer !== OUTSIDE_VIEWER) {
    const person = me.base?.map.people.find(({ id }) => id === viewer);
    if (!person || (person.role !== "adult" && person.role !== "older")) throw new SyncProblem("invalid");
    viewerAs = personMark(person);
  }
  await updateDevice(me.device, { viewer, viewerChosen: true, viewerAs }, { base: me.base, pending: me.pending });
}

/* ---------- Syncing ---------- */

export type SyncStatus =
  | { kind: "off" }
  | { kind: "pending"; code: string }
  | { kind: "confirm"; check: string }
  | { kind: "removed" }
  | { kind: "synced"; household: string; members: Member[]; hasRecovery: boolean; recoveryMadeOn?: string | null; recoveryMine?: boolean; recoveryRev?: number; notices: Notice[]; viewer: PersonId | null; viewerChosen: boolean;
      map: SyncedHousehold["map"]; device: string; checkedAt: string;
      /**
       * True when a change saved in this browser while the sync ran was kept here but not sent: the server took the
       * earlier plan, so the two are not the same yet (Astra roll-100 Q02 J01-7). The next sync sends it.
       */
      unsent?: boolean;
      /**
       * False when only looked at (peekNow) and this browser hasn't brought the household's plan in yet (a joiner just
       * confirmed): a person can't be chosen until it has (setViewer: not_ready). Missing means true.
       */
      planHere?: boolean };

/**
 * Look only: what the server and the shared record say now, with nothing written to the server or to this
 * browser's plan. The sharing page opens with this, so opening it never sends a private edit.
 */
export async function peekNow(tries = 3): Promise<SyncStatus> {
  const gen = started();
  const stored = await loadDevice();
  if (!stored) return { kind: "off" };
  // Cleared here: nothing is fetched or opened, so the plan isn't brought back even to the screen.
  if (stored.cleared) throw new SyncProblem("cleared_here");
  const check = async () => {
    const now = await loadDevice();
    if (now?.device !== stored.device || now.cleared || interrupted(gen)) throw new SyncProblem("cleared_here");
  };
  const state = await api<ServerState>({ action: "state", device: stored.device });
  await check();
  if (state.status === "none") return { kind: "removed" };
  if (state.status === "pending") return { kind: "pending", code: await safetyCode(stored.household, stored.publicKey) };
  if (state.household !== stored.household) throw new SyncProblem("wrong_household");
  if (!stored.key) return { kind: "confirm", check: await joinerCheck(stored, state) };
  const { me, key } = await currentKey(stored, state);
  const remote = await openContents(key, me.household, state);
  // Never shown unless this browser is on the record's own roster, and its version is remembered first (Astra roll-93
  // Q02 J01-4, J01-5).
  onRoster(me, remote.roster);
  await sawVersion(me, state);
  // One last read of this browser's record, checked for both things with nothing awaited after it before the plan is
  // returned: sharing still on here (not stopped or cleared in another tab meanwhile, Astra roll-109 Q01 J01-19), and
  // no newer record read by another tab while this one was opening (Astra roll-100 Q02 J01-4).
  const latest = await loadDevice();
  if (latest?.device !== stored.device || latest.cleared || interrupted(gen)) throw new SyncProblem("cleared_here");
  if (latest.epoch > state.epoch || (latest.epoch === state.epoch && latest.version > state.version)) {
    if (tries > 1) return peekNow(tries - 1);
    throw new SyncProblem("busy");
  }
  return { kind: "synced", household: me.household, members: state.devices, hasRecovery: state.hasRecovery,
    recoveryMadeOn: state.recoveryMadeOn ?? null, recoveryMine: state.recoveryMine === true, recoveryRev: state.recoveryRev, notices: [], ...viewerStatus(me, remote.household.map),
    map: remote.household.map, device: me.device, checkedAt: new Date().toISOString(), planHere: me.base !== null };
}

/** Sharing still on for this sync: same tab generation, same device record, not cleared (in any tab). */
/**
 * The stop mark is read last, after the record (nothing awaited after it), so a caller that acts straight after
 * this returns never acts on a mark read before a Stop or Clear that finished while the record was being read.
 */
async function sharingStill(gen: Start, device: string): Promise<DeviceRecord> {
  if (gen.gen !== stops) throw new SyncProblem("not_sharing");
  let unreadable = false;
  const now = await loadDevice().catch(() => { unreadable = true; return undefined; });
  if (gen.gen !== stops) throw new SyncProblem("not_sharing");
  // A Stop or Clear in another tab since this began (it changes the mark before anything else).
  if (readStopMark() !== gen.mark) throw new SyncProblem(now?.cleared ? "cleared_here" : "not_sharing");
  if (unreadable) throw new SyncProblem("sync_unavailable");
  if (now?.device !== device) throw new SyncProblem("not_sharing");
  if (now.cleared) throw new SyncProblem("cleared_here");
  return now;
}
/** Record a clear: nothing is merged or sent again, and the last synced copy (readable) is dropped from the record. */
/** Mark this browser's record cleared, and tell open screens (the map's sharing banner reads it). */
async function markCleared(device: string): Promise<void> {
  await updateDevice(device, { cleared: true, base: null, pending: null, sent: null });
  if (typeof window !== "undefined") window.dispatchEvent(new Event(VIEWER_EVENT));
}

/**
 * Write an accepted result into this browser's plan. Edits saved here since the merge was made (the plan differs
 * from `from`) are kept, merged onto the result; the base stays the accepted value, so the next sync sends them.
 * A plan cleared meanwhile is recorded as cleared, never overwritten.
 */
/**
 * Which pending write was last applied to this browser's plan: set in the same step as that write (no wait in
 * between), so if clearing `pending` from the sync record then fails, the retry knows the write is done and never
 * applies it again over edits made since. Holds only a random id.
 */
function appliedId(schema: MemberSchema): string | null {
  const member = readMember(schema);
  const note = member.version === 2 && member.slices[SYNC_SLICE] !== undefined ? readHouseholdSync(member.slices[SYNC_SLICE]) : null;
  return note?.applied ?? null;
}
/** The plan, marks, programmes and sharing note for the household, removed from this browser (as Clear does). */
/**
 * Throws "clear_incomplete" when browser storage refused: the record stays cleared (nothing is merged or sent),
 * but the person is told the plan may still be in this browser rather than told it was cleared.
 */
function dropPlan(schema: MemberSchema): void {
  try {
    updateMemberHeld(schema, (member) => {
      if (member.version !== 2) return member;
      const slices = { ...member.slices }; delete slices[SLICE]; delete slices[MARKS_SLICE]; delete slices[PROGRAMMES_SLICE]; delete slices[SYNC_SLICE];
      return { ...member, slices };
    });
  } catch { throw new SyncProblem("clear_incomplete"); }
}
const pendingId = () => `${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 10)}`;

/**
 * Resolves the overlap notices of the write it applied: a change saved here since the merge was made is merged again
 * onto the accepted result, and if that merge kept the other adult's version, the person is told (Astra roll-93 Q02 J01-2).
 */
async function finishPending(schema: MemberSchema, device: string, gen: Start): Promise<Notice[]> {
  const pending = (await loadDevice())?.pending;
  if (!pending) return [];
  // A merge result kept by an older version of this page, with no id: whether it was already written here can't
  // be told, so it is never replayed (that could undo edits made since). The base goes back to the plan it was
  // merged from, and the next sync merges this browser's plan with the shared one again.
  // A first download with no id counts as written only when everyone in the plan here is one of the household's
  // people (by their tags, which a map made before joining can't share); then only `pending` is cleared.
  const legacyDone = (): boolean => {
    // Every person here must be one of the household's (a person added only here since would otherwise be sent).
    const tags = new Set(pending.to.map.people.map(({ k }) => k).filter(Boolean));
    const people = readLocal(schema)?.map.people ?? [];
    return people.length > 0 && people.every(({ k }) => k !== undefined && tags.has(k));
  };
  if (!pending.id && (!(pending.replace || pending.from === null) || legacyDone())) {
    const patch = pending.replace || pending.from === null ? { pending: null } : { pending: null, base: pending.from };
    try { await updateDevice(device, patch, { pending }); }
    catch (problem) { if (!(problem instanceof SyncProblem && problem.message === "stale")) throw problem; }
    return [];
  }
  // Holding the household lock: a save, restore or clear in another tab waits until this write is done, so neither
  // undoes the other. The checks are made once the lock is held, the last with nothing awaited before the write.
  let notices: Notice[] = [];
  const outcome = await underHouseholdLock(async () => {
    const now = await sharingStill(gen, device);
    // Another tab finished this result, or stored a newer one, while this waited: nothing is written.
    if (JSON.stringify(now.pending ?? null) !== JSON.stringify(pending)) return "moved" as const;
    // The plan was cleared here meanwhile: never written back.
    if (!pending.replace && pending.from !== null && readLocal(schema) === null) return "cleared" as const;
    if (!pending.id || appliedId(schema) !== pending.id) notices = applyPending(schema, pending);
    return "written" as const;
  });
  if (outcome === "moved") return [];
  if (outcome === "cleared") { await markCleared(device); throw new SyncProblem("cleared_here"); }
  // Both stop options delete the device. Only undo the write if the plan was also cleared.
  try { await sharingStill(gen, device); }
  catch (problem) {
    if (problem instanceof SyncProblem && (problem.message === "cleared_here" || problem.message === "not_sharing")) {
      await underHouseholdLock(async () => {
        const now = await loadDevice();
        const mark = readStopMark();
        if (now?.cleared || (!now && mark !== gen.mark && mark?.startsWith("clear:"))) dropPlan(schema);
      });
    }
    throw problem;
  }
  try { await updateDevice(device, { pending: null }, { pending }); }
  catch (problem) {
    // Another tab stored a newer result after this one was read: leave it pending, the next pass finishes it.
    if (!(problem instanceof SyncProblem && problem.message === "stale")) throw problem;
  }
  return notices;
}

/** Write a pending result into this browser's plan and record it as applied, with nothing awaited in between. */
function applyPending(schema: MemberSchema, pending: NonNullable<DeviceRecord["pending"]>): Notice[] {
  const found = readLocal(schema);
  // Anyone added here without a tag (an older page) gets one first, so the merge can't mistake them for someone else.
  const now = found && { ...found, map: tagEveryone(found.map) };
  // Write only when the plan here would change: a write fires the member change event, which schedules
  // another sync, so an unchanged write would keep an idle household syncing forever.
  const differs = (next: SyncedHousehold) => now === null || plain(next) !== plain(now);
  // A replacement (first sync after joining) happens once and always writes: it also drops programme progress
  // that names the old household's people, even when the plan itself is the same.
  // Not applied yet (the applied id says so), so the replacement is written even if the old map was edited since.
  // The applied id goes in the same storage write as the plan (always written, even when the plan is unchanged).
  if (pending.replace || pending.from === null) writeLocal(schema, pending.to, true, pending.id);
  else if (now === null) return [];
  else if (plain(now) === plain(pending.from)) writeLocal(schema, differs(pending.to) ? pending.to : now, false, pending.id);
  else {
    const { value: kept, renames, notices } = mergeHousehold(pending.from, now, pending.to);
    writeLocal(schema, differs(kept) ? kept : now, false, pending.id, renames);
    return notices;
  }
  return [];
}

/**
 * Bring this browser and the household record together: decrypt, merge, write locally, send if changed,
 * and rotate first if someone left or the server lists a device that is not on the roster.
 */
export function syncNow(schema: MemberSchema): Promise<SyncStatus> {
  return oneTabAtATime(() => syncOnce(schema));
}

/**
 * Syncs in this browser's tabs run one at a time (Web Locks), so one tab never reads a pending result, waits, and
 * then applies it after another tab has applied it and a newer one. Without the Locks API, they run as before.
 */
function oneTabAtATime<T>(work: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== "undefined" ? (navigator as { locks?: LockManager }).locks : undefined;
  // Without the Locks API nothing is synced: two tabs could overwrite each other's saved choices (Astra roll-93 Q02 J01-3).
  if (!locks || !canHoldHouseholdLock()) return Promise.reject(new SyncProblem("no_locks"));
  return locks.request("keepwise-sync", async () => work()) as Promise<T>;
}

async function syncOnce(schema: MemberSchema): Promise<SyncStatus> {
  const gen = started();
  // Notices from writes finished on the way (a second merge with a change saved here meanwhile), shown with the result.
  const carried = new Set<Notice>();
  const finish = async (device: string) => { for (const notice of await finishPending(schema, device, gen)) carried.add(notice); };
  const told = (notices: Notice[]) => [...new Set([...notices, ...carried])];
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const stored = await loadDevice();
    if (!stored) return { kind: "off" };
    // The plan was cleared in this browser while it still shares (here or before, offline too): never write the
    // shared plan back over that, and never merge a new map against the old base, which would read as everyone
    // removed. Checked before anything is fetched. Only Stop sharing (or joining again) ends this.
    if (stored.cleared) throw new SyncProblem("cleared_here");
    const migrate = savedPlans(stored).some((plan) => plan && !hasDistinctTags(plan.map));
    // An older first download may already have been applied, with later edits here. Validate the
    // shared record and roster before deciding whether to replay it or tagging any local copies.
    if (stored.pending && !migrate && (stored.pending.id || !firstDownloadPending(stored))) {
      await finish(stored.device); continue;
    }
    if (!firstDownloadPending(stored) && stored.base !== null && readLocal(schema) === null) {
      await markCleared(stored.device);
      throw new SyncProblem("cleared_here");
    }
    const state = await api<ServerState>({ action: "state", device: stored.device });
    if (state.status === "none") return { kind: "removed" };
    if (state.status === "pending") return { kind: "pending", code: await safetyCode(stored.household, stored.publicKey) };
    if (state.household !== stored.household) throw new SyncProblem("wrong_household");
    if (!stored.key) return { kind: "confirm", check: await joinerCheck(stored, state) };

    const { me: verified, key } = await currentKey(stored, state);
    const remote = await openContents(key, verified.household, state);
    onRoster(verified, remote.roster);
    let me = verified;
    if (migrate) {
      const copies = await tagLegacyCopies(me);
      try { await updateDevice(me.device, copies, { base: me.base, sent: me.sent, pending: me.pending }); }
      catch (error) { if (error instanceof SyncProblem && error.message === "stale") continue; throw error; }
      me = { ...me, ...copies };
    }
    // Sharing may have stopped (here, or cleared in another tab) while the request was waiting: then nothing is read
    // from this browser's plan or sent. Checked again right before anything leaves this browser.
    const stillSharing = () => sharingStill(gen, me.device);
    await stillSharing();
    let local = readLocal(schema);
    if (!firstDownloadPending(me) && me.base !== null && local === null) { await markCleared(me.device); throw new SyncProblem("cleared_here"); }
    // A private pre-join plan can have identical people. Don't give it tags that would fool legacyDone().
    if (!firstDownloadPending(me) && local && me.base && !hasDistinctTags(local.map)) {
      const tagged = await tagLocalPeople(local, me);
      const before = local;
      const wrote = await underHouseholdLock(async () => {
        await stillSharing();
        const latest = readLocal(schema);
        if (!latest || plain(latest) !== plain(before)) return false;
        writeLocal(schema, tagged, false);
        return true;
      });
      if (!wrote) continue;
      local = tagged;
    }
    if (me.pending) { await finish(me.device); continue; }
    // First sync after joining: the household's plan replaces this browser's (the join screen said so).
    const replace = me.base === null || local === null;
    // People another adult removed are never added back by a send whose answer was lost (Astra roll-93 Q02 J01-1).
    const { value, notices, renames } = replace ? { value: remote.household, notices: [] as Notice[], renames: [] }
      : mergeHousehold(me.base!, local!, remote.household, me.sent ?? null, new Set(remote.gone));
    // Everyone this merge removes from the shared plan joins the list of removed people sent with it. People already
    // missing from the shared plan were listed by the browser that removed them.
    const gone = replace ? remote.gone : goneAfter(remote.gone, [remote.household], value);
    // This browser's own additions that clash with someone else's id move to a fresh id here first, then the merge
    // runs again from that copy (so the plan sent and the plan kept here name each person the same way).
    // Only when no other tab has moved the base on since it was read (it writes the base before the plan here, so
    // people it already brought in are never taken for this browser's own additions).
    if (renames.length) {
      await underHouseholdLock(async () => {
        const fresh = await stillSharing();
        if (JSON.stringify(fresh.base ?? null) === JSON.stringify(me.base ?? null) && !fresh.pending) renameLocal(schema, renames);
      });
      continue;
    }
    // Once the server holds `value`, it becomes the base together with a pending local write, in one record update
    // (refused if a newer version is already stored), and the write is finished from that record. This browser's
    // plan is never written before the server took the change.
    // False when another tab already stored a newer version: then this result is dropped and the sync starts again.
    const id = pendingId();
    const remember = async (): Promise<boolean> => {
      // The oldest unconfirmed send stays the ancestor: a later attempt may never have reached the server, so it
      // must not replace a copy the server may already hold (and other adults may have edited since).
      // Only local people can later be removed here. The merged upload may also contain people
      // from the other browser that this browser has never seen.
      if (me.sent || replace) return true;
      try { await updateDevice(me.device, { sent: local }, { base: me.base, pending: null, sent: null }); return true; }
      catch (error) { if (error instanceof SyncProblem && error.message === "stale") return false; throw error; }
    };
    // Nothing changes in this browser's plan (an idle sync): no pending write, so nothing is written here at all.
    const nothingToWrite = !replace && local !== null && plain(local) === plain(value);
    const accept = async (patch: Partial<DeviceRecord>): Promise<boolean> => {
      try { await updateDevice(me.device, { ...patch, base: value, pending: nothingToWrite ? null : { from: local, to: value, replace, id }, sent: null }, { base: me.base, pending: null }); }
      catch (error) { if (error instanceof SyncProblem && error.message === "stale") return false; throw error; }
      await finish(me.device);
      return true;
    };

    const rogue = rogueDevices(state, remote.roster);
    if (state.rotate || rogue.length) {
      await stillSharing();
      if (!await remember()) continue;
      if (!await rotate(me, state, key, value, remote.roster, rogue, [], stillSharing, { from: local, to: value, replace, id }, gone)) continue;
      await finish(me.device);
      const after = readLocal(schema);
      return { kind: "synced", household: me.household, members: state.devices.filter(({ id }) => !rogue.includes(id)),
        hasRecovery: false, notices: told(notices), ...viewerStatus(me, value.map), map: value.map, device: me.device, checkedAt: new Date().toISOString(),
        unsent: after !== null && plain(after) !== plain(value) };
    }
    let version = state.version;
    if (remote.upgraded || plain(value) !== plain(remote.household) || gone.join() !== remote.gone.join()) {
      const sealed = await sealRecord(key, contents(value, remote.roster, gone), { household: me.household, epoch: state.epoch, version: version + 1 });
      // Remembered before it leaves, so a lost answer still leaves a common ancestor for the next merge; then the
      // last check, with nothing awaited between it and the request.
      if (!await remember()) continue;
      await stillSharing();
      const put = await api<{ ok: boolean; version?: number }>({ action: "put", device: me.device, epoch: state.epoch, base: version, ...sealed });
      if (!put.ok) continue;
      version = put.version!;
    }
    if (!await accept({ version, epoch: me.epoch })) continue;
    // A save made here while this pass ran is merged into this browser's plan, not into what the server took.
    const after = readLocal(schema);
    const unsent = after !== null && plain(after) !== plain(value);
    return { kind: "synced", household: me.household, members: state.devices, hasRecovery: state.hasRecovery,
      recoveryMadeOn: state.recoveryMadeOn ?? null, recoveryMine: state.recoveryMine === true, recoveryRev: state.recoveryRev, notices: told(notices), ...viewerStatus(me, value.map),
      map: value.map, device: me.device, checkedAt: new Date().toISOString(), unsent };
  }
  throw new SyncProblem("busy");
}

/**
 * New key for everyone left on the roster, linked to the old key, the record re-sealed under it, sent as one
 * change. Server rows that are not on the roster get nothing and are removed. False if the household moved on.
 */
async function rotate(me: DeviceRecord, state: ActiveState, key: CryptoKey, value: SyncedHousehold, roster: RosterEntry[], remove: string[],
  removeAdults: string[], ready: () => Promise<unknown>, pending?: DeviceRecord["pending"], gone: readonly string[] = []): Promise<boolean> {
  const leaving = (device: Member) => remove.includes(device.id) || removeAdults.includes(device.adultId);
  const active = state.devices.filter((device) => device.status === "active" && !leaving(device));
  const keep = roster.filter(({ d, k }) => active.some((device) => device.id === d && device.publicKey === k));
  if (!keep.some(({ d }) => d === me.device)) throw new SyncProblem("not_on_roster");
  const drop = active.filter((device) => !keep.some(({ d }) => d === device.id)).map(({ id }) => id);
  const epoch = state.epoch + 1; const raw = makeHouseholdKey();
  try {
    const wraps: Record<string, unknown> = {};
    for (const { d, k } of keep) wraps[d] = await wrapForDevice(raw, k, { household: me.household, device: d, epoch });
    const next = await importHouseholdKey(raw);
    const sealed = await sealRecord(next, contents(value, keep, gone), { household: me.household, epoch, version: state.version + 1 });
    const link = await sealKeyLink(key, raw, me.household, epoch);
    const removeIds = [...new Set([...remove, ...drop])].filter((id) => state.devices.some((device) => device.id === id));
    // Last check before anything leaves this browser: wrapping and sealing take time, and sharing may stop meanwhile.
    await ready();
    const result = await api<{ ok: boolean; version?: number }>({ action: "rotate", device: me.device, remove: removeIds, removeAdults,
      epoch, base: state.version, ...sealed, wraps, recovery: null, link });
    if (!result.ok) return false;
    const keyed = { key: next, fp: await keyFingerprint(raw, me.household, epoch), epoch, version: result.version! };
    // A revocation re-seals the shared plan as-is. Preserve any unconfirmed send and pending local
    // changes, upgrading their tags too, without uploading them or advancing the merge base.
    const copies = pending ? { base: value, sent: null, pending } : await tagLegacyCopies(me);
    const expected = pending ? { base: me.base, pending: null } : { base: me.base, pending: me.pending, sent: me.sent };
    try { await updateDevice(me.device, { ...keyed, ...copies }, expected); }
    catch (problem) {
      if (!(problem instanceof SyncProblem && problem.message === "stale")) throw problem;
      // Another tab moved this browser's base on meanwhile: keep the new key (the server has changed it) but not
      // this merge, so the next sync merges from that tab's newer base.
      await updateDevice(me.device, keyed);
    }
    return true;
  } finally { forget(raw); }
}

/**
 * Remove one browser, or an adult with every browser they have now or are asking to add (decided by the server
 * in the same transaction). Rotates the key so they get nothing new. Uses the shared record as it is on the
 * server, so nothing private from this browser is sent first.
 */
export async function removeFromHousehold(target: { devices?: string[]; adult?: string }): Promise<void> {
  const gen = started();
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const stored = await loadDevice(); if (!stored) throw new SyncProblem("not_sharing");
    const ready = () => sharingStill(gen, stored.device);
    const state = await activeState(stored);
    const mine = state.devices.find((device) => device.id === stored.device);
    if (target.devices?.includes(stored.device) || (target.adult && mine?.adultId === target.adult)) throw new SyncProblem("use_leave");
    const { me, key } = await currentKey(stored, state);
    const now = await openContents(key, me.household, state);
    onRoster(me, now.roster);
    if (await rotate(me, state, key, now.household, now.roster, target.devices ?? [], target.adult ? [target.adult] : [], ready, undefined, now.gone)) return;
  }
  throw new SyncProblem("busy");
}

export interface StopResult {
  /** This browser's keys and sync record are gone, so it can't read or send anything new. */
  local: "done" | "failed" | "unconfirmed";
  /** False when browser storage couldn't record the stop for this browser's other tabs (one joining could still save keys). */
  othersTold?: boolean;
  /** The server has dropped this browser (or all of this adult's browsers). Others see the change. */
  server: "done" | "failed" | "not-needed" | "unknown";
  /** The household plan in this browser. */
  plan: "kept" | "cleared" | "failed";
  /** What was asked, and the browser's id so the server part can be tried again after its keys are gone. */
  everywhere: boolean; device?: string;
}
/**
 * Stop sharing on this browser now. Local first, so it works offline, signed out or after an error: the keys are
 * deleted before anything is sent. Then it asks the server to drop this browser (or all of this adult's
 * browsers). Each part is reported separately and never claimed when it didn't happen.
 */
export async function stopSharing(schema: MemberSchema, everywhere: boolean, clearPlan: boolean): Promise<StopResult> {
  stops += 1;
  const told = bumpStopMark(clearPlan);
  let unreadable = false;
  const me = await loadDevice().catch(() => { unreadable = true; return undefined; });
  let local: StopResult["local"] = "done";
  // Blocked (another tab holds the database open): the deletion stays queued and finishes once that tab lets go.
  // Nothing here opens the database again, since that open would wait behind the deletion and this would never
  // return; the stop counter already keeps this tab's syncs from writing, and the plan is left as it is.
  try { await forgetDevice(); } catch { local = "failed"; }
  // Keys gone here, but other tabs couldn't be told: one still joining or recovering could save new keys, so this
  // is never reported as stopped (and the plan isn't cleared on that claim).
  if (local === "done" && !told) local = "unconfirmed";
  window.dispatchEvent(new Event(VIEWER_EVENT));
  let plan: StopResult["plan"] = "kept";
  // The plan is cleared only once this browser has really stopped sharing.
  if (clearPlan && local === "done") {
    try {
      await withHouseholdLock(() => updateMemberHeld(schema, (member) => {
        if (member.version !== 2) return member;
        const slices = { ...member.slices }; delete slices[SLICE]; delete slices[MARKS_SLICE]; delete slices[PROGRAMMES_SLICE]; delete slices[SYNC_SLICE];
        return { ...member, slices };
      }));
      plan = "cleared";
    } catch { plan = "failed"; }
  }
  // Leaving everywhere is account-wide on the server, so it is always asked, even if this browser's record couldn't
  // be read (the id is then only a placeholder). One browser alone, unread, is never reported as nothing to change.
  const device = me?.device ?? (everywhere ? crypto.randomUUID() : undefined);
  const server: StopResult["server"] = device ? await retryLeave(device, everywhere) : unreadable ? "unknown" : "not-needed";
  return { local, othersTold: told, server, plan, everywhere, device };
}
/** Ask the server to drop this browser (or all of this adult's browsers). Needs only the id and a sign-in. */
export async function retryLeave(device: string, everywhere: boolean): Promise<"done" | "failed"> {
  try { await api({ action: "leave", device, everywhere }); return "done"; } catch { return "failed"; }
}

/** After losing every device: a signed-in adult rejoins on this browser with the printed recovery code. */
export async function restoreWithCode(code: string): Promise<void> {
  needLocks();
  const start = started();
  const found = await api<{ household: string; epoch: number; recovery: unknown; version: number; iv: string; ciphertext: string;
    active: { id: string; publicKey: string }[] }>({ action: "recovery" });
  const raw = await unwrapWithRecovery(found.recovery, code, found.household, found.epoch).catch(() => { throw new SyncProblem("wrong_code"); });
  let me: DeviceRecord; let key: CryptoKey;
  try {
    key = await importHouseholdKey(raw);
    const now = await openContents(key, found.household, found);
    const proof = await recoveryProof(code, found.recovery, found.household, found.epoch);
    const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
    const wrapped = await wrapForDevice(raw, keys.publicKey, { household: found.household, device, epoch: found.epoch });
    // Only browsers the server still has, plus this one, so a stale roster can't grow past the limit.
    const roster = [...now.roster.filter(({ d, k }) => found.active.some((device) => device.id === d && device.publicKey === k)), { d: device, k: keys.publicKey }];
    if (roster.length > 12) throw new SyncProblem("household_full");
    const sealed = await sealRecord(key, contents(now.household, roster, now.gone), { household: found.household, epoch: found.epoch, version: found.version + 1 });
    // Last check before anything leaves this browser (sharing stopped or the plan cleared meanwhile).
    if (interrupted(start)) throw new SyncProblem("cleared_here");
    const result = await api<{ ok: boolean; version?: number }>({ action: "recover", household: found.household, device, publicKey: keys.publicKey,
      epoch: found.epoch, wrapped, base: found.version, ...sealed, proof });
    if (!result.ok) throw new SyncProblem("busy");
    me = { household: found.household, device, privateKey: keys.privateKey, publicKey: keys.publicKey, epoch: found.epoch,
      version: result.version!, base: null, key, fp: await keyFingerprint(raw, found.household, found.epoch), viewer: null, viewerChosen: false };
    await saveEnrolment(me, start);
  } finally { forget(raw); }
  // If someone left since the last key change, change it now, before this browser does anything else.
  try {
    const state = await activeState(me);
    const now = await openContents(key, me.household, state);
    const rogue = rogueDevices(state, now.roster);
    if (state.rotate || rogue.length) await rotate(me, state, key, now.household, now.roster, rogue, [], () => sharingStill(start, me.device), undefined, now.gone);
  } catch { /* The next sync rotates. */ }
}
