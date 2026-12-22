"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { formatDay } from "../../../lib/first-phone/assemble";
import { todayLocal } from "../../../lib/first-phone/progress";
import { useMember } from "../../../lib/member/browser";
import type { MemberSchema } from "../../../lib/member/types";
import { memberButton } from "../../../lib/member/ui";
import { sliceReaders } from "../../_shell/generated-state";
import { downloadPlanCalendar, planCalendar } from "../calendar";
import { NOT_ON_MAP, PLAN_SLICE, bandLabels, currentPlan, newOnMap, savePlan, type MapNews } from "../from-map";
import { AGES, AGE_LABELS, buildPlan, sourceOrder, type PlanStep } from "../plan";
import { sameStepFor } from "../progress";
import { EXPECTED_APPS, OTHER_APPS, expectedApps, isExpected, otherApps, rules as currentRules, sources, type AppId, type Rules } from "../rules";
import {
  MAX_CHILDREN, addChild, addMapChild, answerApps, emptyPlan, isBlank, leaveOutChild, markStep, removeChild, setAge, toggleApp, toggleStep, type PlanState,
} from "../state";
import styles from "./plan.module.css";

type Change = (updater: (current: PlanState) => PlanState) => void;

const appName = (app: AppId) => isExpected(app) ? expectedApps[app].name : otherApps[app].name;
const listOf = (names: readonly string[]) => names.length < 2 ? names.join() : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
const childNames = (indexes: readonly number[]) => listOf(indexes.map((i) => `Child\u00a0${i + 1}`));
interface StepProps { step: PlanStep; today: string; doneOn?: string; index: number; others: number[]; onToggle: () => void; onMarkAll: () => void }

function StepDay({ step, today, doneOn }: Pick<StepProps, "step" | "today" | "doneOn">) {
  return <>
    {step.when === "by" ? "By " : step.when === "planned" ? "Planned for " : ""}<time dateTime={step.day}>{formatDay(step.day)}</time>
    {!doneOn && step.day < today && step.when === "by" && <span className={styles.late}>Still worth doing</span>}
  </>;
}

function StepBody({ step, doneOn, index, others, onToggle, onMarkAll }: StepProps) {
  return <>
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
      <span>{doneOn ? `Marked complete by you on ${formatDay(doneOn)}` : others.length ? `Mark as done for ${childNames([index])}` : "Mark as done"}<span className={styles.hidden}>: {step.title}</span></span>
    </label>
    {!doneOn && others.length > 0 && <label className={`${styles.done} no-print`}>
      <input type="checkbox" checked={false} onChange={onMarkAll} />
      <span>Mark as done for {childNames([index, ...others].sort((a, b) => a - b))}<span className={styles.hidden}>: {step.title}</span></span>
    </label>}
  </>;
}

/** Folded to its date and title. The browser opens every one for printing (see useOpenForPrint). */
function FoldedStep(props: StepProps) {
  return <li className={styles.step} data-done={props.doneOn ? "" : undefined}>
    <details>
      <summary><span className={styles.date}><StepDay {...props} /></span><h4>{props.step.title}</h4></summary>
      <StepBody {...props} />
    </details>
  </li>;
}

/** Apps and children the household map has gained since this plan was saved. */
function NewOnMap({ news, ready, count, change, onAnswer }: { news: MapNews; ready: boolean; count: number; change: Change; onAnswer: (added?: number) => void }) {
  const row = (key: string, text: string, about: string, add: Parameters<Change>[0], leave: Parameters<Change>[0], show?: number) => <li key={key}>
    <p>{text}</p>
    <div className={styles.actions}>{([["Add to the plan", add, show], ["Don’t add this", leave, undefined]] as const).map(([label, updater, added]) =>
      <button key={label} type="button" className="button button-secondary" style={memberButton} disabled={!ready}
        onClick={() => { change(updater); onAnswer(added); }}>{label}<span className={styles.hidden}>: {about}</span></button>)}</div>
  </li>;
  return <section aria-label="New on your household map" className={`${styles.notice} ${styles.news} no-print`}>
    <h2>New on your household map</h2>
    <ul>
      {news.apps.map(({ index, apps }) => {
        const about = `${childNames([index])}, ${listOf(apps.map(appName))}`;
        return row(`apps-${index}`, `${childNames([index])}: ${listOf(apps.map(appName))}.`, about,
          (s) => answerApps(s, index, apps, true), (s) => answerApps(s, index, apps, false), index);
      })}
      {news.children.map(({ child, band }) => row(child.from!, `Another child, ${band} now.`, `another child, ${band} now`,
        (s) => addMapChild(s, child), (s) => leaveOutChild(s, child.from!), count))}
    </ul>
  </section>;
}

