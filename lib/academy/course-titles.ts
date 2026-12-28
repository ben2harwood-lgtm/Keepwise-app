/**
 * Server only: the parent courses' titles and lesson titles, and the open academy lessons', for the suggested next lesson (lib/academy/course-fallback.ts).
 * The signed-in courses page passes them to the card, so they never sit in a client script anyone can download
 * (Astra B05 J05-10).
 */
import { getCourses } from "../member/content";
import { servedPath } from "../release";
import { COURSE_RULES, type CourseTitles } from "./course-fallback";
import { TRACKS, trackSummary, type TrackSummary } from "./tracks";

export function fallbackTitles(): CourseTitles {
  return Object.fromEntries(getCourses().filter((course) => course.id in COURSE_RULES)
    .map((course) => [course.id, { title: course.title, lessons: course.lessons.map((lesson) => lesson.title) }]));
}

/** The academy lessons that are open in this release, by title. Empty while the academy is closed. */
export function openLessonTitles(): TrackSummary[] {
  return TRACKS.map(trackSummary).map((track) => ({
    ...track, activities: track.activities.filter((activity) => servedPath(`/library/academy/${track.id}/${activity.id}`)),
  })).filter((track) => track.activities.length > 0);
}
