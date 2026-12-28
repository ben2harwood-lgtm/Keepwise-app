"use client";
import { nullable, readRecord, validDay } from "../../contracts/primitives";
import { checkMember } from "../../lib/household/browser-privacy";
import { trustedToday } from "../../lib/household/server-day";
import { INCIDENT_KEYS, incidentKey, PROBLEMS, type Problem } from "./key";
import { addDays, addMonths } from "./logic/days";

/**
 * The only file in this feature that stores anything. One record for each kind of problem, on this device, for the
 * signed-in adult, written only after they press the button to keep it. Nothing here sends anything, and nothing else
 * reads a record.
 */
const FINISHED_DAYS = 30;
const UNCHANGED_MONTHS = 12;
/** How far ahead a kept date may be before the clock that wrote it must have been wrong. */
const CLOCK_DAYS = 60;
/** Room for a plan for each person one problem happened to. */
const MAX_CHARS = 16_000;

/** Checks a stored record against the path that made it. Null refuses it. */
export type Slot<R> = {
  problem: Problem; parse: (value: unknown) => R | null;
  /** The record without the answers this path never keeps on the device. */
  keepable?: (record: R) => R;
};
type Dates = { changedOn: string; finishedOn: string | null };
/** `by` is the latest day a record can stay, set when its own dates are too far ahead to be right. */
type Kept<R> = Dates & { version: 1; record: R; by?: string };
/** `raw` is what this page last saw. A write is refused if another tab has changed or deleted the record since. */
export type Opened<R> =
  | { state: "none" | "unavailable" }
  | { state: "unreadable"; raw: string }
  | { state: "kept"; record: R; raw: string; endsOn: string; finished: boolean };
export type Written = { state: "kept"; raw: string; endsOn: string } | { state: "conflict" | "failed" };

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
 * One tab at a time. Without this, two tabs could both check what is kept and then both write, or one could bring back
 * what the other has just deleted. After a change the turn is held a moment longer, because the other tabs see it slightly late.
 * Nothing is ever changed out of turn: if another tab is stuck, `busy` runs instead. A browser without locks never keeps a
 * record at all (`keepRecord`), so there is nothing two of its tabs could disagree about.
 */
export function exclusive(run: () => void, busy: () => void): void {
  if (!locking()) { telling(run); return; }
  let started = false;
  const waited = new AbortController();
  const timer = setTimeout(() => waited.abort(), WAIT_MS);
  navigator.locks.request("keepwise:incidents", { signal: waited.signal }, async () => {
    started = true;
    clearTimeout(timer);
    const before = stored();
    telling(run);
    if (stored() !== before) await new Promise((done) => setTimeout(done, HOLD_MS));
  }).catch((error: unknown) => { clearTimeout(timer); if (started) throw error; busy(); });
}

function parse<R>(raw: string, check: Slot<R>["parse"]): Kept<R> | null {
  if (raw.length > MAX_CHARS) return null;
  try {
    const { by: _, ...all } = JSON.parse(raw) as Record<string, unknown>;
    const kept = readRecord<Omit<Kept<unknown>, "by">>(all, {
      version: (value) => value === 1, changedOn: validDay, finishedOn: nullable(validDay), record: () => true,
    });
    const record = kept && check(kept.record);
    return record ? { ...kept, record } : null;
  } catch { return null; }
}

function endsOn({ changedOn, finishedOn }: Dates): string {
  const unchanged = addMonths(changedOn, UNCHANGED_MONTHS);
  const finished = finishedOn && addDays(finishedOn, FINISHED_DAYS);
  return finished && finished < unchanged ? finished : unchanged;
}

/** Only the dates, so a record its own page could no longer open still goes on time. */
function readDates(raw: string): { all: object; dates: Dates; by: string | null } | null {
  try {
    const all: unknown = JSON.parse(raw);
    if (typeof all !== "object" || all === null) return null;
    const { changedOn, finishedOn, by } = all as Record<string, unknown>;
    return validDay(changedOn) && nullable(validDay)(finishedOn) ? { all, dates: { changedOn, finishedOn } as Dates, by: validDay(by) ? by as string : null } : null;
  } catch { return null; }
}

/** Written by a clock that was far ahead of today's. One of the two is wrong, and nothing here can say which. */
const farAhead = (dates: Dates, today: string) => [dates.changedOn, dates.finishedOn].some((day) => day !== null && day > addDays(today, CLOCK_DAYS));

/** The day a record goes. */
function goesOn(raw: string, today: string): string {
  const read = readDates(raw)!;
  return read.by && farAhead(read.dates, today) ? read.by : endsOn(read.dates);
}

