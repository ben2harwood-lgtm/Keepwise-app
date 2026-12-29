"use client";
import { nullable, readRecord, validDay } from "../../contracts/primitives";
import { checkMember, currentAccount } from "../../lib/household/browser-privacy";
import { INCIDENT_LOCK } from "../../lib/household/incident-lock";
import { serverDay } from "../../lib/household/server-day";
import { INCIDENT_KEYS, incidentKey, PROBLEMS, type Problem } from "./key";
import { parsePlans, validId, type Entry } from "./logic/book";
import { addDays, addMonths } from "./logic/days";

/**
 * The only file in this feature that stores anything. One record for each kind of problem, on this device, for the
 * signed-in adult, written only after they press the button to keep it. Nothing here sends anything, and nothing else
 * reads a record.
 *
 * A record names the adult it belongs to, so no other adult can be shown it. It has two random marks: `made` stays the
 * same until the record is deleted, and `version` is new with every change. Nothing is written or deleted unless the
 * version is still the one this page last saw, so an old page never undoes a newer one (Astra roll-31 Q03 J01-9).
 */
const FINISHED_DAYS = 30;
const UNCHANGED_MONTHS = 12;
/** Room for every plan a problem can have. */
const MAX_CHARS = 120_000;

/** Checks a stored plan against the path that made it. Null refuses it. */
export type Slot<R> = {
  problem: Problem; parse: (value: unknown) => R | null;
  /** The plan without the answers this path never keeps on the device. */
  keepable?: (record: R) => R;
};
/** Both days are the server's. Null means it couldn't be asked at the time: the next visit that can ask puts the day in. */
type Dates = { changedOn: string | null; finishedOn: string | null };
type Envelope = Dates & { format: 1; owner: string; made: string; version: string; plans: unknown };
export type Mark = { made: string; version: string };
export type Found<R> = { state: "kept"; plans: Entry<R>[]; mark: Mark; endsOn: string | null };
export type Opened<R> = { state: "none" | "unavailable" } | { state: "unreadable" } | Found<R>;
export type Written = { state: "kept"; mark: Mark; endsOn: string | null } | { state: "conflict" | "failed" };

/** Sent within this page whenever a record changes or goes, because a browser only tells the other tabs. */
export const SWEPT = "keepwise:incident-swept";

const stored = () => { try { return JSON.stringify(INCIDENT_KEYS.map((key) => window.localStorage.getItem(key))); } catch { return ""; } };
const HOLD_MS = 50;
const WAIT_MS = 3_000;
const locking = () => typeof navigator !== "undefined" && !!navigator.locks;

/** Tells this page about any change `run` made, even if it then failed part way. */
function telling(run: () => void): void {
  const before = stored();
  try { run(); } finally { if (stored() !== before) window.dispatchEvent(new Event(SWEPT)); }
}

/**
 * One tab at a time, and never while a sign-out is clearing this browser, which takes the same lock. After a change the
 * turn is held a moment longer, because the other tabs see it slightly late. Nothing is ever changed out of turn: if
 * another tab is stuck, `busy` runs instead. A browser without locks never keeps a record at all (`keepRecord`), so there
 * is nothing two of its tabs could disagree about.
 */
export function exclusive(run: () => void, busy: () => void): void {
  if (!locking()) { telling(run); return; }
  let started = false;
  const waited = new AbortController();
  const timer = setTimeout(() => waited.abort(), WAIT_MS);
  navigator.locks.request(INCIDENT_LOCK, { signal: waited.signal }, async () => {
    started = true;
    clearTimeout(timer);
    const before = stored();
    telling(run);
    if (stored() !== before) await new Promise((done) => setTimeout(done, HOLD_MS));
  }).catch((error: unknown) => { clearTimeout(timer); if (started) throw error; busy(); });
}

const newMark = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, "0")).join("");
/** Throws once another adult has signed in, the browser is being cleared or the sign-in has ended. */
const adult = () => currentAccount().owner;

