/**
 * The suggested next lesson while the academy is closed: a parent course from the library (/library/courses, on the
 * launch list). The academy is switched by the launch list (lib/launch.ts LAUNCH_PATHS via servedPath): it isn't on
 * it, so in every release build servedPath("/library/academy/...") is undefined and nextLesson finds nothing.
 *
 * All 15 shown parent courses (the held sixteenth stays out). A course already started is finished first, at its next
 * lesson; otherwise the course that best fits the map's fixed choices and open plan steps (rules from the old
 * next-course work, dashboard/old-tool-pages/next-lesson-not-used.patch). A course about something no child uses is
 * never offered, and a children's course never to a home without children. A course for an age band (COURSE_RULES
 * bands, the course's audience) is offered only for a child in that band, and the one that fits the youngest child wins
 * a tie: a home with children of 15-16 and 17-18 never gets the first-phone course.
 *
 * Client-safe: this module holds no course or lesson titles. The course catalogue (lib/member/data/courses.json) is
 * member content and server-only, so the signed-in courses page passes the titles in (lib/academy/course-titles.ts,
 * Astra B05 J05-10): they never sit in a script anyone can download. Worked out from the map's fixed choices, the plan's
 * open steps and the lessons this browser has marked done (`${course}:${index}`); nothing new is stored.
 */
import { AGE_BANDS, CONSOLES, PHONES, type AgeBand, type AppKey, type DeviceId } from "../household/catalogue";
import type { PlannedAction } from "../household/plan";
import type { HouseholdMap, Person } from "../household/state";
import type { ProgrammeId } from "../programmes/catalogue";
import type { LessonReason } from "./next-lesson";

export interface CourseRef { id: string; title: string; lessons: readonly string[] }
/** Course and lesson titles by course id, from the server (lib/academy/course-titles.ts). */
export type CourseTitles = Readonly<Record<string, { title: string; lessons: readonly string[] }>>;

/** Lessons per parent course the fallback can suggest (checked against courses.json in tests). */
const LESSONS_PER_COURSE = 3;

const TABLETS: readonly DeviceId[] = ["ipad", "android-tablet"];
const GAMES: readonly AppKey[] = ["roblox", "minecraft", "fortnite", "steam"];
const SOCIAL: readonly AppKey[] = ["instagram", "tiktok", "snapchat"];

interface CourseRule {
  /** "home" fits a home without children too. Otherwise the course needs a child on the map, in one of `bands` if given. */
  home?: true;
  bands?: readonly AgeBand[];
  devices?: readonly DeviceId[];
  apps?: readonly AppKey[];
  ai?: true;
  programmes?: readonly ProgrammeId[];
  /** Only suggested when a device, app, AI tool or open step on the map calls for it. */
  onlyIfUsed?: true;
}

type CourseId = "their-first-phone" | "their-first-tablet" | "starting-secondary-school" | "group-chats-and-messaging"
  | "understanding-gaming" | "social-media-and-online-pressure" | "ai-and-homework" | "screen-routines"
  | "conversations-without-the-lecture" | "more-independence-less-guesswork" | "scams-deepfakes-and-persuasive-content"
  | "privacy-photos-and-digital-footprints" | "ai-explained-for-parents" | "ai-companions" | "getting-more-from-technology";

/** Every parent course the fallback can suggest, most useful first: earlier wins a tie. */
export const COURSE_RULES: Readonly<Record<CourseId, CourseRule>> = {
  "their-first-phone": { bands: ["5-10", "11-12", "13-14"], devices: PHONES, onlyIfUsed: true },
  "their-first-tablet": { bands: ["5-10"], devices: TABLETS, onlyIfUsed: true },
  "starting-secondary-school": { bands: ["11-12"] },
  "group-chats-and-messaging": { apps: ["whatsapp", "snapchat"], onlyIfUsed: true },
  "understanding-gaming": { devices: CONSOLES, apps: GAMES, programmes: ["new-console"], onlyIfUsed: true },
  "social-media-and-online-pressure": { apps: SOCIAL, onlyIfUsed: true },
  "ai-and-homework": { bands: ["11-12", "13-14", "15-16", "17-18"], ai: true, onlyIfUsed: true },
  "screen-routines": {},
  "conversations-without-the-lecture": {},
  "more-independence-less-guesswork": { bands: ["15-16", "17-18"] },
  "scams-deepfakes-and-persuasive-content": { home: true, programmes: ["relative-online"] },
  "privacy-photos-and-digital-footprints": {},
  "ai-explained-for-parents": { ai: true, programmes: ["first-ai-app"] },
  "ai-companions": { bands: ["13-14", "15-16", "17-18"], ai: true, onlyIfUsed: true },
  "getting-more-from-technology": { home: true },
};