/** Deletes records past their time. Runs whenever a signed-in part of the site opens, whoever is signed in. */
export function sweepRecords(today = trustedToday()): void {
  let changed = false;
  const storage = window.localStorage;
  try {
    for (const key of INCIDENT_KEYS) {
      const raw = storage.getItem(key);
      if (raw === null) continue;
      const read = readDates(raw);
      if (!read) {
        // Nothing can open this, and nothing says how old it is. What it held goes now. A blank record stays for 30 days, so
        // the adult is still told that something was lost.
        try { storage.setItem(key, JSON.stringify({ version: 1, changedOn: today, finishedOn: today, record: null })); }
        catch { storage.removeItem(key); }
        changed = true;
        continue;
      }
      if (farAhead(read.dates, today)) {
        // Its own dates are never rewritten, because it may be today's clock that is wrong. A latest day is set beside them
        // once, and counts only while they are still too far ahead to be right.
        if (read.by === null) storage.setItem(key, JSON.stringify({ ...read.all, by: read.dates.finishedOn ? addDays(today, FINISHED_DAYS) : addMonths(today, UNCHANGED_MONTHS) }));
        else if (read.by <= today) { storage.removeItem(key); changed = true; }
      } else if (endsOn(read.dates) <= today) { storage.removeItem(key); changed = true; }
    }
  } finally { if (changed) window.dispatchEvent(new Event(SWEPT)); }
}

/** What was kept is gone, and only the notice that something was lost is left. */
const blank = (raw: string) => { try { return (JSON.parse(raw) as { record: unknown }).record === null; } catch { return false; } };

/** Which problems have something kept, for the signed-in adult. A notice that something was lost isn't a kept record. */
export function keptProblems(): Problem[] {
  try {
    checkMember();
    sweepRecords();
    return PROBLEMS.filter((problem) => {
      const raw = window.localStorage.getItem(incidentKey(problem));
      return raw !== null && !blank(raw);
    });
  } catch { return []; }
}

export function openRecord<R>(slot: Slot<R>, today: string): Opened<R> {
  try {
    checkMember();
    sweepRecords(today);
    return peekRecord(slot, today);
  } catch { return { state: "unavailable" }; }
}

/** Reads a record and changes nothing. One past its time counts as gone. */
export function peekRecord<R>({ problem, parse: check }: Slot<R>, today: string): Opened<R> {
  try {
    checkMember();
    const raw = window.localStorage.getItem(incidentKey(problem));
    if (raw === null) return { state: "none" };
    const kept = parse(raw, check);
    if (!kept) return { state: "unreadable", raw };
    if (goesOn(raw, today) <= today) return { state: "none" };
    return { state: "kept", record: kept.record, raw, endsOn: goesOn(raw, today), finished: kept.finishedOn !== null };
  } catch { return { state: "unavailable" }; }
}

/**
 * Keeps the record, or leaves what is stored alone. Opening or re-reading a record never restarts its 12 months.
 * `finished` is null while the page can't tell, because it is asking again for answers that are never kept. A change made
 * then opens a finished record again.
 */
export function keepRecord<R>({ problem, parse: check, keepable }: Slot<R>, full: R, seen: string | null, finished: boolean | null, today: string): Written {
  try {
    checkMember();
    if (!locking()) return { state: "failed" };
    const record = keepable ? keepable(full) : full;
    const storage = window.localStorage;
    const key = incidentKey(problem);
    if (storage.getItem(key) !== seen) return { state: "conflict" };
    const before = seen === null ? null : parse(seen, check);
    // Its time ran out while this page was open. An old page never gives it another year. The adult can keep it again.
    if (before && seen && goesOn(seen, today) <= today) { sweepRecords(today); return { state: "conflict" }; }
    if (before && seen && JSON.stringify(before.record) === JSON.stringify(record)
      && (finished === null || finished === (before.finishedOn !== null))) {
      return { state: "kept", raw: seen, endsOn: goesOn(seen, today) };
    }
    const kept: Kept<R> = { version: 1, changedOn: today, finishedOn: finished ? before?.finishedOn ?? today : null, record };
    const raw = JSON.stringify(kept);
    if (!parse(raw, check)) return { state: "failed" };
    storage.setItem(key, raw);
    return storage.getItem(key) === raw ? { state: "kept", raw, endsOn: endsOn(kept) } : { state: "failed" };
  } catch { return { state: "failed" }; }
}

/** For Household's clear everything: it waits its turn, so another tab can't be part way through a change. Fails if it never comes. */
export const inIncidentTurn = <T>(work: () => T) => new Promise<T>((done, fail) => exclusive(() => {
  try { done(work()); } catch (error) { fail(error); }
}, () => fail(new Error("Another tab is using the kept records"))));

/** What is stored for a problem now, to compare before deleting it. */
export function readRaw(problem: Problem): string | null {
  try { checkMember(); return window.localStorage.getItem(incidentKey(problem)); } catch { return null; }
}

/** Deletes the one record this page showed the adult, and nothing that has replaced it since. */
export function deleteSeen(problem: Problem, seen: string | null): "deleted" | "changed" | "failed" {
  try {
    checkMember();
    const now = window.localStorage.getItem(incidentKey(problem));
    if (now !== null && now !== seen) return "changed";
    return deleteRecords([problem]) ? "deleted" : "failed";
  } catch { return "failed"; }
}

/** True only once the record, or every record, is gone. */
export function deleteRecords(problems: readonly Problem[] = PROBLEMS): boolean {
  try {
    checkMember();
    // Every one is tried and then looked at again, so one that won't go never saves the rest.
    return problems.map((problem) => {
      const key = incidentKey(problem);
      try { window.localStorage.removeItem(key); return window.localStorage.getItem(key) === null; } catch { return false; }
    }).every(Boolean);
  } catch { return false; }
}
