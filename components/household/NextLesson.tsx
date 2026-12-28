"use client";
/**
 * Your next lesson: one suggestion, at the top of Learn (/library/courses), with every course below it. It moved off
 * Today, where Ben's approved picture has no lesson card (placement plan: "Top of Learn"). Shown only with approval
 * group "w3-lesson". A lesson for a child's age comes first while the academy is served; otherwise (the launch case)
 * a parent course, finishing a started one first, at the right lesson. Nothing here is stored.
 */
import React, { useMemo } from "react";
import NextLink from "next/link";
import { sliceReaders } from "../../features/_shell/generated-state";
import { nextLesson, type LessonReason } from "../../lib/academy/next-lesson";
import { courseFallback, type CourseTitles } from "../../lib/academy/course-fallback";
import { ACADEMY_SLICE, EMPTY_ACADEMY, readAcademyProgress, type AcademyProgress } from "../../lib/academy/progress";
import type { TrackSummary } from "../../lib/academy/tracks";
import { approved } from "../../lib/household/copy";
import { allActions, buildPlan } from "../../lib/household/plan";
import type { HouseholdMap, PersonId } from "../../lib/household/state";
import { useMember } from "../../lib/member/browser";
import type { MemberSchema } from "../../lib/member/types";
import { servedPath } from "../../lib/release";
import { useSharingHere } from "../../lib/sync/viewer";
import { householdDisplay, useLocalDay } from "./display";
import styles from "./learn.module.css";

/**
 * One sentence per reason (approval group "w3-lesson"; four of them in "lesson-words", which w3-lesson needs). Astra B04
 * J04-16 to J04-19 (26 Dec): each claims no more than the match does.
 */
export const LESSON_REASONS: Record<LessonReason, string> = {
  programme: "This course relates to a programme in your household plan.",
  device: "This course relates to a device, app or AI tool on your map.",
  started: "This is the first unfinished lesson in a course you’ve started here.",
  band: "It fits an age band on your household map.",
  adults: "This lesson is for adults managing the family plan.",
};

/** `titles` and `lessons`: the parent courses' titles and the open academy lessons', passed by the signed-in courses page (lib/academy/course-titles.ts). */
export function NextLesson({ baseSchema, titles = {}, lessons = [] }: { baseSchema: MemberSchema; titles?: CourseTitles; lessons?: readonly TrackSummary[] }) {
  if (!approved("w3-lesson") || !approved("lesson-words")) return null;
  return <SavedNextLesson baseSchema={baseSchema} titles={titles} lessons={lessons} />;
}

function SavedNextLesson({ baseSchema, titles, lessons }: { baseSchema: MemberSchema; titles: CourseTitles; lessons: readonly TrackSummary[] }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const member = useMember(schema);
  const here = useSharingHere(true);
  const display = householdDisplay(member, here);
  const today = useLocalDay();
  if (display.view !== "map" || member.state.version !== 2) return null;
  const saved = member.state.slices[ACADEMY_SLICE];
  const academy = (saved === undefined ? null : readAcademyProgress(saved)) ?? EMPTY_ACADEMY;
  return <NextLessonCard map={display.map} viewer={display.viewer} today={today} academy={academy} done={member.state.lessons ?? {}} titles={titles} lessons={lessons} />;
}

export function NextLessonCard({ map, viewer = null, today, academy, done, titles = {}, lessons = [] }: {
  map: HouseholdMap; viewer?: PersonId | null; today: string; academy: AcademyProgress; done: Readonly<Record<string, string>>;
  titles?: CourseTitles; lessons?: readonly TrackSummary[];
}) {
  if (!approved("w3-lesson") || !approved("lesson-words")) return null;
  const { actions } = buildPlan(map, today, allActions(map, viewer));
  const served = (href: string) => !!servedPath(href);
  const academyLesson = nextLesson(map, actions, academy, lessons, served);
  // The academy is closed (not on the launch list): the next lesson of a parent course instead.
  const course = academyLesson ? null : courseFallback(map, done, served, actions, titles);
  const lesson = academyLesson ? {
    title: academyLesson.activity.title, from: `${academyLesson.track.name} · about ${academyLesson.activity.minutes} min`,
    reason: academyLesson.reason, href: academyLesson.href,
  } : course?.lesson ? { title: course.lesson, from: course.course.title, reason: course.reason, href: course.href } : null;
  if (!lesson) return null;
  return <section className={`kw-glass ${styles.lesson} ${styles.top}`} aria-labelledby="lesson-heading">
    <p className={styles.eyebrow}>Suggested next lesson</p>
    <h2 id="lesson-heading">{lesson.title}</h2>
    <p className={styles.muted}>{lesson.from}</p>
    <p>{LESSON_REASONS[lesson.reason]}</p>
    {/* No prefetch: the address is chosen from the household's choices, so nothing is fetched until the adult opens it (J05-29). */}
    <NextLink className={styles.more} href={lesson.href} prefetch={false}>Open the lesson<span aria-hidden="true"> →</span></NextLink>
  </section>;
}
