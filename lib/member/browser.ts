"use client";
import { useEffect, useRef, useState } from "react";
import { MARKS_SLICE, SLICE, portableMap, readHouseholdMap } from "../household/state";
import { PROGRAMMES_SLICE } from "../programmes/slice";
import { checkMember, currentAccount } from "../household/browser-privacy";
import { HOUSEHOLD_LOCK, withHouseholdLock } from "../household/lock";
import { belongsToAccount, sealBackup } from "../household/backup";
import { answersToBackUp, restoreTemporaryAnswers, storedAnswers } from "../first-phone/browser";
import { STORAGE_KEY } from "../first-phone/choices";
import { inTurn } from "../first-phone/lock";
import { KEEP_ANSWERS } from "../first-phone/keep-switch";
import { PROGRESS_KEY, openRecord, sealRecord, todayLocal } from "../first-phone/progress";
import type { Saving } from "./saving";
import type { MemberSchema } from "./types";
import { MEMBER_CHANGE_EVENT } from "./change-event";
import { saveFile as saveOutput, saveOrigin, type SaveOutcome } from "../files/output";
import {
  MAX_MEMBER_FILE_CHARS, MAX_SLICES_CHARS, MEMBER_KEY, MEMBER_SLICES_KEY,
  emptyBackup, emptyMember, parseBackup, parseMember, parseStoredProgress, type MemberState, type MemberBackup,
} from "./state";

export { MEMBER_CHANGE_EVENT };
function announce() {
  try { window.dispatchEvent(new Event(MEMBER_CHANGE_EVENT)); } catch { /* No window: nothing to tell. */ }
}

export function readMember(schema: MemberSchema): MemberState {
  checkMember();
  const storage = window.localStorage;
  const raw = storage.getItem(MEMBER_KEY);
  if (raw !== null && raw.length > MAX_MEMBER_FILE_CHARS) throw new Error("Invalid saved choices");
  // Keep first-phone library consumers on the original record even after the new tools save slices.
  const legacy = raw === null ? emptyMember() : parseMember(JSON.parse(raw), { ...schema, sliceReaders: undefined });
  if (!legacy) throw new Error("Invalid saved choices");
  if (!schema.sliceReaders) return legacy;

  const storedSlices = storage.getItem(MEMBER_SLICES_KEY);
  if (storedSlices !== null && storedSlices.length > MAX_SLICES_CHARS) throw new Error("Invalid saved choices");
  const slices: unknown = storedSlices === null ? {} : JSON.parse(storedSlices);
  const member = parseMember({ ...legacy, version: 2, slices }, schema);
  if (!member) throw new Error("Invalid saved choices");
  return member;
}
function backupFor(member: MemberState, schema: MemberSchema): MemberBackup {
  const choices = answersToBackUp();
  const storedProgress = window.localStorage.getItem(PROGRESS_KEY);
  if (storedProgress !== null && storedProgress.length > MAX_MEMBER_FILE_CHARS) throw new Error("Invalid saved choices");
  const backup = parseBackup({
    version: member.version, member, choices,
    progress: storedProgress === null ? emptyBackup().progress : openRecord(storedProgress).saved,
  }, schema);
  if (!backup) throw new Error("Invalid saved choices");
  if (backup.version === 2) {
    const map = readHouseholdMap(backup.member.slices[SLICE]);
    if (map) backup.member.slices[SLICE] = portableMap(map);
  }
  return backup;
}
export function readBackup(schema: MemberSchema): MemberBackup {
  return backupFor(readMember(schema), schema);
}
/** The same, read while no other tab is writing, so a download never holds parts of two plans (Astra roll-44 Q06 J01-4). */
export async function readBackupInTurn(schema: MemberSchema): Promise<MemberBackup> {
  return withHouseholdLock(() => inTurn(() => readBackup(schema)));
}
const UNREADABLE = "unreadable";
/**
 * What is saved in this browser right now, as one string to compare (Astra A08 J06-2). It holds each record exactly as
 * stored, so a change to one shows even while another is damaged (Q17 J01-1). A bare "unreadable" means the browser
 * won't give up the records at all, so nothing can be compared.
 */
export function savedState(schema: MemberSchema): string {
  let records: string;
  try { records = JSON.stringify([MEMBER_KEY, MEMBER_SLICES_KEY, STORAGE_KEY, PROGRESS_KEY].map((key) => window.localStorage.getItem(key))); }
  catch { return UNREADABLE; }
  try { return JSON.stringify([readBackup(schema), records]); } catch { return `${UNREADABLE} ${records}`; }
}
/** Whether savedState found something it couldn't read. */
export const isUnreadable = (state: string): boolean => state.startsWith(UNREADABLE);
type StorageEntry = readonly [key: string, value: string | null];
function memberEntries(member: MemberState): StorageEntry[] {
  const { lessons, tools, practice } = member;
  const entries: StorageEntry[] = [[MEMBER_KEY, JSON.stringify({ version: 1, lessons, tools, practice })]];
  if (member.version === 2) {
    entries.push([MEMBER_SLICES_KEY, Object.keys(member.slices).length ? JSON.stringify(member.slices) : null]);
  }
  return entries;
}
/** The replacement failed, and so did putting everything back. */
export class NotPutBack extends Error {}
/**
 * All of the entries, or none: a write that fails, or a removal that did nothing, puts back what was there. `seen` is what
 * a key held when the caller decided; if it holds something else now, nothing is changed.
 */
