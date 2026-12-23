/** Server loader. Raw prepared files, including inactive content, never enter a client import graph. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { steps } from "../first-phone/facts";
import type { Conversation, Course, Guide, MemberSchema, Tool } from "./types";

function load<T>(name: string): T {
  return JSON.parse(readFileSync(path.join(process.cwd(), "lib/member/data", name), "utf8")) as T;
}
export const PREPARED_ON = "2026-11-12";
/** This is the only course lookup, including direct route lookups. Fail closed on any visibility marker. */
export function getCourses(): Course[] {
  const catalogue = process.env.NODE_ENV === "production" ? "courses.generated.json" : "courses.json";
  return load<Course[]>(catalogue).filter((course) => course.visibility === undefined);
}
export function getCourse(id: string) { return getCourses().find((course) => course.id === id); }
export function getTools(): Tool[] { return load<Tool[]>("tools.json"); }
export function getConversations(): Conversation[] { return load<Conversation[]>("conversations.json"); }
export function getAddedGuides(): Guide[] { return load<Guide[]>("app-guides.json"); }

export function getMemberSchema(): MemberSchema {
  return {
    lessonKeys: getCourses().flatMap((course) => course.lessons.map((_, i) => `${course.id}:${i}`)),
    tools: getTools().filter((tool) => tool.fields).map((tool) => ({ id: tool.id, fields: tool.fields! })),
    practice: getConversations().map((item) => ({ id: item.id, branches: item.choices.map((_, i) => String(i)) })),
    phoneStepKeys: [...new Set([
      ...Object.values(steps).flatMap((list) => list.map((step) => `today:${step.id}`)),
      ...["come-to-me", "show-world", "new-app", "private-chat", "money-rule", "night-rule"].map((id) => `agreement:${id}`),
      ...["good-first", "annoying", "surprises", "one-adjustment", "repeat-promise"].map((id) => `checkin:${id}`),
    ])],
  };
}

/** The two obsolete source routes are replaced by the integrated plan and pack routes. */
export function existingToolRoutes(tool: Tool): string[] {
  if (tool.id === "family-agreement") return ["/library/first-phone/pack"];
  return [...(tool.existingRoutes ?? [])];
}

/** Where a tool lives: its own page, or for the three that only hold links, the page they lead to. */
export function toolHref(id: string): string {
  const tool = getTools().find((item) => item.id === id);
  return tool && !tool.fields ? existingToolRoutes(tool).at(-1)! : `/library/tools/${id}`;
}

/**
 * Courses whose catalogue tool is the Family Agreement Maker, which now opens the first-phone pack, but whose subject is
 * not the first phone (flow review, 23 Dec). Conversations practises conversations; the others have no tool of their
 * own here, so their course page leaves the link out. Every other course keeps its catalogue tool.
 */
const COURSE_TOOL: Record<string, string | null> = {
  "privacy-photos-and-digital-footprints": null,
  "ai-explained-for-parents": null,
  "ai-companions": null,
  "conversations-without-the-lecture": "/library/practice",
};
/** Where a course's "Open the linked tool" goes, or null for none. */
export function courseToolHref(course: Course): string | null {
  return course.id in COURSE_TOOL ? COURSE_TOOL[course.id] : toolHref(course.toolId);
}
