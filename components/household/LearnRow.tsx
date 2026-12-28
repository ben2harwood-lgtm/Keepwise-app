"use client";
/**
 * Wave 3 on the Today dashboard: what's due this week (item 6, w3-due). It shows only when something is due in the
 * next seven days; the family check-in has its own card at the bottom of Today (and is the This week step on its day),
 * so it is never listed here as well. The suggested next lesson (w3-lesson) sits at the top of Learn instead
 * (components/household/NextLesson.tsx): Ben's approved picture has no lesson card on Today. Worked out from the
 * saved plan each time; nothing new is stored. The calendar button makes a file in the browser and sends nothing.
 */
import React from "react";
import NextLink from "next/link";
import { CalendarReminderButton } from "../../features/calendar-reminders/ui/button";
import type { AcademyProgress } from "../../lib/academy/progress";
import { approved } from "../../lib/household/copy";
import { DUE_SHOWN, dueThisWeek, type DueItem } from "../../lib/household/due";
import type { Plan } from "../../lib/household/plan";
import type { HouseholdMap } from "../../lib/household/state";

const longDay = (day: string) => new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
/**
 * What the calendar file shows and who may see it, before and after the download (Astra B01 J01-12, J01-13; group
 * calendar-words, which w3-due needs). The file holds the event's name and date only (features/calendar-reminders/logic.ts).
 */
export const CALENDAR_WORDS = {
  note: "The event title is ‘Household recheck’ or ‘Household review’. The calendar file also contains the date and technical calendar details.",
  done: "Calendar file prepared. Your downloads may sync to other devices. Check who can see your calendar before opening or importing the file to add the date.",
  failed: (date: string) => `We couldn’t make the calendar file. You can add ${longDay(date)} to your calendar yourself.`,
} as const;
import styles from "./learn.module.css";

const home = "/library/household";
const shortDay = (day: string) => new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function when(item: Pick<DueItem, "kind" | "day">) {
  if (item.kind === "now") return "Due now";
  return (item.kind === "returns" ? "Back on your list " : "Recheck due ") + shortDay(item.day);
}

export function LearnRow({ map, plan, today }: {
  map: HouseholdMap; plan: Plan; today: string;
  /** No longer read here: the next lesson moved to the top of Learn (NextLesson). */
  academy?: AcademyProgress; lessons?: Readonly<Record<string, string>>;
}) {
  const items = approved("w3-due") ? dueThisWeek(map, plan, today).items : [];
  const shown = items.slice(0, DUE_SHOWN);
  if (!shown.length) return null;
  return <div className={styles.row}>
    {shown.length > 0 && <section className={`kw-glass ${styles.due}`} aria-labelledby="due-heading">
      <header>
        <p className={styles.eyebrow}>Coming up</p>
        <h2 id="due-heading">What’s due this week</h2>
      </header>
      <p className={styles.muted}>Rechecks and set-aside steps that come back in the next seven days, from the dates in your plan.</p>
      <ul className={styles.list}>
        {shown.map(item => <li key={item.key}>
          <span><b>{item.title}</b><small data-kind={item.kind}>{when(item)}</small></span>
          {item.day > today && <CalendarReminderButton date={item.day} kind="recheck" context={item.title} className={`button button-secondary ${styles.calendar}`}
            words={approved("calendar-words") ? CALENDAR_WORDS : undefined} />}
        </li>)}
      </ul>
      {items.length > shown.length && <NextLink className={styles.more} href={home + "#this-week"}>{items.length - shown.length} more in your household plan</NextLink>}
      <p className={styles.note}>{approved("calendar-words") ? CALENDAR_WORDS.note : "A calendar file says only “Household recheck” or “Household review”."}</p>
    </section>}

  </div>;
}
