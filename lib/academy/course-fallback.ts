/**
 * The suggested next lesson while the academy is closed: a parent course from the library (/library/courses, on the
 * launch list). The academy is switched by the launch list (lib/launch.ts LAUNCH_PATHS via servedPath): it isn't on
 * it, so in every release build servedPath("/library/academy/...") is undefined and nextLesson finds nothing.
 *
 * Client-safe: the course catalogue itself (lib/member/data/courses.json) is server-only, so the titles this needs are
 * copied here and a test keeps them in step. Worked out from the map's fixed choices and the lessons this browser has
 * marked done (`${course}:${index}`); nothing new is stored.
 */
import { CONSOLES, PHONES, type AppKey } from "../household/catalogue";
import type { HouseholdMap } from "../household/state";
import type { LessonReason } from "./next-lesson";

export interface CourseRef { id: string; title: string; lessons: readonly string[] }

/** Parent courses the fallback can suggest, with their lesson titles (checked against courses.json in tests). */
export const FALLBACK_COURSES = {
  "their-first-phone": { title: "Their First Phone", lessons: ["Make the first-week plan", "Try the set-up together", "Make a handover pack"] },
  "their-first-tablet": { title: "Their First Tablet", lessons: ["Choose what the tablet is for", "Set up the device before the apps", "Make handover a shared activity"] },
  "understanding-gaming": { title: "Understanding Gaming", lessons: ["See what the game involves", "Put purchases in pounds", "Plan the end of a session"] },
  "group-chats-and-messaging": { title: "Group Chats and Messaging", lessons: ["Decide which chats matter", "Make leaving an ordinary option", "Agree what stays in the group"] },
  "social-media-and-online-pressure": { title: "Social Media and Online Pressure", lessons: ["Find the reason behind the request", "Look at audience and prompts", "Set a date to talk again"] },
  "ai-explained-for-parents": { title: "AI Explained for Parents", lessons: ["See what the tool is doing", "Choose a low-stakes use", "Talk about what stays private"] },
  "scams-deepfakes-and-persuasive-content": { title: "Scams, Deepfakes and Persuasive Content", lessons: ["Notice the pressure to act", "Find a separate route to the source", "Make forwarding a decision"] },
  "conversations-without-the-lecture": { title: "Conversations Without the Lecture", lessons: ["Start when things are going well", "Try two ways of responding", "Make an adult promise you can keep"] },
} as const satisfies Record<string, Omit<CourseRef, "id">>;
type CourseId = keyof typeof FALLBACK_COURSES;

const GAMES: readonly AppKey[] = ["roblox", "minecraft", "fortnite", "steam"];
const CHATS: readonly AppKey[] = ["whatsapp", "snapchat"];
const SOCIAL: readonly AppKey[] = ["instagram", "tiktok", "snapchat"];

export interface CoursePick { course: CourseRef; lesson: string; index: number; href: string; reason: LessonReason }

/** The parent course that fits the map best, at its first lesson not yet marked done. Null when nothing fits. */
export function courseFallback(map: HouseholdMap, done: Readonly<Record<string, string>>,
  served: (href: string) => boolean = () => true): CoursePick | null {
  const children = map.people.filter((p) => p.role === "child");
  const kidHas = (test: (p: (typeof children)[number]) => boolean) => children.some(test);
  const order: [CourseId, boolean, LessonReason][] = [
    ["their-first-phone", kidHas((p) => p.devices.some((d) => PHONES.includes(d))), "device"],
    ["their-first-tablet", kidHas((p) => p.devices.includes("ipad") || p.devices.includes("android-tablet")), "device"],
    ["understanding-gaming", kidHas((p) => p.devices.some((d) => CONSOLES.includes(d)) || p.apps.some((a) => GAMES.includes(a))), "device"],
    ["group-chats-and-messaging", kidHas((p) => p.apps.some((a) => CHATS.includes(a))), "device"],
    ["social-media-and-online-pressure", kidHas((p) => p.apps.some((a) => SOCIAL.includes(a))), "device"],
    ["ai-explained-for-parents", map.people.some((p) => p.ai.length > 0), "device"],
    ["conversations-without-the-lecture", children.length > 0, "adults"],
    ["scams-deepfakes-and-persuasive-content", true, "adults"],
  ];
  for (const [id, fits, reason] of order) {
    if (!fits) continue;
    const href = `/library/courses/${id}`;
    if (!served(href)) continue;
    const course = { id, ...FALLBACK_COURSES[id] };
    const index = course.lessons.findIndex((_, i) => !done[`${id}:${i}`]);
    if (index < 0) continue;
    return { course, lesson: course.lessons[index], index, href, reason };
  }
  return null;
}
