"use client";
import NextLink from "next/link";
import React from "react";
import { actionName, type Plan } from "../../lib/household/plan";
import { MAX_LOG, logEntries, owners, type HouseholdMap, type LogEntry, type Person } from "../../lib/household/state";
import { formatDay } from "./parts";
import { usePageFlags, useViewer } from "./viewer";
import { Fold } from "./Fold";
import styles from "./household.module.css";

const notDone = (status: string) => status !== "done";

/** Who does what: each adult's share of the plan. Only shown when there is more than one adult to share it. */
export function WhoDoesWhat({ map, plan }: { map: HouseholdMap; plan: Plan }) {
  const { label } = useViewer(map);
  const { syncOn, shared } = usePageFlags();
  const team = owners(map);
  // Sharing is offered only where it is switched on; a one-adult map still gets the link, to add another adult.
  const share = syncOn && <p className={styles.small}><NextLink className={styles.tapLink} href="/library/household/sharing">
    {shared ? "Sharing: who can see the plan" : "Share the plan with another adult"}</NextLink></p>;
  // A sole adult still gets their summary (and takes actions on with the picker), so a lone parent isn't left out.
  if (team.length === 0) return share ? <section aria-label="Sharing the plan">{share}</section> : null;
  const open = plan.actions.filter((a) => notDone(a.status));
  const undecided = open.filter((a) => !a.owner || !team.some((p) => p.id === a.owner));
  return <section className={styles.glass} aria-labelledby="who-does-what">
    <h2 id="who-does-what" className={styles.h2}>Who does what</h2>
    <p className={styles.muted}>{team.length > 1 ? "Agree who takes each action, then choose them on it. Choosing someone doesn’t hide anything on the plan."
      : "Pick an action to take on, so it’s clear what’s yours and what’s still to decide."}</p>
    {share}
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
export function HouseholdRecord({ map, plan, folded = false }: { map: HouseholdMap; plan: Plan;
  /** On the household page the record is one closed section (22 Dec): the list then shows without its own fold. */
  folded?: boolean }) {
  const { label, viewer } = useViewer(map);
  const { shared, pausedHere, clearedHere } = usePageFlags();
  const titles = new Map(plan.actions.map((a) => [a.key, a.title]));
  const rows: { day: string; text: string }[] = [
    ...logEntries(map).flatMap((entry) => {
      const title = actionName(map, entry.key, titles, viewer);
      const text = title && words(map, entry, title, label);
      return text ? [{ day: entry.day, text }] : [];
    }),
    ...map.checkIns.map((day) => ({ day, text: "Finished a family check-in" })),
  ];
  // Newest first, by day only: the order within a day isn't known across decisions and check-ins, so it isn't
  // claimed (rows keep a stable order). The record shows at most 20 entries in all, the same cap as stored.
  const ordered = rows.map((row, i) => ({ ...row, i })).sort((a, b) => b.day.localeCompare(a.day) || a.i - b.i).slice(0, MAX_LOG);
  // A plan that was shared holds other adults' marks, also while sharing is off here.
  const about = <p className={styles.muted} style={folded ? { margin: 0 } : undefined}>{shared || pausedHere || clearedHere
      ? "What was marked done and decided on the shared plan, newest day first (the order within a day isn’t kept). It doesn’t say which adult marked it. It records what was marked, not anything KeepWise has checked on your devices."
      : "What was marked done and decided on this plan, newest day first (the order within a day isn’t kept). It records what was marked, not anything KeepWise has checked on your devices."}</p>;
  const none = <p>Nothing marked yet. Most actions you mark done, and who’s doing them, show here.</p>;
  const list = <ul className={styles.list}>{ordered.map((row) => <li key={`${row.i}`}>
    <span>{row.text}</span><span className={styles.muted}>{formatDay(row.day)}</span>
  </li>)}</ul>;
  if (folded) return <Fold id="household-record" title="Your household record" hint={<><strong>Recent entries</strong> ({ordered.length})</>}>
    {about}
    {ordered.length === 0 ? none : list}
  </Fold>;
  return <section aria-labelledby="household-record">
    <h2 id="household-record" className={styles.h2}>Your household record</h2>
    {about}
    {ordered.length === 0 ? none
      : <details className={styles.glass}>
        <summary><strong>Recent entries</strong> ({ordered.length})</summary>
        {list}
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
