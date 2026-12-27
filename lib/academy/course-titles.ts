/**
 * Server only: the parent courses' titles and lesson titles for the suggested next lesson (lib/academy/course-fallback.ts).
 * The signed-in courses page passes them to the card, so they never sit in a client script anyone can download
 * (Astra B05 J05-10).
 */
import { getCourses } from "../member/content";
import { COURSE_RULES, type CourseTitles } from "./course-fallback";

export function fallbackTitles(): CourseTitles {
  return Object.fromEntries(getCourses().filter((course) => course.id in COURSE_RULES)
    .map((course) => [course.id, { title: course.title, lessons: course.lessons.map((lesson) => lesson.title) }]));
}
