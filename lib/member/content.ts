/** Server loader. Raw prepared files, including inactive content, never enter a client import graph. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { steps } from "../first-phone/facts";
import { isLaunchPath } from "../launch";
import type { Conversation, Course, Guide, MemberSchema, PreparedCourse, Tool } from "./types";

function load<T>(name: string): T {
  return JSON.parse(readFileSync(path.join(process.cwd(), "lib/member/data", name), "utf8")) as T;
}
export const PREPARED_ON = "2026-11-12";
/** Our own guides open as pages, so they become links. */
const ownGuide = /^content\/(platforms|playbooks)\/([a-z\d-]+)\.mdx$/;
/** Keeps the sources a parent can open. The rest are names of the drafts we wrote from, and those stay on the server. */
export function publicCourse(course: PreparedCourse): Course {
  return { ...course, sources: course.sources.flatMap(({ title, file, url }) => {
    if (url) return [{ title, url }];
    const match = ownGuide.exec(file ?? "");
    const href = match && `/library/${match[1]}/${match[2]}`;
    return href && isLaunchPath(href) ? [{ title, url: href }] : [];
  }) };
}
/** This is the only course lookup, including direct route lookups. Fail closed on any visibility marker. */
export function getCourses(): Course[] {
  const catalogue = process.env.NODE_ENV === "production" ? "courses.generated.json" : "courses.json";
  return load<PreparedCourse[]>(catalogue).filter((course) => course.visibility === undefined).map(publicCourse);
}
export function getCourse(id: string) { return getCourses().find((course) => course.id === id); }
export function getTools(): Tool[] { return load<Tool[]>("tools.json"); }
/** The prepared source is the name of one of our drafts, so it stays here. */
export function getConversations(): Conversation[] {
  return load<(Conversation & { source: string })[]>("conversations.json").map(({ source: _draft, ...item }) => item);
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
  return load<Guide[]>("app-guides.json").map((guide) => ({ ...guide, source: NEW_SOURCES[guide.id] ?? guide.source }));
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

/** The two obsolete source routes are replaced by the integrated plan and pack routes. */
export function existingToolRoutes(tool: Tool): string[] {
  if (tool.id === "family-agreement") return ["/library/first-phone/pack"];
  return [...(tool.existingRoutes ?? [])];
}
