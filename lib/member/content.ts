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
import { correctCourse } from "./course-fixes";
import { publicCourse } from "./sources";
import type { Conversation, Course, Guide, MemberSchema, PreparedCourse, Tool } from "./types";

export const PREPARED_ON = "2026-11-12";
/** This is the only course lookup, including direct route lookups. Fail closed on any visibility marker. */
export function getCourses(): Course[] {
  return (courses as PreparedCourse[]).filter((course) => course.visibility === undefined).map(correctCourse).map(publicCourse);
}
export function getCourse(id: string) { return getCourses().find((course) => course.id === id); }
export function getTools(): Tool[] { return [...(tools as Tool[])]; }
/** The prepared source is the name of one of our drafts, so it stays here. */
export function getConversations(): Conversation[] {
  return (conversations as (Conversation & { source: string })[]).map(({ source: _draft, ...item }) => item);
}
/**
 * The prepared file stays exactly as delivered. These sources changed after it: Amazon's help pages can't be opened to
 * check them, so Prime Video names the page without a link; Ubisoft's old page is about consoles, not its own accounts.
 */
const NEW_SOURCES: Record<string, Guide["source"]> = {
  "amazon-kids": { title: "Amazon UK Parent Dashboard", url: "https://www.aboutamazon.co.uk/news/devices/set-parental-controls-using-amazon-parent-dashboard", consulted: "2026-12-26" },
  "prime-video": { title: "Amazon UK Prime Video parental controls", consulted: "2026-11-12" },
  "ubisoft-connect": { title: "Ubisoft parental controls", url: "https://www.ubisoft.com/en-us/company/social-impact/family-gaming/ubisoft-s-young-player-account", consulted: "2026-12-26" },
};
export function getAddedGuides(): Guide[] {
  return (appGuides as Guide[]).map((guide) => ({ ...guide, source: NEW_SOURCES[guide.id] ?? guide.source }));
}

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

/**
 * The member schema with no member text in it, for client components that non-members can render (the sharing page
 * renders for everyone so any browser can stop sharing). parseMember and validField read only the field keys,
 * choice ids, type and number limits, so labels are blanked. The lesson keys (course id and lesson number), tool ids
 * and practice ids stay: parseMember rejects saved progress that names one it does not know. They are route slugs,
 * not lesson text.
 */
export function getMemberValidationSchema(): MemberSchema {
  const schema = getMemberSchema();
  return {
    ...schema,
    tools: schema.tools.map((tool) => ({
      id: tool.id,
      fields: tool.fields.map((field) => ({
        ...field, label: "", ...(field.choices ? { choices: field.choices.map(([id]) => [id, ""]) } : {}),
      })),
    })),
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