function replaceEntries(entries: readonly StorageEntry[], seen: readonly StorageEntry[] = []): void {
  checkMember();
  const storage = window.localStorage;
  const before = entries.map(([key]) => [key, storage.getItem(key)] as const);
  if (seen.some(([key, value]) => storage.getItem(key) !== value)) throw new Error("Saved choices changed");
  function write([key, value]: StorageEntry) {
    if (value === null) storage.removeItem(key); else storage.setItem(key, value);
    if (storage.getItem(key) !== value) throw new Error("Browser storage did not change");
  }
  let done = 0;
  try {
    for (const entry of entries) { done += 1; write(entry); }
  } catch (error) {
    // Last change first, so each step back needs only the room it had on the way in.
    let lost = false;
    for (const [key, value] of before.slice(0, done).reverse()) {
      try { if (storage.getItem(key) !== value) write([key, value]); } catch { lost = true; }
    }
    throw lost ? new NotPutBack("Could not put saved choices back") : error;
  }
}
/**
 * Validate the entire replacement before writing. Legacy restores leave opted-in slices alone. A restore never deletes
 * or replaces first-phone answers this device is keeping (practice check A08 F3, and its review): while a readable kept
 * record exists, it and its dated steps stay exactly as stored, and the Keep box stays ticked, whatever the file holds.
 * The file's answers and steps are restored only where nothing is kept (for this tab, as the file holds no Keep tick).
 * Only `clear` (Clear everything) removes the kept record. A record that is damaged for certain is replaced, because the
 * file is how a parent recovers, and so are kept answers' steps that are damaged (restorePlan, Astra H07 J01-1). When the browser won't say what is there, nothing changes (Astra roll-6 J01-2).
 */
/**
 * First-phone progress stored here that can't be read for certain: too long, not a sealed record, or not valid steps.
 * A missing record is not damaged.
 */
function progressDamaged(schema: MemberSchema): boolean {
  const raw = window.localStorage.getItem(PROGRESS_KEY);
  if (raw === null) return false;
  if (raw.length > MAX_MEMBER_FILE_CHARS) return true;
  try { return parseStoredProgress(openRecord(raw).saved, schema) === null; } catch { return true; }
}
/**
 * What a restore will do with first-phone answers and steps, the same decision restoreBackup acts on, so the preview and
 * the message after it say what really happens (Astra H07 J01-2). Kept answers keep their dated steps, unless those
 * steps are damaged: then the file's steps go in beside the kept answers, as the file is how a parent recovers
 * (Astra H07 J01-1). "blocked" when the browser won't say what is kept.
 */
export function restorePlan(schema: MemberSchema, clear = false): { keepAnswers: boolean; keepProgress: boolean } | "blocked" {
  const stored = storedAnswers();
  if (stored.state === "blocked" || (stored.state === "withdrawn" && !clear)) return "blocked";
  const keepAnswers = !clear && stored.state === "kept";
  return { keepAnswers, keepProgress: keepAnswers && !progressDamaged(schema) };
}
export function restoreBackup(backup: MemberBackup, schema: MemberSchema, { clear = false, expected }: { clear?: boolean; expected?: string } = {}): void {
  const parsed = parseBackup(backup, schema);
  if (!parsed) throw new Error("Invalid backup");
  if (checkMember() && !belongsToAccount(backup) && JSON.stringify(parsed) !== JSON.stringify(emptyBackup(schema))) {
    throw new Error("Invalid backup account");
  }
  // What the adult confirmed is checked in the same step that writes, with nothing awaited between the check and the
  // write (Astra R40 J01-1). An unreadable state matches only the same damaged records: the household page passes it
  // only after its preview has said the saved choices could not be read, as an explicit recovery.
  if (expected !== undefined) {
    const now = savedState(schema);
    if (now !== expected) throw new SavedChoicesChanged();
    if (now === UNREADABLE) throw new Error("Could not read saved choices");
  }
  // When the browser won't say what first-phone answers are kept, nothing changes (Astra roll-6 J01-2).
  const stored = storedAnswers();
  // Nor when a removal couldn't be confirmed: what is there may be another tab's healthy answers (Q18 J01-2).
  const plan = restorePlan(schema, clear);
  if (plan === "blocked" || stored.state === "blocked") throw new Error("Could not read saved choices");
  const { keepAnswers: keep, keepProgress } = plan;
  // Kept answers with damaged steps: the file's steps go in beside them, but only if the two read together as a valid
  // household download, so the next save works; checked before anything is written (Astra H07 J01-1).
  if (keep && !keepProgress && !parseBackup({ version: parsed.version, member: parsed.member, choices: answersToBackUp(), progress: parsed.progress }, schema)) {
    throw new Error("Invalid backup");
  }
  replaceEntries([
    ...memberEntries(parsed.member),
    // While answers can't be kept, an earlier record is never shown, so only Clear everything removes it.
    ...(clear || (KEEP_ANSWERS && !keep) ? [[STORAGE_KEY, null] as const] : []),
    ...(keepProgress ? [] : [[PROGRESS_KEY, clear ? null : sealRecord(parsed.progress)] as const]),
  ], clear || stored.state === "none" ? [] : [[STORAGE_KEY, stored.raw]]);
  // The saved record is already as it should be, so this only sets what this tab shows.
  restoreTemporaryAnswers(keep ? null : parsed.choices);
  announce();
}
export { HOUSEHOLD_LOCK, withHouseholdLock };
/** restoreBackup found saved choices other than the ones the adult confirmed, and wrote nothing. */
export class SavedChoicesChanged extends Error {
  constructor() { super("Saved choices changed"); }
}
/**
 * What this page was showing has been cleared since, here or in another tab, or its household map has been changed there.
 * A late save must not bring the old one back.
 */
