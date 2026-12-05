import React from "react";
import { apps, pairings, steps } from "../../../lib/first-phone/facts";
import { getCourses, getMemberSchema, getTools } from "../../../lib/member/content";
import { HouseholdWithSlices } from "./household-with-slices";

export default function HouseholdDataScreen() {
  const courses = getCourses().map(({ id, title, lessons }) => ({ id, title, lessons: lessons.map(({ title }) => ({ title })) }));
  const tools = getTools().map(({ id, title }) => ({ id, title }));
  return <HouseholdWithSlices schema={getMemberSchema()} facts={{ apps, pairings, steps }} courses={courses} tools={tools} />;
}
