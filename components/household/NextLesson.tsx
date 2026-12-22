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
import { courseFallback } from "../../lib/academy/course-fallback";
import { ACADEMY_SLICE, EMPTY_ACADEMY, readAcademyProgress, type AcademyProgress } from "../../lib/academy/progress";
import { approved } from "../../lib/household/copy";
import { allActions, buildPlan } from "../../lib/household/plan";
import type { HouseholdMap, PersonId } from "../../lib/household/state";
import { useMember } from "../../lib/member/browser";
import type { MemberSchema } from "../../lib/member/types";
import { servedPath } from "../../lib/release";
import { useSharingHere } from "../../lib/sync/viewer";
import { householdDisplay, useLocalDay } from "./display";
import styles from "./learn.module.css";

/** One sentence per reason (approval group "w3-lesson"). */
export const LESSON_REASONS: Record<LessonReason, string> = {
  programme: "It goes with a step still open in your household plan.",
  device: "It fits a device or app on your household map.",
  started: "It’s the next one in a track you’ve started.",
  band: "It fits an age band on your household map.",
  adults: "A short one for the adults who hold the plan.",
};

export function NextLesson({ baseSchema }: { baseSchema: MemberSchema }) {
  if (!approved("w3-lesson")) return null;
  return <SavedNextLesson baseSchema={baseSchema} />;
}

function SavedNextLesson({ baseSchema }: { baseSchema: MemberSchema }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const member = useMember(schema);
  const here = useSharingHere(true);
  const display = householdDisplay(member, here);
  const today = useLocalDay();
  if (display.view !== "map" || member.state.version !== 2) return null;
  const saved = member.state.slices[ACADEMY_SLICE];
  const academy = (saved === undefined ? null : readAcademyProgress(saved)) ?? EMPTY_ACADEMY;
  return <NextLessonCard map={display.map} viewer={display.viewer} today={today} academy={academy} done={member.state.lessons ?? {}} />;
}

export function NextLessonCard({ map, viewer = null, today, academy, done }: {
  map: HouseholdMap; viewer?: PersonId | null; today: string; academy: AcademyProgress; done: Readonly<Record<string, string>>;
}) {
  if (!approved("w3-lesson")) return null;
  const { actions } = buildPlan(map, today, allActions(map, viewer));
  const served = (href: string) => !!servedPath(href);
  const academyLesson = nextLesson(map, actions, academy, served);
  // The academy is closed (not on the launch list): the next lesson of a parent course instead.
  const course = academyLesson ? null : courseFallback(map, done, served, actions);
  const lesson = academyLesson ? {
    title: academyLesson.activity.title, from: `${academyLesson.track.name} · about ${academyLesson.activity.minutes} min`,
    reason: academyLesson.reason, href: academyLesson.href,
  } : course ? { title: course.lesson, from: course.course.title, reason: course.reason, href: course.href } : null;
  if (!lesson) return null;
  return <section className={`kw-glass ${styles.lesson} ${styles.top}`} aria-labelledby="lesson-heading">
    <p className={styles.eyebrow}>Suggested next lesson</p>
    <h2 id="lesson-heading">{lesson.title}</h2>
    <p className={styles.muted}>{lesson.from}</p>
    <p>{LESSON_REASONS[lesson.reason]}</p>
    <NextLink className={styles.more} href={lesson.href}>Open the lesson<span aria-hidden="true"> →</span></NextLink>
  </section>;
}
