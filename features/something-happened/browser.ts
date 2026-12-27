"use client";
import { nullable, readRecord, validDay } from "../../contracts/primitives";
import { todayLocal } from "../../lib/first-phone/progress";
import { checkMember } from "../../lib/household/browser-privacy";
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
const MAX_CHARS = 4_000;

/** Checks a stored record against the path that made it. Null refuses it. */
export type Slot<R> = {
  problem: Problem; parse: (value: unknown) => R | null;
  /** The record without the answers this path never keeps on the device. */
  keepable?: (record: R) => R;
};
type Dates = { changedOn: string; finishedOn: string | null };
type Kept<R> = Dates & { version: 1; record: R };
/** `raw` is what this page last saw. A write is refused if another tab has changed or deleted the record since. */
export type Opened<R> =
  | { state: "none" | "unavailable" | "unreadable" }
  | { state: "kept"; record: R; raw: string; endsOn: string; finished: boolean };
export type Written = { state: "kept"; raw: string; endsOn: string } | { state: "conflict" | "failed" };

/** Sent within this page once a record has gone on time, because a browser only tells the other tabs. */
export const SWEPT = "keepwise:incident-swept";

const stored = () => { try { return JSON.stringify(INCIDENT_KEYS.map((key) => window.localStorage.getItem(key))); } catch { return ""; } };
const HOLD_MS = 50;
const WAIT_MS = 3_000;

/**
 * One tab at a time. Without this, two tabs could both check what is kept and then both write, or one could bring back
 * what the other has just deleted. After a change the turn is held a moment longer, because the other tabs see it slightly late.
 * A browser without locks, or a tab that is stuck, never stops an adult keeping or deleting a record.
 */
export function exclusive(run: () => void): void {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  if (!locks) { run(); return; }
  let started = false;
  const waited = new AbortController();
  const timer = setTimeout(() => waited.abort(), WAIT_MS);
  locks.request("keepwise:incidents", { signal: waited.signal }, async () => {
    started = true;
    clearTimeout(timer);
    const before = stored();
    run();
    if (stored() !== before) await new Promise((done) => setTimeout(done, HOLD_MS));
  }).catch((error: unknown) => { clearTimeout(timer); if (started) throw error; run(); });
}

function parse<R>(raw: string, check: Slot<R>["parse"]): Kept<R> | null {
  if (raw.length > MAX_CHARS) return null;
  try {
    const kept = readRecord<Kept<unknown>>(JSON.parse(raw), {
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
function readDates(raw: string): { all: object; dates: Dates } | null {
  try {
    const all: unknown = JSON.parse(raw);
    if (typeof all !== "object" || all === null) return null;
    const { changedOn, finishedOn } = all as Record<string, unknown>;
    return validDay(changedOn) && nullable(validDay)(finishedOn) ? { all, dates: { changedOn, finishedOn } as Dates } : null;
  } catch { return null; }
}

/** Deletes records past their time. Runs whenever a signed-in part of the site opens, whoever is signed in. */
export function sweepRecords(today = todayLocal()): void {
  let removed = false;
  for (const key of INCIDENT_KEYS) {
    const raw = window.localStorage.getItem(key);
    if (raw === null) continue;
    const read = readDates(raw);
    if (!read) {
      // Nothing can open this, and nothing says how old it is. What it held goes now. A blank record stays for 30 days, so
      // the adult is still told that something was lost.
      try { window.localStorage.setItem(key, JSON.stringify({ version: 1, changedOn: today, finishedOn: today, record: null })); }
      catch { window.localStorage.removeItem(key); }
      continue;
    }
    const kept = read.dates;
    if (endsOn(kept) <= today) { window.localStorage.removeItem(key); removed = true; continue; }
    // A clock that once ran far ahead must not put the deletion off. A small gap is left alone, because it may be
    // today's clock that is slow, and pulling the dates back would delete the record early.
    const ahead = addDays(today, CLOCK_DAYS);
    if (kept.changedOn > ahead || (kept.finishedOn && kept.finishedOn > ahead)) {
      const earlier = (day: string) => day > today ? today : day;
      window.localStorage.setItem(key, JSON.stringify({
        ...read.all, changedOn: earlier(kept.changedOn), finishedOn: kept.finishedOn && earlier(kept.finishedOn),
      }));
    }
  }
  if (removed) window.dispatchEvent(new Event(SWEPT));
}

/** Which problems have something kept, for the signed-in adult. */
export function keptProblems(): Problem[] {
  try {
    checkMember();
    sweepRecords();
    return PROBLEMS.filter((problem) => window.localStorage.getItem(incidentKey(problem)) !== null);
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
    if (!kept) return { state: "unreadable" };
    if (endsOn(kept) <= today) return { state: "none" };
    return { state: "kept", record: kept.record, raw, endsOn: endsOn(kept), finished: kept.finishedOn !== null };
  } catch { return { state: "unavailable" }; }
}

/**
 * Keeps the record, or leaves what is stored alone. Opening or re-reading a record never restarts its 12 months.
 * `finished` is null while the page can't tell, because it is asking again for answers that are never kept.
 */
export function keepRecord<R>({ problem, parse: check, keepable }: Slot<R>, full: R, seen: string | null, finished: boolean | null, today: string): Written {
  try {
    checkMember();
    const record = keepable ? keepable(full) : full;
    const storage = window.localStorage;
    const key = incidentKey(problem);
    if (storage.getItem(key) !== seen) return { state: "conflict" };
    const before = seen === null ? null : parse(seen, check);
    if (before && seen && JSON.stringify(before.record) === JSON.stringify(record)
      && (finished === null || finished === (before.finishedOn !== null))) {
      return { state: "kept", raw: seen, endsOn: endsOn(before) };
    }
    const kept: Kept<R> = { version: 1, changedOn: today, finishedOn: finished === null ? before?.finishedOn ?? null : finished ? before?.finishedOn ?? today : null, record };
    const raw = JSON.stringify(kept);
    if (!parse(raw, check)) return { state: "failed" };
    storage.setItem(key, raw);
    return storage.getItem(key) === raw ? { state: "kept", raw, endsOn: endsOn(kept) } : { state: "failed" };
  } catch { return { state: "failed" }; }
}

/** For Household's clear everything: it waits its turn, so another tab can't be part way through a change. */
export const inIncidentTurn = <T>(work: () => T) => new Promise<T>((done, fail) => exclusive(() => {
  try { done(work()); } catch (error) { fail(error); }
}));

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
