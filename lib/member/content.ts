/**
 * Server loader. Raw prepared files, including inactive content, never enter a client import graph.
 * The data is imported, not read from disk, because a Worker has no project files. Courses come only from
 * courses.generated.json (written by the content compile in build, dev and test), so the held courses in
 * courses.json never enter the server bundle.
 */
import { steps } from "../first-phone/facts";
import appGuides from "./data/app-guides.json";
import conversations from "./data/conversations.json";
import courses from "./data/courses.generated.json";
import tools from "./data/tools.json";
import type { Conversation, Course, Guide, MemberSchema, Tool } from "./types";

export const PREPARED_ON = "2026-11-12";
/** This is the only course lookup, including direct route lookups. Fail closed on any visibility marker. */
export function getCourses(): Course[] {
  return (courses as Course[]).filter((course) => course.visibility === undefined);
}
export function getCourse(id: string) { return getCourses().find((course) => course.id === id); }
export function getTools(): Tool[] { return [...(tools as Tool[])]; }
export function getConversations(): Conversation[] { return [...(conversations as Conversation[])]; }
export function getAddedGuides(): Guide[] { return [...(appGuides as Guide[])]; }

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
