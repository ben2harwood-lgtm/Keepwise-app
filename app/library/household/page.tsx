import React from "react";
import { requireLibraryAccess } from "../../../lib/guard";
import { apps, pairings, steps } from "../../../lib/first-phone/facts";
import { getCourses, getTools, getMemberSchema } from "../../../lib/member/content";
import { MemberFrame } from "../../../lib/member/ui";
import { MemberHousehold } from "../../../components/MemberHousehold";
export const metadata = { title: "Your household" };
export default async function HouseholdPage() {
  await requireLibraryAccess();
  const courses = getCourses().map(({ id, title, lessons }) => ({ id, title, lessons: lessons.map(({ title }) => ({ title })) }));
  const tools = getTools().map(({ id, title }) => ({ id, title }));
  return <MemberFrame title="Your household"><MemberHousehold schema={getMemberSchema()} facts={{ apps, pairings, steps }} courses={courses} tools={tools} /></MemberFrame>;
}