export class MemberCleared extends Error {
  constructor() { super("Saved choices were cleared"); }
}
const some = (record: object) => Object.keys(record).length > 0;
/** Whether a whole part that was on show (the map, lessons, a tool's choices) has gone from what is stored now. */
function clearedSince(seen: MemberState, now: MemberState): boolean {
  return (["lessons", "tools", "practice"] as const).some((part) => some(seen[part]) && !some(now[part])) ||
    (seen.version === 2 && now.version === 2 && Object.keys(seen.slices).some((slug) => !(slug in now.slices)));
}
/** The household map alone is saved whole, made from the one on show. Every other change is made to what is stored now. */
const mapOf = (member: MemberState): string | undefined => member.version === 2 ? JSON.stringify(member.slices[SLICE]) : undefined;
/** The map and its done marks: a mark made on one map means nothing on another. */
const householdOf = (member: MemberState): string => member.version === 2 ? JSON.stringify([member.slices[SLICE], member.slices[MARKS_SLICE]]) : "";
/** Programme progress, which is kept by person id on the map (lib/programmes). */
const programmesOf = (member: MemberState): string | undefined => member.version === 2 ? JSON.stringify(member.slices[PROGRAMMES_SLICE]) : undefined;
/**
 * Whether `candidate` changes programme progress in a way the page couldn't have meant (Astra roll-80 Q10): made while
 * another tab had replaced or restored the household map, a start, tick, finish or removal for "p2" would land on
 * whoever is "p2" now (J01-4); and a change that deletes the progress, such as clearing the map, made while another tab
 * had saved progress since, would delete steps the page never showed (J01-2).
 */
function staleProgrammes(seen: MemberState, current: MemberState, candidate: MemberState): boolean {
  if (programmesOf(candidate) === programmesOf(current)) return false;
  if (mapOf(seen) !== mapOf(current)) return true;
  return candidate.version === 2 && candidate.slices[PROGRAMMES_SLICE] === undefined && programmesOf(seen) !== programmesOf(current);
}
/**
 * Reads, changes and writes in one step, in the household lock, so a save never overlaps a clear or restore in another
 * tab (Astra Q18 J01-13). `seen` is what the page was showing when the adult chose: if part of it has been cleared since,
 * nothing is written, because `change` may carry the cleared part. Nor is a new household map made from an older one: it
 * could bring back a child another tab removed (Astra roll-20 Q03 J01-6). A promise where the browser has locks.
 */
