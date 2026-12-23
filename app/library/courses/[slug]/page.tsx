import React from "react";
import { notFound } from "next/navigation";
import { requireLibraryAccess } from "../../../../lib/guard";
import { courseToolHref, getCourse, getMemberSchema } from "../../../../lib/member/content";
import { MemberFrame } from "../../../../lib/member/ui";
import { MemberCourse } from "../../../../components/MemberCourse";
export const metadata = { title: "Course" };
export default async function CoursePage(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  await requireLibraryAccess();
  const course = getCourse(params.slug);
  if (!course) notFound();
  return <MemberFrame title={course.title}><MemberCourse course={course} schema={getMemberSchema()} toolHref={courseToolHref(course)} /></MemberFrame>;
}
