import React from "react";
import Link from "next/link";
import { requireLibraryAccess } from "../../../lib/guard";
import { getCourses, getMemberSchema } from "../../../lib/member/content";
import { MemberFrame } from "../../../lib/member/ui";
import { NextLesson } from "../../../components/household/NextLesson";
import { fallbackTitles, openLessonTitles } from "../../../lib/academy/course-titles";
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
  // The lesson card's titles come from here, for signed-in members only, and only while the card can show (J05-10).
  const card = approved("w3-lesson") && approved("lesson-words");
  // Not every course's tool is open in every build, so with lesson-words open the line says so (Astra B04 J04-19).
  return <MemberFrame title="Courses"><NextLesson baseSchema={getMemberSchema()} titles={card ? fallbackTitles() : undefined} lessons={card ? openLessonTitles() : undefined} />
    <p>{approved("lesson-words")
      ? "Each course has three practical lessons. Where a tool is available, you’ll find a link in the course."
      : "Choose a course and work through three short lessons. Each has a practical output and a linked tool."} Prepared 12 November 2026.</p>
    <div className="card-grid">{courses.map((course) => <article className="card" key={course.id}>
      <h2><a href={`/library/courses/${course.id}`}>{course.title}</a></h2><p>{course.summary}</p>
    </article>)}</div>
    {programmes && <p><Link prefetch={false} href={programmes}>{PROGRAMMES_LINK.label}</Link></p>}</MemberFrame>;
}
