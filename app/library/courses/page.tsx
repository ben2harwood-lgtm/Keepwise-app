import React from "react";
import { requireLibraryAccess } from "../../../lib/guard";
import { getCourses } from "../../../lib/member/content";
import { MemberFrame } from "../../../lib/member/ui";
export const metadata = { title: "Courses" };
export default async function CoursesPage() {
  await requireLibraryAccess();
  const courses = getCourses();
  return <MemberFrame title="Courses"><p>Choose a course and work through three short lessons. Each has a practical output and a linked tool. Prepared 12 November 2026.</p>
    <div className="card-grid">{courses.map((course) => <article className="card" key={course.id}>
      <h2><a href={`/library/courses/${course.id}`}>{course.title}</a></h2><p>{course.summary}</p>
    </article>)}</div></MemberFrame>;
}
