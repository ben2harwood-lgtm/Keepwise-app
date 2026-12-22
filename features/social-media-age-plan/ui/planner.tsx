"use client";

import React, { useId, useMemo, useRef, useState } from "react";
import { formatDay } from "../../../lib/first-phone/assemble";
import { todayLocal } from "../../../lib/first-phone/progress";
import { useMember } from "../../../lib/member/browser";
import type { MemberSchema } from "../../../lib/member/types";
import { memberButton } from "../../../lib/member/ui";
import { sliceReaders } from "../../_shell/generated-state";
import { downloadPlanCalendar, planCalendar } from "../calendar";
import { AGES, AGE_LABELS, buildPlan, sourceOrder, type PlanStep } from "../plan";
import { EXPECTED_APPS, OTHER_APPS, expectedApps, otherApps, rules as currentRules, sources, type Rules } from "../rules";
import {
  MAX_CHILDREN, addChild, emptyPlan, readSlice, removeChild, setAge, toggleApp, toggleStep, type PlanState,
} from "../state";
import styles from "./plan.module.css";

const sliceId = "social-media-age-plan";
type Change = (updater: (current: PlanState) => PlanState) => void;

function Step({ step, today, doneOn, onToggle }: { step: PlanStep; today: string; doneOn?: string; onToggle: () => void }) {
  const late = !doneOn && step.day < today;
  return <li className={styles.step} data-done={doneOn ? "" : undefined}>
    <p className={styles.date}>
      {step.when === "by" ? "By " : ""}<time dateTime={step.day}>{formatDay(step.day)}</time>
      {late && step.when === "by" && <span className={styles.late}>Still worth doing</span>}
    </p>
    <h3>{step.title}</h3>
    {step.body.map((text) => <p key={text}>{text}</p>)}
    {step.say && <blockquote><p className={styles.sayLabel}>You could say</p><p>“{step.say}”</p></blockquote>}
    {step.links && <>
      <p className={styles.linksLabel}>How to get a copy from each app</p>
      <ul className={styles.links}>{step.links.map(({ app, name, href, note }) => <li key={app}>
        <a href={href} rel="noreferrer">{name}</a><span>{note}</span>
      </li>)}</ul>
    </>}
    {step.warning && <p className={styles.warning}>{step.warning} <a href="/emergency">Official help</a></p>}
    <label className={styles.done}>
      <input type="checkbox" checked={Boolean(doneOn)} onChange={onToggle} />
      <span>{doneOn ? `Marked complete by you on ${formatDay(doneOn)}` : "Mark as done"}<span className={styles.hidden}>: {step.title}</span></span>
    </label>
  </li>;
}

