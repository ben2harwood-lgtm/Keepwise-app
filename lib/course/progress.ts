/**
 * Course progress (Team 8, Tier 2: browser storage). Records only which sessions are finished and the day each
 * was finished, and the place reached in one unfinished session: its id, the route and the step number. No card
 * numbers, names, answers or scores. Kept in localStorage, only after the family chooses to keep track by marking a
 * session finished. Pure helpers: no network and no clock other than a passed-in day.
 */

import { COURSE_SESSIONS } from "./sessions";

export const COURSE_PROGRESS_KEY = "keepwise:course:v1";

export interface CourseProgress {
  version: 1 | 2;
  /** Session id to the day it was finished (YYYY-MM-DD). */
  done: Record<string, string>;
  /** Added on first return practice, without changing the key or the original completion day. */
  cases?: Record<string, number>;
  /** Where the family stopped in an unfinished session, so the player can offer to carry on (rehearsal 2, item 10). */
  place?: CoursePlace;
}

/** Only the session, the route and the step number. Never an answer. */
export interface CoursePlace {
  session: string;
  route: string;
  step: number;
}

export const EMPTY_COURSE_PROGRESS: CourseProgress = { version: 1, done: {} };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const IDS = new Set(COURSE_SESSIONS.map((s) => s.id));

/** Reads what is saved. Unknown sessions, bad days and anything unreadable are dropped. */
export function parseCourseProgress(raw: string | null): CourseProgress {
  if (!raw) return EMPTY_COURSE_PROGRESS;
  try {
    const saved = JSON.parse(raw) as { version?: unknown; done?: unknown; cases?: unknown };
    if ((saved?.version !== 1 && saved?.version !== 2) || !saved.done || typeof saved.done !== "object" || Array.isArray(saved.done)) {
      return EMPTY_COURSE_PROGRESS;
    }
    const done: Record<string, string> = {};
    for (const [id, day] of Object.entries(saved.done as Record<string, unknown>)) {
      if (IDS.has(id) && typeof day === "string" && DAY.test(day)) done[id] = day;
    }
    // Older saves held the last practice card number. It is dropped on read and never written again (C12).
    const place = parsePlace((saved as { place?: unknown }).place);
    return place && !done[place.session] ? { version: 1, done, place } : { version: 1, done };
  } catch {
    return EMPTY_COURSE_PROGRESS;
  }
}

function parsePlace(value: unknown): CoursePlace | undefined {
  if (!value || typeof value !== "object") return undefined;
  const { session, route, step } = value as Record<string, unknown>;
  if (typeof session !== "string" || !IDS.has(session) || typeof route !== "string" || !/^[a-z-]{1,40}$/.test(route)) return undefined;
  if (typeof step !== "number" || !Number.isInteger(step) || step < 1 || step > 200) return undefined;
  return { session, route, step };
}

/** Marks a session finished on `day`. Keeps the first day if it was already finished. A place kept in it is dropped. */
export function markSessionDone(progress: CourseProgress, id: string, day: string): CourseProgress {
  if (!IDS.has(id) || !DAY.test(day)) return progress;
  const place = progress.place?.session === id ? undefined : progress.place;
  if (progress.done[id]) return place === progress.place ? progress : withPlace(progress, place);
  return withPlace({ ...progress, done: { ...progress.done, [id]: day } }, place);
}

/** The progress with this place, or with none. Only one place is kept, for the session played last. */
export function withPlace(progress: CourseProgress, place: CoursePlace | undefined): CourseProgress {
  const { place: _old, ...rest } = progress;
  const next = place && parsePlace(place);
  return next && !progress.done[next.session] ? { ...rest, place: next } : rest;
}

export function isCourseComplete(progress: CourseProgress): boolean {
  return COURSE_SESSIONS.every((s) => Boolean(progress.done[s.id]));
}

/** The day the last session was finished, for the certificate. */
export function completionDay(progress: CourseProgress): string | null {
  if (!isCourseComplete(progress)) return null;
  return Object.values(progress.done).sort().at(-1) ?? null;
}

/** Today in the browser's own time zone, as YYYY-MM-DD. */
export function localDay(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "7 December 2026" from "2026-12-07". */
export function dayLabel(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${d} ${months[m - 1]} ${y}`;
}

/* ---------- Browser storage (the only place this module touches localStorage) ---------- */

/** A missing key is null. A refused read is undefined and must never start a fresh save. */
function readStoredProgress(): CourseProgress | null | undefined {
  try {
    const raw = window.localStorage.getItem(COURSE_PROGRESS_KEY);
    return raw === null ? null : parseCourseProgress(raw);
  } catch {
    return undefined;
  }
}

export function readCourseProgress(): CourseProgress | null {
  return readStoredProgress() ?? null;
}

/** Returns the original completion day only after the browser confirms the save. */
export function saveSessionDone(id: string, day: string): string | null {
  const current = readStoredProgress();
  if (current === undefined) return null;
  const next = markSessionDone(current ?? EMPTY_COURSE_PROGRESS, id, day);
  const savedDay = next.done[id];
  return savedDay && writeCourseProgress(next) ? savedDay : null;
}

/** True when this browser lets the page read course progress (Astra roll-40 Q03: never say "nothing saved" when we couldn't check). */
export function courseProgressReadable(): boolean {
  try {
    window.localStorage.getItem("keepwise:course:v1");
    return true;
  } catch {
    return false;
  }
}

/** Returns false if the browser refused, so the page never says "saved" when it wasn't. */
export function writeCourseProgress(progress: CourseProgress): boolean {
  try {
    const value = JSON.stringify(progress);
    window.localStorage.setItem("keepwise:course:v1", value);
    return window.localStorage.getItem("keepwise:course:v1") === value;
  } catch {
    return false;
  }
}

/**
 * Keeps the step reached in an unfinished session, only for a family that already keeps track in this browser.
 * Returns true when the place is now saved. Step 0, a finished session or null clears it.
 */
export function keepCoursePlace(session: string, place: Omit<CoursePlace, "session"> | null): boolean {
  const current = readCourseProgress();
  // Keeping track starts when the family marks a session finished, so nothing is written before that.
  if (!current || !Object.keys(current.done).length) return false;
  // Replaying a finished session keeps no place and leaves another session's place alone.
  if (current.done[session]) return false;
  const next = withPlace(current, place && place.step > 0 ? { session, ...place } : undefined);
  if (!place && current.place?.session !== session) return false;
  if (JSON.stringify(next) === JSON.stringify(current)) return Boolean(next.place);
  return writeCourseProgress(next) && Boolean(next.place);
}

/** The place kept for this session, if any. */
export function coursePlace(session: string): CoursePlace | undefined {
  const place = readCourseProgress()?.place;
  return place?.session === session ? place : undefined;
}

/** Store app A6: the app keeps the number of the session to resume for its own home. Forget that at once too. */
function forgetInApp() {
  try {
    const rules = (window as Window & {
      Capacitor?: { Plugins?: { StoreRules?: { forgetCourse?: () => Promise<void> } } };
    }).Capacitor?.Plugins?.StoreRules;
    void rules?.forgetCourse?.()?.catch(() => {});
  } catch {
    /* Not in the app. */
  }
}

export function forgetCourseProgress(): boolean {
  forgetInApp();
  try {
    if (window.localStorage.getItem("keepwise:course:v1") === null) return true;
    window.localStorage.removeItem("keepwise:course:v1");
    return window.localStorage.getItem("keepwise:course:v1") === null;
  } catch {
    return false;
  }
}