export function updateMember(schema: MemberSchema, change: (current: MemberState) => MemberState, seen?: MemberState): MemberState | Promise<MemberState> {
  return withHouseholdLock(() => updateMemberHeld(schema, change, seen));
}
/** The same, for a caller that already holds the household lock. */
export function updateMemberHeld(schema: MemberSchema, change: (current: MemberState) => MemberState, seen?: MemberState): MemberState {
  const current = readMember(schema);
  if (seen && clearedSince(seen, current)) throw new MemberCleared();
  const candidate = change(current);
  if (seen && householdOf(candidate) !== householdOf(current) && mapOf(seen) !== mapOf(current)) throw new MemberCleared();
  if (seen && staleProgrammes(seen, current, candidate)) throw new MemberCleared();
  const next = candidate.version === current.version ? parseMember(candidate, schema) : null;
  if (!next) throw new Error("Invalid choice");
  // An opted-in update must also leave a backup that fits the file import limit.
  if (next.version === 2) backupFor(next, schema);
  replaceEntries(memberEntries(next));
  announce();
  return next;
}
/** The copy as downloaded: with the day it was saved, unless that would make it too large to restore (B03 F4). */
export function datedFile(backup: MemberBackup, schema: MemberSchema, today: string, parse = parseBackup): MemberBackup {
  const { savedOn: _old, ...plain } = backup;
  const dated = { ...plain, savedOn: today } as MemberBackup;
  return parse(dated, schema) ? dated : plain as MemberBackup;
}
export function downloadBackup(backup: MemberBackup, schema: MemberSchema): Promise<SaveOutcome> {
  const parsed = parseBackup(backup, schema);
  if (!parsed) throw new Error("Invalid backup");
  const account = checkMember();
  // Asked again just before the hand-over, after the sealing and the app's waits: another adult may have signed in, or
  // another tab may have cleared or changed the choices (Astra B34 J03-2, roll-20 Q03 J01-7).
  const still = () => {
    try { return checkMember() === account && JSON.stringify(readBackup(schema)) === JSON.stringify(parsed); } catch { return false; }
  };
  if (!still()) throw new Error("Saved choices changed");
  const file = datedFile(parsed, schema, todayLocal());
  // Existing standalone tools use the plain file contract. A signed-in page always seals its download.
  if (!account) return saveBackupFile(JSON.stringify(file, null, 2), still);
  return sealBackup(file).then((file) => {
    if (currentAccount() !== account) throw new Error("Account changed");
    return saveBackupFile(file, still);
  });
}
/** Resolves how the save went (lib/files/output); callers say "prepared" only when fileDone. */
function saveBackupFile(file: string, stillValid?: () => boolean): Promise<SaveOutcome> {
  return saveOutput({ name: "household-choices.json", type: "application/json", data: file }, saveOrigin(), stillValid);
}
const NOT_SAVED = "Could not save this choice. Your saved choices were not replaced.";
/** Putting things back failed too, so nothing may be said about what is saved (Astra Q18 J01-15). */
export const NOT_VERIFIED = "Could not save this choice. We couldn’t verify your previous data. Reload to check your saved choices.";
export function useMember(schema: MemberSchema) {
  const [state, setState] = useState<MemberState>(() => emptyMember(schema));
  const [readError, setReadError] = useState(false);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  // What the page shows now, for a change that waits its turn. Null until something has been read.
  const shown = useRef<MemberState | null>(null);
  const show = (next: MemberState) => { shown.current = next; setState(next); };
  const reload = useRef(() => {});
  useEffect(() => {
    const load = () => {
      try { show(readMember(schema)); setReadError(false); setMessage(""); }
      catch { shown.current = null; setState(emptyMember(schema)); setReadError(true); setMessage("Saved choices could not be read. Nothing was changed. Use Household to clear them or restore a valid download."); }
      setReady(true);
    };
    reload.current = load;
    load(); window.addEventListener("storage", load); window.addEventListener(MEMBER_CHANGE_EVENT, load);
    return () => { window.removeEventListener("storage", load); window.removeEventListener(MEMBER_CHANGE_EVENT, load); };
  }, [schema]);
  /**
   * True only once the change is stored. While it waits its turn the choice shows (unless `early` is off), but nothing says that it is saved.
   * `seenAt` is what the page showed when the adult chose, taken by a caller that waits before saving (snapshot()), so a
   * newer save from another tab, shown meanwhile, is never what the change is checked against (Astra roll-100 Q03 J01-2).
   */
  function update(change: (current: MemberState) => MemberState, early = true, seenAt?: MemberState | null): Saving {
    const seen = (seenAt === undefined ? shown.current : seenAt) ?? undefined;
    const saved = (next: MemberState) => { show(next); setMessage("Saved in this browser only."); return true; };
    const failed = (error: unknown) => {
      // The page goes back to what is stored.
      if (error instanceof MemberCleared || shown.current !== (seen ?? null)) reload.current();
      setMessage(error instanceof NotPutBack ? NOT_VERIFIED : NOT_SAVED);
      return false;
    };
    try {
      const saving = updateMember(schema, change, seen);
      if (!(saving instanceof Promise)) return saved(saving);
      setMessage("");
      if (early) try {
        const next = seen && parseMember(change(seen), schema);
        if (next) show(next);
      } catch { /* The save will say so. */ }
      return saving.then(saved, failed);
    } catch (error) { return failed(error); }
  }
  /** What the page shows now, to keep for a change made after a wait (update's `seenAt`). */
  const kept: { snapshot?: () => MemberState | null } = { snapshot: () => shown.current };
  return { state, ready, readError, message, update, ...kept };
}
