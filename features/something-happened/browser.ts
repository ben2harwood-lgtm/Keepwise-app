"use client";
import { nullable, readRecord, validDay } from "../../contracts/primitives";
import { todayLocal } from "../../lib/first-phone/progress";
import { checkMember } from "../../lib/household/browser-privacy";
import { INCIDENT_KEY } from "./key";
import { addDays, addMonths } from "./logic/days";
import { parseRecord, type PathRecord } from "./logic/record";

/**
 * The only file in this feature that stores anything. One record, on this device, for the signed-in adult, written
 * only after they press the button to keep it. Nothing here sends anything, and nothing else reads the record.
 */
const FINISHED_DAYS = 30;
const UNCHANGED_MONTHS = 12;
/** How far ahead a kept date may be before the clock that wrote it must have been wrong. */
const CLOCK_DAYS = 60;
const MAX_CHARS = 4_000;

type Kept = { version: 1; changedOn: string; finishedOn: string | null; record: PathRecord };
/** `raw` is what this page last saw. A write is refused if another tab has changed or deleted the record since. */
export type Opened =
  | { state: "none" | "unavailable" | "unreadable" }
  | { state: "kept"; record: PathRecord; raw: string; endsOn: string };
export type Written = { state: "kept"; raw: string; endsOn: string } | { state: "conflict" | "failed" };

function parse(raw: string): Kept | null {
  if (raw.length > MAX_CHARS) return null;
  try {
    const kept = readRecord<Kept>(JSON.parse(raw), {
      version: (value) => value === 1, changedOn: validDay, finishedOn: nullable(validDay), record: (value) => parseRecord(value) !== null,
    });
    const record = kept && parseRecord(kept.record);
    return record && { ...kept, record };
  } catch { return null; }
}

function endsOn({ changedOn, finishedOn }: Kept): string {
  const unchanged = addMonths(changedOn, UNCHANGED_MONTHS);
  const finished = finishedOn && addDays(finishedOn, FINISHED_DAYS);
  return finished && finished < unchanged ? finished : unchanged;
}

/** Deletes a record past its time. Runs whenever a signed-in part of the site opens, whoever is signed in. */
export function sweepRecord(today = todayLocal()): void {
  const raw = window.localStorage.getItem(INCIDENT_KEY);
  const kept = raw === null ? null : parse(raw);
  if (!kept) return;
  if (endsOn(kept) <= today) { window.localStorage.removeItem(INCIDENT_KEY); return; }
  // A clock that once ran far ahead must not put the deletion off. A small gap is left alone, because it may be
  // today's clock that is slow, and pulling the dates back would delete the record early.
  const ahead = addDays(today, CLOCK_DAYS);
  if (kept.changedOn > ahead || (kept.finishedOn && kept.finishedOn > ahead)) {
    const earlier = (day: string) => day > today ? today : day;
    window.localStorage.setItem(INCIDENT_KEY, JSON.stringify({
      ...kept, changedOn: earlier(kept.changedOn), finishedOn: kept.finishedOn && earlier(kept.finishedOn),
    }));
  }
}

export function openRecord(today: string): Opened {
  try {
    checkMember();
    sweepRecord(today);
    const raw = window.localStorage.getItem(INCIDENT_KEY);
    if (raw === null) return { state: "none" };
    const kept = parse(raw);
    return kept ? { state: "kept", record: kept.record, raw, endsOn: endsOn(kept) } : { state: "unreadable" };
  } catch { return { state: "unavailable" }; }
}

/** Keeps the record, or leaves what is stored alone. Opening or re-reading a record never restarts its 12 months. */
export function keepRecord(record: PathRecord, seen: string | null, finished: boolean, today: string): Written {
  try {
    checkMember();
    const storage = window.localStorage;
    if (storage.getItem(INCIDENT_KEY) !== seen) return { state: "conflict" };
    const before = seen === null ? null : parse(seen);
    if (before && seen && JSON.stringify(before.record) === JSON.stringify(record)) {
      return { state: "kept", raw: seen, endsOn: endsOn(before) };
    }
    const kept: Kept = { version: 1, changedOn: today, finishedOn: finished ? before?.finishedOn ?? today : null, record };
    const raw = JSON.stringify(kept);
    if (!parse(raw)) return { state: "failed" };
    storage.setItem(INCIDENT_KEY, raw);
    return storage.getItem(INCIDENT_KEY) === raw ? { state: "kept", raw, endsOn: endsOn(kept) } : { state: "failed" };
  } catch { return { state: "failed" }; }
}

/** True only once the record is gone. */
export function deleteRecord(): boolean {
  try {
    checkMember();
    window.localStorage.removeItem(INCIDENT_KEY);
    return window.localStorage.getItem(INCIDENT_KEY) === null;
  } catch { return false; }
}