type Loose = Dates & { owner: string; plans?: unknown };
/** Whose it is and when it goes, even if a newer release wrote it and the rest can't be opened here. Null if it doesn't say. */
function readOwner(raw: string): Loose | null {
  try {
    const all = JSON.parse(raw) as Partial<Loose> | null;
    return all && typeof all.owner === "string" && all.owner && nullable(validDay)(all.changedOn) && nullable(validDay)(all.finishedOn) ? all as Loose : null;
  } catch { return null; }
}
/** The whole record, or null if anything about it isn't right. The plans are checked by their own path. */
function readEnvelope(raw: string): Envelope | null {
  if (raw.length > MAX_CHARS) return null;
  try {
    return readRecord<Envelope>(JSON.parse(raw), {
      format: (value) => value === 1, owner: (value) => typeof value === "string" && value !== "", made: validId, version: validId,
      changedOn: nullable(validDay), finishedOn: nullable(validDay), plans: () => true,
    });
  } catch { return null; }
}
const allDone = (plans: unknown) => Array.isArray(plans) && plans.length > 0 && plans.every((plan) => (plan as { done?: unknown } | null)?.done === true);

/** The day a record goes, or null while its days are still to be put in. */
function goesOn({ changedOn, finishedOn }: Dates): string | null {
  const days = [changedOn && addMonths(changedOn, UNCHANGED_MONTHS), finishedOn && addDays(finishedOn, FINISHED_DAYS)].filter((day) => day !== null);
  return days.sort()[0] ?? null;
}

/**
 * Deletes records past their time, and any that belong to somebody else. Runs whenever a signed-in part of the site opens.
 * Without a day from the server nothing goes for its age: this device's clock may be wrong.
 */
export function sweepRecords(): void {
  let owner: string;
  try { owner = adult(); } catch { return; }
  const today = serverDay();
  const storage = window.localStorage;
  let changed = false;
  for (const key of INCIDENT_KEYS) {
    const raw = storage.getItem(key);
    if (raw === null) continue;
    const kept = readOwner(raw);
    if (!kept) {
      if (!today) continue;
      // Nothing can open this, and nothing says whose it is or how old. What it held goes now. A blank record stays for 30
      // days, so the adult is still told that something was lost.
      const blank: Envelope = { format: 1, owner, made: newMark(), version: newMark(), changedOn: today, finishedOn: today, plans: null };
      try { storage.setItem(key, JSON.stringify(blank)); } catch { storage.removeItem(key); }
      changed = true;
    } else if (kept.owner !== owner) { storage.removeItem(key); changed = true; }
    else if (today) {
      const ends = goesOn(kept);
      if (ends && ends <= today) { storage.removeItem(key); changed = true; continue; }
      // Written while the server couldn't be asked, or dated by a mistake that would keep it too long.
      const wrong = (day: string | null) => day === null || day > addDays(today, 2);
      const dates = { changedOn: wrong(kept.changedOn) ? today : kept.changedOn, finishedOn: kept.finishedOn === null && !allDone(kept.plans) ? null : wrong(kept.finishedOn) ? today : kept.finishedOn };
      if (dates.changedOn !== kept.changedOn || dates.finishedOn !== kept.finishedOn) {
        // The same version: only the days were missing, so no open page has to choose between copies.
        try { storage.setItem(key, JSON.stringify({ ...kept, ...dates })); changed = true; } catch { /* The next visit tries again. */ }
      }
    }
  }
  if (changed) window.dispatchEvent(new Event(SWEPT));
}

/** The signed-in adult's own record, if it is there and its time isn't up. */
function mine(problem: Problem): { raw: string; kept: Envelope | null } | null {
  const owner = adult();
  const raw = window.localStorage.getItem(incidentKey(problem));
  if (raw === null) return null;
  const whose = readOwner(raw), today = serverDay(), ends = whose && goesOn(whose);
  return whose && (whose.owner !== owner || (today && ends && ends <= today)) ? null : { raw, kept: readEnvelope(raw) };
}

/** Which problems have something kept, for the signed-in adult. A notice that something was lost isn't a kept record. */
export function keptProblems(): Problem[] {
  try {
    sweepRecords();
    return PROBLEMS.filter((problem) => { const found = mine(problem); return found !== null && found.kept?.plans !== null; });
  } catch { return []; }
}

export function openRecord<R>(slot: Slot<R>): Opened<R> {
  try { sweepRecords(); return peekRecord(slot); } catch { return { state: "unavailable" }; }
}

