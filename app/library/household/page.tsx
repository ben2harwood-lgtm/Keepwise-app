import React from "react";
import { requireLibraryAccess } from "../../../lib/guard";
import { apps, pairings, steps } from "../../../lib/first-phone/facts";
import { getCourses, getTools, getMemberSchema } from "../../../lib/member/content";
import { MemberFrame } from "../../../lib/member/ui";
import { HouseholdApp } from "../../../components/household/HouseholdApp";
import { HouseholdSync } from "../../../components/sync/HouseholdSync";
import { shouldServe } from "../../../lib/launch";
import { HouseholdWithSlices } from "../../../features/household-data/ui/household-with-slices";
export const metadata = { title: "Your household" };
export default async function HouseholdPage() {
  await requireLibraryAccess();
  const schema = getMemberSchema();
  const courses = getCourses().map(({ id, title, lessons }) => ({ id, title, lessons: lessons.map(({ title }) => ({ title })) }));
  const tools = getTools().map(({ id, title }) => ({ id, title }));
  return <MemberFrame title="Your household">
    <HouseholdSync baseSchema={schema} enabled={shouldServe("/api/sync", process.env.LAUNCH_ALL)} />
    <HouseholdApp baseSchema={schema} />
    <h2 style={{ marginTop: "var(--kw-space-8)" }}>Everything else saved in this browser</h2>
    <HouseholdWithSlices schema={schema} facts={{ apps, pairings, steps }} courses={courses} tools={tools} />
  </MemberFrame>;
}
