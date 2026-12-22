"use client";
import React from "react";
import { SCHOOL_AI, SCHOOL_DEVICE_HOME, SPEND_RULES, keys } from "../../lib/household/catalogue";
import { approved } from "../../lib/household/copy";
import type { Plan } from "../../lib/household/plan";
import { setChildRule, type ChildRules, type HouseholdMap, type Person } from "../../lib/household/state";
import { servedPath } from "../../lib/release";
import { ActionState, withdrawn } from "./ActionState";
import { useViewer } from "./viewer";
import styles from "./household.module.css";

type Save = (next: HouseholdMap) => unknown;
export const SCHOOL_GUIDE = "/guides/ai-and-schoolwork";
export const HOMEWORK_TOOL = "/library/tools/ai-homework-agreement";
export const SPENDING_TOOL = "/library/tools/gaming-spending";

/** One fixed-choice rule for one child. The empty option clears it, so nothing is stored until a choice is made. */
function RuleSelect<K extends keyof ChildRules>({ map, person, field, label, options, save }: {
  map: HouseholdMap; person: Person; field: K; label: string; options: Record<NonNullable<ChildRules[K]>, string>; save: Save;
}) {
  const value = person[field] as NonNullable<ChildRules[K]> | undefined;
  return <label className={styles.field}>{label}
    <select className={`${styles.select} ${styles.noPrint}`} value={value ?? ""}
      onChange={e => save(setChildRule(map, person.id, field, (e.target.value || null) as ChildRules[K] | null))}>
      <option value="">Not answered yet</option>
      {keys(options).map(id => <option key={id} value={id}>{options[id]}</option>)}
    </select>
    <span className={styles.printOnly}>{value ? options[value] : "Not answered yet"}</span>
  </label>;
}

/**
 * The School card: each child's school rules from the map, with the school steps already in the plan, the AI and
 * schoolwork guide and the AI homework agreement tool, in one place. Rules are what the family recorded, never
 * anything KeepWise checked with the school.
 */
export function SchoolCard({ map, plan, today, save }: { map: HouseholdMap; plan: Plan; today: string; save: Save }) {
  const { label } = useViewer(map);
  const children = map.people.filter(p => p.role === "child");
  if (!approved("w3-school") || !children.length) return null;
  const guide = servedPath(SCHOOL_GUIDE);
  const tool = servedPath(HOMEWORK_TOOL);
  return <section className={styles.glass} aria-labelledby="school">
    <h2 id="school" tabIndex={-1} className={styles.h2}>School</h2>
    <p className={styles.muted}>Note what each school has told you about AI and school devices. You choose from fixed answers, so no school name or detail is saved.</p>
    <ul className={styles.map}>{children.map(person => {
      const steps = plan.actions.filter(a => a.key === `school:${person.id}` || a.key === `schooldev:${person.id}`);
      const noDevice = person.schoolHome === "yes" && !person.devices.includes("school-device");
      return <li key={person.k ?? person.id} className={styles.person}>
        <h3 className={styles.h3}>{label(person)}</h3>
        <RuleSelect map={map} person={person} field="schoolAi" label="AI for homework" options={SCHOOL_AI} save={save} />
        <RuleSelect map={map} person={person} field="schoolHome" label="School device comes home" options={SCHOOL_DEVICE_HOME} save={save} />
        {noDevice && <p className={styles.line}>Add the school laptop or tablet to their devices on the map to get the school device step.</p>}
        {steps.length > 0 && <ul className={styles.list}>{steps.map(a => <li key={a.key}>
          <span>{a.link && !withdrawn(a) ? <a href={a.link.href}>{a.title}</a> : a.title}
            <ActionState map={map} action={a} today={today} /></span>
        </li>)}</ul>}
      </li>;
    })}</ul>
    {(guide || tool) && <div className={styles.row}>
      {guide && <a className={styles.tapLink} href={guide}>Read the AI and schoolwork guide</a>}
      {tool && <a className={styles.tapLink} href={tool}>Make an AI homework agreement</a>}
    </div>}
  </section>;
}

/** Each child's in-app spending rule, with the live spending planner. KeepWise doesn't see or stop purchases. */
export function SpendingRules({ map, save }: { map: HouseholdMap; save: Save }) {
  const { label } = useViewer(map);
  const children = map.people.filter(p => p.role === "child");
  if (!approved("w3-school") || !children.length) return null;
  const tool = servedPath(SPENDING_TOOL);
  return <section className={styles.glass} aria-labelledby="spending">
    <h2 id="spending" tabIndex={-1} className={styles.h2}>Spending rules</h2>
    <p className={styles.muted}>Agree one rule for spending in apps and games for each child. KeepWise doesn’t see or stop any purchase.</p>
    <div className={styles.fields}>{children.map(person =>
      <RuleSelect key={person.k ?? person.id} map={map} person={person} field="spend"
        label={`${label(person)} · in-app spending`} options={SPEND_RULES} save={save} />)}</div>
    {tool && <p><a className={styles.tapLink} href={tool}>Plan a spending limit and how to ask</a></p>}
  </section>;
}