export function PlannerView({ state, ready, message, today, rules = currentRules, change }: {
  state: PlanState; ready: boolean; message: string; today: string; rules?: Rules; change: Change;
}) {
  const [picked, setPicked] = useState(0);
  const group = useId();
  const index = Math.min(picked, state.children.length - 1);
  const child = state.children[index];
  const plan = child.age && buildPlan(child.age, child.apps, today, rules);
  const toAdd = plan ? plan.steps.filter(({ id, day }) => day >= today && !child.done.some(({ step }) => step === id)) : [];
  const [clearing, setClearing] = useState(false);
  const choices = useRef<HTMLDivElement>(null);
  const clearButton = useRef<HTMLButtonElement>(null);
  function saveCalendar() {
    const file = planCalendar(toAdd, today, new Date(), () => crypto.randomUUID());
    if (file) downloadPlanCalendar(file);
  }

  return <div className={styles.planner}>
    <div ref={choices} tabIndex={-1} role="group" aria-label="Your choices" className={`kw-glass ${styles.choices} no-print`}>
      {(state.children.length > 1 || child.age) && <div role="group" aria-label="Which child" className={styles.children}>
        {state.children.map((_, i) => <button key={i} type="button" className="button button-secondary" style={memberButton}
          aria-pressed={i === index} onClick={() => { setPicked(i); setClearing(false); }}>Child {i + 1}</button>)}
        {state.children.length < MAX_CHILDREN && <button type="button" className="button button-secondary" style={memberButton} disabled={!ready}
          onClick={() => { change(addChild); setPicked(state.children.length); setClearing(false); }}>Add another child</button>}
      </div>}
      <fieldset disabled={!ready}>
        <legend>{rules.stage === "stopped" || today >= rules.starts ? "How old is your child?" : `How old will your child be on ${formatDay(rules.starts)}?`}</legend>
        <div className={styles.options}>{AGES.map((age) => <label key={age} className={styles.option}>
          <input type="radio" name={`${group}-age`} checked={child.age === age} onChange={() => change((s) => setAge(s, index, age))} />
          <span>{AGE_LABELS[age]}</span>
        </label>)}</div>
      </fieldset>
      <fieldset disabled={!ready}>
        <legend>Which of these do they use?</legend>
        <p className={styles.hint}>Tick any they have an account on. Leave them all blank if there are none.</p>
        <div className={styles.options}>{EXPECTED_APPS.map((app) => <label key={app} className={styles.option}>
          <input type="checkbox" checked={child.apps.includes(app)} onChange={() => change((s) => toggleApp(s, index, app))} />
          <span>{expectedApps[app].name}</span>
        </label>)}</div>
        <p className={styles.hint}>Anything else?</p>
        <div className={`${styles.options} ${styles.wide}`}>{OTHER_APPS.map((app) => <label key={app} className={styles.option}>
          <input type="checkbox" checked={child.apps.includes(app)} onChange={() => change((s) => toggleApp(s, index, app))} />
          <span>{otherApps[app].name}</span>
        </label>)}</div>
      </fieldset>
    </div>
    <p role="status" className="no-print">{message}</p>

    {ready && plan && <section aria-labelledby={`${group}-plan`} className={styles.plan}>
      <h2 id={`${group}-plan`}>{state.children.length > 1 ? `Child ${index + 1}: what to do, and when` : "What to do, and when"}</h2>
      {plan.notices.map(({ tone, title, text }) => <div key={title} className={styles.notice} data-tone={tone}>
        <p><strong>{title}</strong></p><p>{text}</p>
      </div>)}
      <p className={styles.summary}>{plan.summary}</p>
      {plan.covered.length > 0 && rules.stage !== "stopped" &&
        <p><strong>Expected to be covered:</strong> {plan.covered.join(", ")}.</p>}
      {plan.others.length > 0 && rules.stage !== "stopped" && <ul className={styles.others}>{plan.others.map(({ id, name, line }) =>
        <li key={id}><strong>{name}.</strong> {line}</li>)}</ul>}

      {plan.steps.length > 0 && <ol className={styles.steps}>{plan.steps.map((step) => <Step key={step.id} step={step} today={today}
        doneOn={child.done.find((mark) => mark.step === step.id)?.day}
        onToggle={() => change((s) => toggleStep(s, index, step.id, today))} />)}</ol>}

      <div className={`${styles.actions} no-print`}>
        {toAdd.length > 0 && <button type="button" className="button button-primary" style={memberButton}
          onClick={saveCalendar}>Add these dates to my calendar</button>}
        <button type="button" className="button button-secondary" style={memberButton} onClick={() => window.print()}>Print this plan</button>
        <button ref={clearButton} type="button" className="button button-secondary" style={memberButton} aria-expanded={clearing}
          onClick={() => setClearing(true)}>Clear this plan</button>
      </div>
      {clearing && <div role="group" aria-label="Clear this plan" className={`${styles.actions} ${styles.clear} no-print`}>
        <p>Clear this child’s age, apps and marks? You can’t undo this.</p>
        <button type="button" autoFocus className="button button-secondary" style={memberButton}
          onClick={() => { setClearing(false); clearButton.current?.focus(); }}>Keep it</button>
        <button type="button" className="button button-secondary" style={memberButton}
          onClick={() => { change((s) => removeChild(s, index)); setPicked(0); setClearing(false); choices.current?.focus(); }}>Yes, clear it</button>
      </div>}

      {plan.later.length > 0 && <><h2>Later on</h2>{plan.later.map((text) => <p key={text}>{text}</p>)}</>}
      {plan.unsettled.length > 0 && <><h2>What isn’t settled yet</h2>
        <ul>{plan.unsettled.map((text) => <li key={text}>{text}</li>)}</ul></>}
      <h2>Where this comes from</h2>
      <p>Last checked on <time dateTime={rules.checkedOn}>{formatDay(rules.checkedOn)}</time>.</p>
      <ul className={styles.sources}>{sourceOrder.map((id) => <li key={id}>
        <a href={sources[id].href} rel="noreferrer">{sources[id].label}</a><span>{sources[id].publisher}</span>
      </li>)}</ul>
    </section>}
  </div>;
}

export default function SocialMediaAgePlan({ baseSchema }: { baseSchema: MemberSchema }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready, message, update } = useMember(schema);
  const plan = state.version === 2 ? readSlice(state.slices[sliceId]) ?? emptyPlan() : emptyPlan();
  const change: Change = (updater) => {
    update((member) => member.version === 2 ? {
      ...member,
      slices: { ...member.slices, [sliceId]: updater(readSlice(member.slices[sliceId]) ?? emptyPlan()) },
    } : member);
  };
  return <PlannerView state={plan} ready={ready} message={message} today={todayLocal()} change={change} />;
}