/** Reads a record and changes nothing. */
export function peekRecord<R>({ problem, parse }: Slot<R>): Opened<R> {
  try {
    const found = mine(problem);
    if (!found) return { state: "none" };
    const plans = found.kept && parsePlans(found.kept.plans, parse);
    if (!plans) return { state: "unreadable" };
    const { made, version } = found.kept!;
    return { state: "kept", plans, mark: { made, version }, endsOn: goesOn(found.kept!) };
  } catch { return { state: "unavailable" }; }
}

/**
 * Keeps the plans, or leaves what is stored alone. `seen` is the version this page last saw, or null to keep something
 * where nothing is. Writing the same plans back never restarts their 12 months.
 */
export function keepRecord<R>(slot: Slot<R>, all: readonly Entry<R>[], seen: string | null): Written {
  try {
    if (!locking()) return { state: "failed" };
    const owner = adult();
    // What is past its time, or somebody else's, goes first. An old page never gives a record another year.
    sweepRecords();
    const now = mine(slot.problem);
    if (seen === null ? now !== null : now?.kept?.version !== seen) return { state: "conflict" };
    const before = now?.kept ?? null;
    const plans = all.map(({ id, done, record }) => ({ id, done, record: slot.keepable ? slot.keepable(record) : record }));
    if (before && JSON.stringify(before.plans) === JSON.stringify(plans)) {
      return { state: "kept", mark: { made: before.made, version: before.version }, endsOn: goesOn(before) };
    }
    const today = serverDay();
    // A plan that joins a finished record starts its 30 days again, so none goes sooner than the page said.
    const known = (before?.plans ?? []) as { id: string }[];
    const finishedOn = plans.every(({ id }) => known.some((plan) => plan.id === id)) ? before?.finishedOn ?? today : today;
    const kept: Envelope = {
      format: 1, owner, made: before?.made ?? newMark(), version: newMark(), changedOn: today,
      finishedOn: allDone(plans) ? finishedOn : null, plans,
    };
    const raw = JSON.stringify(kept);
    if (!parsePlans(readEnvelope(raw)?.plans, slot.parse)) return { state: "failed" };
    const key = incidentKey(slot.problem);
    window.localStorage.setItem(key, raw);
    return window.localStorage.getItem(key) === raw ? { state: "kept", mark: { made: kept.made, version: kept.version }, endsOn: goesOn(kept) } : { state: "failed" };
  } catch { return { state: "failed" }; }
}

/** For Household's clear everything: it waits its turn, so another tab can't be part way through a change. Fails if it never comes. */
export const inIncidentTurn = <T>(work: () => T) => new Promise<T>((done, fail) => exclusive(() => {
  try { done(work()); } catch (error) { fail(error); }
}, () => fail(new Error("Another tab is using the kept records"))));

/** Names what is stored for a problem now: its version, or the whole of it if it can't be opened. Throws if that can't be read. */
const versionNow = (problem: Problem) => { const found = mine(problem); return found && (found.kept?.version ?? found.raw); };
/** The same, before the adult is asked about deleting it. Null if nothing is there, or it can't be read. */
export function storedVersion(problem: Problem): string | null {
  try { return versionNow(problem); } catch { return null; }
}

/** Deletes the one record this page showed the adult, and nothing that has replaced it since. */
export function deleteSeen(problem: Problem, seen: string | null): "deleted" | "changed" | "unchecked" | "failed" {
  try { adult(); } catch { return "failed"; }
  let now: string | null;
  // Not knowing what is there isn't the same as nothing being there.
  try { now = versionNow(problem); } catch { return "unchecked"; }
  if (now !== null && now !== seen) return "changed";
  return deleteRecords([problem]) ? "deleted" : "failed";
}

/** True only once the record, or every record, is gone. */
export function deleteRecords(problems: readonly Problem[] = PROBLEMS): boolean {
  try { checkMember(); } catch { return false; }
  // Every one is tried and then looked at again, so one that won't go never saves the rest.
  return problems.map((problem) => {
    const key = incidentKey(problem);
    try { window.localStorage.removeItem(key); return window.localStorage.getItem(key) === null; } catch { return false; }
  }).every(Boolean);
}
