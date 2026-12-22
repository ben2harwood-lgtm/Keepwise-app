import React from "react";
import Link from "next/link";
import { requireLibraryAccess } from "../../../lib/guard";
import { getCourses, getMemberSchema } from "../../../lib/member/content";
import { MemberFrame } from "../../../lib/member/ui";
import { NextLesson } from "../../../components/household/NextLesson";
import { approved } from "../../../lib/household/copy";
import { servedPath } from "../../../lib/release";
import { PROGRAMMES_LINK } from "../../../lib/member/menu";
export const metadata = { title: "Courses" };
export default async function CoursesPage() {
  await requireLibraryAccess();
  const courses = getCourses();
  // Your next lesson sits at the top of Learn (w3-lesson). Step-by-step programmes left the side menu: with the menu
  // group open, one link under the courses instead. Both closed: the page is exactly as before.
  const programmes = approved("menu") && servedPath(PROGRAMMES_LINK.href);
  return <MemberFrame title="Courses"><NextLesson baseSchema={getMemberSchema()} />
    <p>Choose a course and work through three short lessons. Each has a practical output and a linked tool. Prepared 12 November 2026.</p>
    <div className="card-grid">{courses.map((course) => <article className="card" key={course.id}>
      <h2><a href={`/library/courses/${course.id}`}>{course.title}</a></h2><p>{course.summary}</p>
    </article>)}</div>
    {programmes && <p><Link prefetch={false} href={programmes}>{PROGRAMMES_LINK.label}</Link></p>}</MemberFrame>;
}
