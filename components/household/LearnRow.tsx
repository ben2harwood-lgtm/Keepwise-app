"use client";
/**
 * Wave 3 (w3-learn) on the Today dashboard: what's due this week (item 6) and the suggested next lesson (item 9).
 * Rendered only when the w3-learn copy is approved. Worked out from the saved plan and this browser's academy
 * progress each time; nothing new is stored. The calendar button makes a file in the browser and sends nothing.
 */
import React from "react";
import NextLink from "next/link";
import { CalendarReminderButton } from "../../features/calendar-reminders/ui/button";
import { nextLesson, type LessonReason } from "../../lib/academy/next-lesson";
import type { AcademyProgress } from "../../lib/academy/progress";
import { approved } from "../../lib/household/copy";
import { DUE_SHOWN, dueThisWeek, type DueItem } from "../../lib/household/due";
import type { Plan } from "../../lib/household/plan";
import type { HouseholdMap } from "../../lib/household/state";
import { servedPath } from "../../lib/release";
import styles from "./learn.module.css";

const home = "/library/household";
const shortDay = (day: string) => new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export const LESSON_REASONS: Record<LessonReason, string> = {
  programme: "It goes with a step still open in your household plan.",
  device: "It fits a device or app on your household map.",
  started: "It’s the next one in a track you’ve started.",
  band: "It fits an age band on your household map.",
  adults: "A short one for the adults who hold the plan.",
};

function when(item: Pick<DueItem, "kind" | "day">) {
  if (item.kind === "now") return "Due now";
  return (item.kind === "returns" ? "Back on your list " : "Recheck due ") + shortDay(item.day);
}

export function LearnRow({ map, plan, today, academy }: { map: HouseholdMap; plan: Plan; today: string; academy: AcademyProgress }) {
  if (!approved("w3-learn")) return null;
  const { items, checkIn } = dueThisWeek(map, plan, today);
  const shown = items.slice(0, DUE_SHOWN);
  const lesson = nextLesson(map, plan.actions, academy, (href) => !!servedPath(href));
  return <div className={styles.row}>
    <section className={`kw-glass ${styles.due}`} aria-labelledby="due-heading">
      <header>
        <p className={styles.eyebrow}>Coming up</p>
        <h2 id="due-heading">What’s due this week</h2>
      </header>
      <p className={styles.muted}>Rechecks and set-aside steps that come back in the next seven days, from the dates in your plan.</p>
      <ul className={styles.list}>
        {shown.map(item => <li key={item.key}>
          <span><b>{item.title}</b><small data-kind={item.kind}>{when(item)}</small></span>
          {item.day > today && <CalendarReminderButton date={item.day} kind="recheck" context={item.title} className={`button button-secondary ${styles.calendar}`} />}
        </li>)}
        <li>
          <span><b>Family check-in</b><small data-kind={checkIn.due ? "now" : "review"}>{checkIn.due ? "Due now" : shortDay(checkIn.day)}</small></span>
          {!checkIn.due && <CalendarReminderButton date={checkIn.day} kind="review" context="Family check-in" className={`button button-secondary ${styles.calendar}`} />}
        </li>
      </ul>
      {items.length === 0 && <p className={styles.muted}>No rechecks or set-aside steps come back in the next seven days.</p>}
      {items.length > shown.length && <NextLink className={styles.more} href={home + "#this-week"}>{items.length - shown.length} more in your household plan</NextLink>}
      <p className={styles.note}>A calendar file says only “Household recheck” or “Household review”.</p>
    </section>

    {lesson && <section className={`kw-glass ${styles.lesson}`} aria-labelledby="lesson-heading">
      <p className={styles.eyebrow}>Suggested next lesson</p>
      <h2 id="lesson-heading">{lesson.activity.title}</h2>
      <p className={styles.muted}>{lesson.track.name} · about {lesson.activity.minutes} min</p>
      <p>{LESSON_REASONS[lesson.reason]}</p>
      <NextLink className={styles.more} href={lesson.href}>Open the lesson<span aria-hidden="true"> →</span></NextLink>
    </section>}
  </div>;
}
