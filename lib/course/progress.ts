/**
 * Course progress (Team 8, Tier 2: browser storage). Records only which sessions are finished and the day each
 * was finished, plus the last optional practice card number. No names, answers or scores. Kept in localStorage,
 * only after the family chooses to keep track. Pure helpers: no network and no clock other than a passed-in day.
 */

import { COURSE_SESSIONS } from "./sessions";

export const COURSE_PROGRESS_KEY = "keepwise:course:v1";

export interface CourseProgress {
  version: 1 | 2;
  /** Session id to the day it was finished (YYYY-MM-DD). */
  done: Record<string, string>;
  /** Added on first return practice, without changing the key or the original completion day. */
  cases?: Record<string, number>;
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
    if (saved.version === 2 && saved.cases && typeof saved.cases === "object" && !Array.isArray(saved.cases)) {
      const cases: Record<string, number> = {};
      for (const { id, number } of COURSE_SESSIONS) {
        if (number < 2 || number > 9 || !done[id]) continue;
        const value = (saved.cases as Record<string, unknown>)[id];
        if (value === 1 || value === 2 || value === 3) cases[id] = value;
      }
      if (Object.keys(cases).length) return { version: 2, done, cases };
    }
    return { version: 1, done };
  } catch {
    return EMPTY_COURSE_PROGRESS;
  }
}

/** Marks a session finished on `day`. Keeps the first day if it was already finished. */
export function markSessionDone(progress: CourseProgress, id: string, day: string): CourseProgress {
  if (!IDS.has(id) || !DAY.test(day) || progress.done[id]) return progress;
  return { ...progress, done: { ...progress.done, [id]: day } };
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

export function readCourseProgress(): CourseProgress | null {
  try {
    const raw = window.localStorage.getItem("keepwise:course:v1");
    return raw === null ? null : parseCourseProgress(raw);
  } catch {
    return null;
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