/** A closed <details> prints as its heading alone, so open them all for the print and close them again after. */
function useOpenForPrint(area: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    let opened: HTMLDetailsElement[] = [];
    const before = () => {
      opened = [...area.current?.querySelectorAll<HTMLDetailsElement>("details:not([open])") ?? []];
      for (const item of opened) item.open = true;
    };
    const after = () => { for (const item of opened) item.open = false; opened = []; };
    window.addEventListener("beforeprint", before); window.addEventListener("afterprint", after);
    return () => { window.removeEventListener("beforeprint", before); window.removeEventListener("afterprint", after); };
  }, [area]);
}

export function PlannerView({ state, ready, message, today, rules = currentRules, bands = [], saved = true, news, change }: {
  state: PlanState; ready: boolean; message: string; today: string; rules?: Rules; change: Change;
  /** Each child's age band on the household map, where the plan came from it. */
  bands?: readonly (string | undefined)[];
  /** False while the choices are only a start from the household map, for the parent to check. */
  saved?: boolean;
  news?: MapNews;
}) {
  const [picked, setPicked] = useState(0);
  const [editing, setEditing] = useState(false);
  const [clearing, setClearing] = useState(false);
  const group = useId();
  const area = useRef<HTMLDivElement>(null);
  const choices = useRef<HTMLDivElement>(null);
  const clearButton = useRef<HTMLButtonElement>(null);
  // A marked step moves to another list, which would drop keyboard focus. Put it on a heading instead.
  const focusNext = useRef<string | null>(null);
  useEffect(() => {
    if (!focusNext.current) return;
    document.getElementById(focusNext.current)?.focus();
    focusNext.current = null;
  });
  useOpenForPrint(area);
  // The dashboard's link says which child its step is for.
  useEffect(() => {
    const follow = () => {
      const linked = /^#child-([1-9])$/.exec(window.location.hash);
      if (linked) { setPicked(Number(linked[1]) - 1); setEditing(false); setClearing(false); }
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);

  const index = Math.min(picked, state.children.length - 1);
  const child = state.children[index];
  const plan = child.age && buildPlan(child.age, child.apps, today, rules);
  const formOpen = editing || !child.age || !saved;
  const doneOn = (step: PlanStep) => child.done.find((mark) => mark.step === step.id)?.day;
  const open = plan ? plan.steps.filter((step) => !doneOn(step)) : [];
  const [next, ...comingUp] = open;
  const finished = plan ? plan.steps.filter(doneOn) : [];
  const toAdd = open.filter(({ day }) => day >= today);
  // Someone coming back has read the introduction. Keep its headline in view and bring the next step up.
  const started = finished.length > 0;
  const planHeading = `${group}-plan`;
  const nextHeading = `${group}-next`;

  const edit: Change = (updater) => { setEditing(true); change(updater); };
  function show(i: number) { setPicked(i); setEditing(false); setClearing(false); }
  function saveCalendar() {
    const file = planCalendar(toAdd, today, new Date(), () => crypto.randomUUID());
    if (file) downloadPlanCalendar(file);
  }
  const stepProps = (step: PlanStep): StepProps => {
    const others = sameStepFor(state, index, step, today, rules);
    return {
      step, today, index, others, doneOn: doneOn(step),
      onToggle: () => { focusNext.current = nextHeading; change((s) => toggleStep(s, index, step.id, today)); },
      onMarkAll: () => { focusNext.current = nextHeading; change((s) => markStep(s, [index, ...others], step.id, today)); },
    };
  };
  // The next step comes first, with "not law yet" above it. The fuller explanation follows, folded for someone coming back.
  const info = plan && plan.notices.filter(({ tone }) => tone === "info").map(({ title, text }) => started
    ? <details key={title} className={styles.notice}><summary><strong>{title}</strong></summary><p>{text}</p></details>
    : <div key={title} className={styles.notice} data-tone="info"><p><strong>{title}</strong></p><p>{text}</p></div>);
  const names = plan ? [...plan.covered, ...plan.others.map(({ name }) => name)] : [];

  const fromMap = child.from && <p className={styles.fromMap}>We’ve filled in what we could from your household map. Check the age and apps, and change anything that’s wrong. The map doesn’t ask about {listOf(NOT_ON_MAP.map((id) => expectedApps[id].name))}, so add those if your child uses them.</p>;

  return <div ref={area} className={styles.planner}>
    {(state.children.length > 1 || child.age) && <div role="group" aria-label="Which child" className={`${styles.children} no-print`}>
      {state.children.map((_, i) => <button key={i} type="button" className="button button-secondary" style={memberButton}
        aria-pressed={i === index} onClick={() => show(i)}>Child {i + 1}{bands[i] && `, ${bands[i]} now`}</button>)}
      {state.children.length < MAX_CHILDREN && <button type="button" className="button button-secondary" style={memberButton} disabled={!ready}
        onClick={() => { change(addChild); show(state.children.length); }}>Add another child</button>}
    </div>}
    {saved && news && news.apps.length + news.children.length > 0 && <NewOnMap news={news} ready={ready} count={isBlank(state) ? 0 : state.children.length} change={change}
      onAnswer={(added) => { if (added !== undefined) show(added); choices.current?.focus(); }} />}
    <div ref={choices} tabIndex={-1} role="group" aria-label="Your choices" className={`kw-glass ${styles.choices} no-print`}>
      {!formOpen && child.age ? <div className={styles.chosen}>
        <p><strong>{AGE_LABELS[child.age]}</strong>{rules.stage === "stopped" || today >= rules.starts ? "" : ` on ${formatDay(rules.starts)}`}</p>
        <p>{names.length ? names.join(", ") : "No apps picked"}</p>
        {!finished.length && fromMap}
        <button type="button" className="button button-secondary" style={memberButton}
          onClick={() => { setEditing(true); choices.current?.focus(); }}>Change age or apps</button>
      </div> : <>
        {fromMap}
        <fieldset disabled={!ready}>
          <legend>{rules.stage === "stopped" || today >= rules.starts ? "How old is your child?" : `How old will your child be on ${formatDay(rules.starts)}?`}</legend>
          {rules.stage === "draft" && today < rules.starts && <p className={styles.hint}>That’s when the rules would start, if Parliament approves them.</p>}
          <div className={styles.options}>{AGES.map((age) => <label key={age} className={styles.option}>
            <input type="radio" name={`${group}-age`} checked={child.age === age} onChange={() => edit((s) => setAge(s, index, age))} />
            <span>{AGE_LABELS[age]}</span>
          </label>)}</div>
        </fieldset>
        <fieldset disabled={!ready}>
          <legend>Which of these do they use?</legend>
          <p className={styles.hint}>Tick any they have an account on. Leave them all blank if there are none.</p>
          <div className={styles.options}>{EXPECTED_APPS.map((app) => <label key={app} className={styles.option}>
            <input type="checkbox" checked={child.apps.includes(app)} onChange={() => edit((s) => toggleApp(s, index, app))} />
            <span>{expectedApps[app].name}</span>
          </label>)}</div>
          <p className={styles.hint}>Anything else?</p>
          <div className={`${styles.options} ${styles.wide}`}>{OTHER_APPS.map((app) => <label key={app} className={styles.option}>
            <input type="checkbox" checked={child.apps.includes(app)} onChange={() => edit((s) => toggleApp(s, index, app))} />
            <span>{otherApps[app].name}</span>
          </label>)}</div>
        </fieldset>
        <div className={styles.actions}>
          {!child.age && <p className={styles.hint}>Choose an age to see the plan.</p>}
          <button type="button" className="button button-primary" style={memberButton} disabled={!ready || !child.age}
            onClick={() => { focusNext.current = planHeading; setEditing(false); if (!saved) change((s) => s); }}>Show the plan</button>
          {!child.age && state.children.length > 1 && <button type="button" className="button button-secondary" style={memberButton} disabled={!ready}
            onClick={() => { change((s) => removeChild(s, index)); show(0); choices.current?.focus(); }}>Remove child {index + 1}</button>}
        </div>
      </>}
    </div>
    <p role="status" className="no-print">{message}</p>

    {ready && plan && !formOpen && <section aria-labelledby={planHeading} className={styles.plan}>
      <h2 id={planHeading} tabIndex={-1}>{state.children.length > 1 ? `Child ${index + 1}: what to do, and when` : "What to do, and when"}</h2>
      {plan.notices.filter(({ tone }) => tone !== "info").map(({ tone, title, text }) =>
        <div key={title} className={styles.notice} data-tone={tone}><p><strong>{title}</strong></p><p>{text}</p></div>)}
      {rules.stage === "draft" && today < rules.starts && <p className={styles.notLaw}>Not law yet, so the date could change.</p>}
      {!started && <p className={styles.summary}>{plan.summary}</p>}

      {plan.steps.length > 0 ? <>
        <h3 id={nextHeading} tabIndex={-1} className={styles.group}>{next ? "Do this next" : "You’ve marked every step as done"}</h3>
        {next && <div key={next.id} className={`${styles.step} ${styles.next}`}>
          <p className={styles.date}><StepDay step={next} today={today} /></p>
          <h4>{next.title}</h4>
          <StepBody {...stepProps(next)} />
        </div>}
        {info}
        {comingUp.length > 0 && <><h3 className={styles.group}>After that</h3>
          <ol className={styles.steps}>{comingUp.map((step) => <FoldedStep key={step.id} {...stepProps(step)} />)}</ol></>}
        {finished.length > 0 && <><h3 className={styles.group}>Done</h3>
          <ol className={styles.steps}>{finished.map((step) => <FoldedStep key={step.id} {...stepProps(step)} />)}</ol></>}
      </> : info}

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
          onClick={() => { change((s) => removeChild(s, index)); show(0); choices.current?.focus(); }}>Yes, clear it</button>
      </div>}

      {started && <p className={styles.summary}>{plan.summary}</p>}
      {rules.stage !== "stopped" && names.length > 0 && <><h2>The apps you picked</h2>
        {plan.covered.length > 0 && <p><strong>Expected to be covered:</strong> {plan.covered.join(", ")}.</p>}
        {plan.others.length > 0 && <ul className={styles.others}>{plan.others.map(({ id, name, line }) =>
          <li key={id}><strong>{name}.</strong> {line}</li>)}</ul>}</>}
      {plan.unsettled.length > 0 && <><h2>What isn’t settled yet</h2>
        <ul>{plan.unsettled.map((text) => <li key={text}>{text}</li>)}</ul></>}
      {plan.later.length > 0 && <details className={styles.more}><summary><h2>Later on</h2></summary>{plan.later.map((text) => <p key={text}>{text}</p>)}</details>}
      <details className={styles.more}><summary><h2>Where this comes from</h2></summary>
        <ul className={styles.sources}>{sourceOrder.map((id) => <li key={id}>
          <a href={sources[id].href} rel="noreferrer">{sources[id].label}</a><span>{sources[id].publisher}</span>
        </li>)}</ul>
      </details>
      <p>Last checked on <time dateTime={rules.checkedOn}>{formatDay(rules.checkedOn)}</time>.</p>
    </section>}
  </div>;
}

export default function SocialMediaAgePlan({ baseSchema }: { baseSchema: MemberSchema }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready, message, update } = useMember(schema);
  const today = todayLocal();
  const slices = state.version === 2 ? state.slices : {};
  const plan = state.version === 2 ? currentPlan(slices, today) : emptyPlan();
  const change: Change = (updater) => {
    update((member) => member.version === 2 ? {
      ...member,
      slices: savePlan(member.slices, today, updater),
    } : member);
  };
  return <PlannerView state={plan} ready={ready} message={message} today={today} change={change}
    bands={bandLabels(plan, slices)} news={newOnMap(plan, slices, today)} saved={slices[PLAN_SLICE] !== undefined || !plan.children.some(({ from }) => from)} />;
}
