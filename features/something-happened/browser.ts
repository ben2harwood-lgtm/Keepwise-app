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
export type Slot<R> = { problem: Problem; parse: (value: unknown) => R | null };
type Dates = { changedOn: string; finishedOn: string | null };
type Kept<R> = Dates & { version: 1; record: R };
/** `raw` is what this page last saw. A write is refused if another tab has changed or deleted the record since. */
export type Opened<R> =
  | { state: "none" | "unavailable" | "unreadable" }
  | { state: "kept"; record: R; raw: string; endsOn: string };
export type Written = { state: "kept"; raw: string; endsOn: string } | { state: "conflict" | "failed" };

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

/** Deletes records past their time. Runs whenever a signed-in part of the site opens, whoever is signed in. */
export function sweepRecords(today = todayLocal()): void {
  for (const key of INCIDENT_KEYS) {
    const raw = window.localStorage.getItem(key);
    // Only the dates matter here, so a record its own page could no longer open still goes on time.
    const kept = raw === null ? null : parse(raw, (record) => ({ record }));
    if (!kept) continue;
    if (endsOn(kept) <= today) { window.localStorage.removeItem(key); continue; }
    // A clock that once ran far ahead must not put the deletion off. A small gap is left alone, because it may be
    // today's clock that is slow, and pulling the dates back would delete the record early.
    const ahead = addDays(today, CLOCK_DAYS);
    if (kept.changedOn > ahead || (kept.finishedOn && kept.finishedOn > ahead)) {
      const earlier = (day: string) => day > today ? today : day;
      window.localStorage.setItem(key, JSON.stringify({
        ...kept, record: kept.record.record, changedOn: earlier(kept.changedOn), finishedOn: kept.finishedOn && earlier(kept.finishedOn),
      }));
    }
  }
}

/** Which problems have something kept, for the signed-in adult. */
export function keptProblems(): Problem[] {
  try {
    checkMember();
    sweepRecords();
    return PROBLEMS.filter((problem) => window.localStorage.getItem(incidentKey(problem)) !== null);
  } catch { return []; }
}

export function openRecord<R>({ problem, parse: check }: Slot<R>, today: string): Opened<R> {
  try {
    checkMember();
    sweepRecords(today);
    const raw = window.localStorage.getItem(incidentKey(problem));
    if (raw === null) return { state: "none" };
    const kept = parse(raw, check);
    return kept ? { state: "kept", record: kept.record, raw, endsOn: endsOn(kept) } : { state: "unreadable" };
  } catch { return { state: "unavailable" }; }
}

/** Keeps the record, or leaves what is stored alone. Opening or re-reading a record never restarts its 12 months. */
export function keepRecord<R>({ problem, parse: check }: Slot<R>, record: R, seen: string | null, finished: boolean, today: string): Written {
  try {
    checkMember();
    const storage = window.localStorage;
    const key = incidentKey(problem);
    if (storage.getItem(key) !== seen) return { state: "conflict" };
    const before = seen === null ? null : parse(seen, check);
    if (before && seen && JSON.stringify(before.record) === JSON.stringify(record)) {
      return { state: "kept", raw: seen, endsOn: endsOn(before) };
    }
    const kept: Kept<R> = { version: 1, changedOn: today, finishedOn: finished ? before?.finishedOn ?? today : null, record };
    const raw = JSON.stringify(kept);
    if (!parse(raw, check)) return { state: "failed" };
    storage.setItem(key, raw);
    return storage.getItem(key) === raw ? { state: "kept", raw, endsOn: endsOn(kept) } : { state: "failed" };
  } catch { return { state: "failed" }; }
}

/** True only once the record, or every record, is gone. */
export function deleteRecords(problems: readonly Problem[] = PROBLEMS): boolean {
  try {
    checkMember();
    const keys = problems.map(incidentKey);
    for (const key of keys) window.localStorage.removeItem(key);
    return keys.every((key) => window.localStorage.getItem(key) === null);
  } catch { return false; }
}