const STILL_TO_DO = new Set<PlannedAction["status"]>(["open", "recheck", "updated"]);

export interface CoursePick { course: CourseRef; lesson: string; index: number; href: string; reason: LessonReason }

/**
 * The parent course to suggest, at its first lesson not yet marked done; the link opens that lesson (#lesson-N, read by
 * components/MemberCourse.tsx). A course already started comes first. Null when nothing fits or every fitting course is done.
 */
export function courseFallback(map: HouseholdMap, done: Readonly<Record<string, string>>,
  served: (href: string) => boolean = () => true, actions: readonly PlannedAction[] = [], titles: CourseTitles = {}): CoursePick | null {
  const children = map.people.filter((p) => p.role === "child");
  // The youngest child's band: the courses written for that age come first among those that fit.
  const youngest = children.map((p) => p.ageBand).filter((band): band is AgeBand => !!band)
    .sort((a, b) => AGE_BANDS.indexOf(a) - AGE_BANDS.indexOf(b))[0];
  let best: { id: CourseId; index: number; reason: LessonReason; score: number } | null = null;
  (Object.keys(COURSE_RULES) as CourseId[]).forEach((id, order) => {
    const rule = COURSE_RULES[id];
    const lessons = Array.from({ length: titles[id]?.lessons.length ?? LESSONS_PER_COURSE }, (_, i) => i);
    const index = lessons.findIndex((i) => !done[`${id}:${i}`]);
    if (index < 0 || !served(`/library/courses/${id}`)) return;
    const people: readonly Person[] = rule.home ? map.people
      : rule.bands ? children.filter((p) => p.ageBand && rule.bands!.includes(p.ageBand)) : children;
    if (!people.length) return;
    const ids = new Set(people.map((p) => p.id));
    const byStep = actions.some((a) => STILL_TO_DO.has(a.status) && a.programme && rule.programmes?.includes(a.programme)
      && a.people.some((person) => ids.has(person)));
    // A damaged or older record may lack a list: treat it as empty rather than fail (Astra B05 J05-27).
    const byUse = people.some((p) => (p.devices ?? []).some((d) => rule.devices?.includes(d)) || (p.apps ?? []).some((a) => rule.apps?.includes(a))
      || (!!rule.ai && (p.ai ?? []).length > 0));
    const started = lessons.some((i) => !!done[`${id}:${i}`]);
    // A started course is still about something a child uses, or a step still open: a removed tablet or game ends it
    // (Astra B04 J04-15, B05 J05-28).
    if (rule.onlyIfUsed && !byUse && !byStep) return;
    const reason: LessonReason = started ? "started" : byStep ? "programme" : byUse ? "device" : rule.bands ? "band" : "adults";
    const score = (started ? 1000 : 0) + (byStep ? 60 : 0) + (byUse ? 50 : 0) + (rule.bands ? 5 : 0)
      + (youngest && rule.bands?.includes(youngest) ? 20 : 0) + (rule.home && children.length ? -30 : 0) - order;
    if (!best || score > best.score) best = { id, index, reason, score };
  });
  if (!best) return null;
  const { id, index, reason } = best as { id: CourseId; index: number; reason: LessonReason };
  const named = titles[id];
  const course = { id, title: named?.title ?? "", lessons: named?.lessons ?? [] };
  return { course, lesson: course.lessons[index] ?? "", index, href: `/library/courses/${id}#lesson-${index + 1}`, reason };
}
