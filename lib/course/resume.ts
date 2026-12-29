/**
 * Where a family left off in the course (store app A6). Pure helpers over the saved progress: no storage, no network.
 * The app home shows "Continue where you left off" from resumeSession, and the offline worker keeps
 * offlineCoursePaths so the current and next sessions can be read without a connection.
 */

import type { CourseProgress } from "./progress";
import { COURSE_SESSIONS, type CourseSession } from "./sessions";

/**
 * The unfinished session with a saved place (the one played last), or else the first unfinished session with a page
 * (CLM-9611, roll-29-dec words batch). Null when nothing is saved or every session is finished.
 */
export function resumeSession(progress: CourseProgress | null): CourseSession | null {
  if (!progress) return null;
  const placed = progress.place && COURSE_SESSIONS.find((s) => s.id === progress.place!.session && s.href && !progress.done[s.id]);
  return placed || (COURSE_SESSIONS.find((s) => s.href && !progress.done[s.id]) ?? null);
}

/** The session to resume (or, with nothing saved, the session open at `path`) and the one after, with their paper versions. */
export function offlineCoursePaths(progress: CourseProgress | null, path = ""): string[] {
  const open = COURSE_SESSIONS.find((s) => s.href && (path === s.href || path === `${s.href}/paper`));
  const current = resumeSession(progress) ?? open;
  if (!current) return [];
  const next = COURSE_SESSIONS.find((s) => s.number === current.number + 1 && s.href);
  return [current, next].flatMap((s) => (s?.href ? [s.href, `${s.href}/paper`] : []));
}
