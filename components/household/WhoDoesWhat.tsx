"use client";
import NextLink from "next/link";
import React from "react";
import { actionName, type Plan } from "../../lib/household/plan";
import { logEntries, owners, type HouseholdMap, type LogEntry, type Person } from "../../lib/household/state";
import { formatDay } from "./parts";
import { useViewer } from "./viewer";
import styles from "./household.module.css";

const notDone = (status: string) => status !== "done";

/** Who does what: each adult's share of the plan. Only shown when there is more than one adult to share it. */
export function WhoDoesWhat({ map, plan }: { map: HouseholdMap; plan: Plan }) {
  const { label } = useViewer(map);
  const team = owners(map);
  if (team.length < 2) return null;
  const open = plan.actions.filter((a) => notDone(a.status));
  const undecided = open.filter((a) => !a.owner || !team.some((p) => p.id === a.owner));
  return <section className={styles.glass} aria-labelledby="who-does-what">
    <h2 id="who-does-what" className={styles.h2}>Who does what</h2>
    <p className={styles.muted}>Agree who takes each action, then pick their name on it. Everyone can still see the whole plan.</p>
    <p className={styles.small}><NextLink href="/library/household/sharing">Share the plan with another adult</NextLink></p>
    <ul className={styles.list}>
      {team.map((person) => {
        const mine = open.filter((a) => a.owner === person.id);
        return <li key={person.id}>
          <span><strong>{label(person)}</strong>{mine.length > 0 && <>: {mine.map((a) => a.title).join("; ")}</>}</span>
          <span className={styles.muted}>{mine.length === 0 ? "Nothing yet" : `${mine.length} ${mine.length === 1 ? "action" : "actions"}`}</span>
        </li>;
      })}
      <li><span><strong>Not decided yet</strong></span><span className={styles.muted}>{undecided.length} {undecided.length === 1 ? "action" : "actions"}</span></li>
    </ul>
  </section>;
}

/**
 * The household record: what the adult marked done and decided, newest first. It is what was marked here,
 * never something KeepWise observed or checked, and it says so.
 */
export function HouseholdRecord({ map, plan }: { map: HouseholdMap; plan: Plan }) {
  const { label, viewer } = useViewer(map);
  const titles = new Map(plan.actions.map((a) => [a.key, a.title]));
  const rows: { day: string; text: string }[] = [
    ...logEntries(map).flatMap((entry) => {
      const title = actionName(map, entry.key, titles, viewer);
      const text = title && words(map, entry, title, label);
      return text ? [{ day: entry.day, text }] : [];
    }),
    ...map.checkIns.map((day) => ({ day, text: "Finished a family check-in" })),
  ];
  // Newest first; entries on the same day keep the order they happened in, latest first.
  const ordered = rows.map((row, i) => ({ ...row, i })).sort((a, b) => b.day.localeCompare(a.day) || b.i - a.i);
  return <section aria-labelledby="household-record">
    <h2 id="household-record" className={styles.h2}>Your household record</h2>
    <p className={styles.muted}>What you’ve marked done and decided here, newest first. It records what you marked, not anything KeepWise has checked on your devices.</p>
    {ordered.length === 0 ? <p>Nothing marked yet. When you mark an action done or agree who’s doing it, it shows here.</p>
      : <details className={styles.glass}>
        <summary><strong>Recent entries</strong> ({ordered.length})</summary>
        <ul className={styles.list}>{ordered.map((row) => <li key={`${row.i}`}>
          <span>{row.text}</span><span className={styles.muted}>{formatDay(row.day)}</span>
        </li>)}</ul>
      </details>}
  </section>;
}

function words(map: HouseholdMap, entry: LogEntry, title: string, label: (p: Person) => string): string | null {
  if (entry.what === "done") return `Marked done: ${title}`;
  if (entry.what === "later") return `Set aside for now: ${title}`;
  if (entry.what === "free") return `Back to not decided: ${title}`;
  const person = map.people.find((p) => p.id === entry.person);
  if (!person) return null;
  return `${label(person)} took on: ${title}`;
}
