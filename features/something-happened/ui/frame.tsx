"use client";

import React, { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { WatchedDevice } from "../../../components/safety/WatchedDevice";
import { trustedToday } from "../../../lib/household/server-day";
import { longDay } from "../logic/days";
import { planOf, plansBefore, type Person } from "../logic/shared";
import { NEW, START } from "../words";
import { SHARED } from "../words-shared";
import { KeepPanel, useCanPrint, useKept } from "./keep";
import { P, type Part } from "./parts";
import type { Plan } from "./plan";
import styles from "./path.module.css";

/** Where a fresh page starts: whatever has to be asked or done first. */
const firstStep = <R, Step extends string, Id extends string>(plan: Plan<R, Step, Id>) => plan.next(plan.empty, "").step;

/** One kind of problem from start to finish: what to do now, the steps, keeping it, and a copy to print. */
export function Path<R extends object, Step extends string, Id extends string>({ plan, initial, day, headingRef, shown = true, resume = 0, settled }: {
  plan: Plan<R, Step, Id>; initial?: R; day?: string; headingRef?: React.RefObject<HTMLHeadingElement>;
  /** False while the adult is choosing a different problem. */
  shown?: boolean;
  /** Counts the times the adult has asked for the saved record. */
  resume?: number;
  /** Set to a function that says whether everything here is kept, so it can be put away. */
  settled?: (ask: (() => boolean) | null) => void;
}) {
  const { problem, steps, empty } = plan;
  const [today, setToday] = useState(day ?? "");
  const [record, update] = useReducer((last: R, next: R | null | ((last: R) => R)) =>
    typeof next === "function" ? next(last) : next ?? empty, initial ?? empty);
  // A plan counts from its own first answer, and choosing a different person starts another one.
  const change = (next: Partial<R>) => update((last) => {
    const now = plan.changed(last, next);
    return (now as { startedOn?: string | null }).startedOn === null ? { ...now, ...plan.begin?.(today) } : now;
  });
  const [open, setOpen] = useState<Step | null>(() => firstStep(plan));
  const [clears, setClears] = useState(0);
  const ownHeading = useRef<HTMLHeadingElement>(null);
  const heading = headingRef ?? ownHeading;
  const sections = useRef<Partial<Record<Step, HTMLElement | null>>>({});

  // The adult's own date, never the server's. Checked again when a page left open overnight is looked at.
  useEffect(() => {
    if (day) return;
    const read = () => setToday(trustedToday());
    read();
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, [day]);

  // The step that asks who it is about stays as it is, so the reader keeps their place in it.
  const person = plan.person ? planOf(record as unknown as Parameters<typeof planOf>[0]) : "";
  const next = plan.next(record, today);
  // What is left for anyone else. The record is finished only once every plan in it is.
  const others = plansBefore(record).map((theirs) => ({ who: (theirs as { who: Person }).who, next: plan.next(theirs, today) }));
  const othersOpen = others.some((other) => other.next.id !== "finished");
  const ended = next.id === "finished", finished = ended && !othersOpen;
  const [unsaved, setUnsaved] = useState<readonly string[]>([]);
  const started = record !== empty;
  const kept = useKept(plan, {
    record, finished: plan.asking?.(record) ? null : finished, dirty: unsaved.length > 0, started, today, resume,
    adopt(found) {
      update(found);
      // Every form starts again from the new copy. What was typed for another one never joins it.
      setClears((count) => count + 1);
      if (!found) setOpen(firstStep(plan));
    },
  });
  const prints = useCanPrint();

  useEffect(() => {
    settled?.(kept.settled);
    return () => settled?.(null);
  });

  // Answers that are never kept don't wait on the page either, once the adult looks at a different problem.
  useEffect(() => {
    if (!shown && plan.keepable) update((last) => last === empty ? last : plan.keepable!(last));
  }, [shown, plan, empty]);

  const typing = useCallback((id: string, now: boolean) => setUnsaved((ids) =>
    ids.includes(id) === now ? ids : now ? [...ids, id] : ids.filter((other) => other !== id)), []);
  const waiting = steps.flatMap((step, index) =>
    unsaved.some((id) => plan.contactSteps[id] === step) ? [{ step, number: index + 1 }] : []);
  const keepTitle = prints ? "Keep, print or clear this" : "Keep or clear this";
  const words = ended && othersOpen ? { title: NEW.planFinished, text: NEW.planOpen } : plan.nextWords[next.id];

  function go(step: Step) {
    setOpen(step);
    requestAnimationFrame(() => {
      const section = sections.current[step];
      section?.scrollIntoView?.({ block: "start" });
      section?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    });
  }

  // Moving there without a new history entry keeps the browser's back button for changing problem (path.tsx).
  const toKeep = (className: string | undefined, label: string) => <a href={`#keep-${problem}`} className={className} onClick={(event) => {
    event.preventDefault();
    const panel = document.getElementById(`keep-heading-${problem}`);
    panel?.focus({ preventScroll: true });
    panel?.closest("section")?.scrollIntoView?.({ block: "start" });
  }}>{label}</a>;
  const offer = started && kept.state === "off";

  return <div className={styles.path}>
    {/* Where the reader lands, so nothing below is reached before the lines about danger and being watched. */}
    <div className={styles.start}><h2 ref={heading} tabIndex={-1}>{START[problem].title}</h2></div>
    <P className={styles.urgent}>{SHARED.urgent}</P>
    <P>{SHARED.ni101}</P>
    <WatchedDevice />
    {plan.first}
    <P>{plan.notThis}</P>

    <section className={`card ${styles.next}`} aria-labelledby={`next-${problem}`}>
      <P className={styles.kicker}>Do this next</P>
      <h2 id={`next-${problem}`}>{words.title}</h2>
      <P>{words.text}</P>
      {next.on && <P className={styles.nextDate}><time dateTime={next.on}>{longDay(next.on)}</time></P>}
      {plan.actions?.[next.id]}
      {open !== next.step && !ended && <button type="button" className="button button-primary" onClick={() => go(next.step)}>
        Open step {steps.indexOf(next.step) + 1}
      </button>}
      {next.then?.map((other) => <div key={other.id + other.on} className={styles.also}>
        <P><strong>Then: {plan.nextWords[other.id].title}</strong>{other.on && <> · <time dateTime={other.on}>{longDay(other.on)}</time></>}</P>
        {open !== other.step && <button type="button" className="button button-secondary" onClick={() => go(other.step)}>
          Open step {steps.indexOf(other.step) + 1}<span className="visually-hidden"> · {plan.nextWords[other.id].title}</span>
        </button>}
      </div>)}
      {others.map(({ who, next: theirs }) => <div key={who} className={styles.also}>
        <P><strong>{NEW.otherPlan} {plan.person!.words[who]}</strong><br />{theirs.id === "finished" ? NEW.planFinished : plan.nextWords[theirs.id].title}{theirs.on && <> · <time dateTime={theirs.on}>{longDay(theirs.on)}</time></>}</P>
        <button type="button" className="button button-secondary" onClick={() => {
          change({ who } as unknown as Partial<R>);
          heading.current?.focus();
        }}>Open this plan<span className="visually-hidden"> · {plan.person!.words[who]}</span></button>
      </div>)}
    </section>

    {kept.state === "on" && <P className={styles.privacy}>
      {kept.behind ? <strong>{NEW.notKept}</strong> : START.kept} {toKeep(undefined, keepTitle)}
    </P>}
    {(kept.state === "elsewhere" || kept.state === "unreadable") && <P>{toKeep(undefined, keepTitle)}</P>}
    {/* Offered as soon as there is something to lose. The panel says who could see it before anything is kept. */}
    {offer && <P>{NEW.keepSoon} {NEW.keepWho} {toKeep("button button-secondary", keepTitle)}</P>}

    <ol className={styles.steps}>
      {steps.map((id, index) => {
        const Body: React.FunctionComponent<Part<R>> = plan.bodies[id];
        const done = plan.done(record, id);
        const isOpen = open === id;
        return <li key={id} ref={(node) => { sections.current[id] = node; }} className={styles.step} data-done={done || undefined}>
          <h3>
            <button type="button" aria-expanded={isOpen} aria-controls={`${problem}-${id}`} onClick={() => setOpen(isOpen ? null : id)}>
              <span className={styles.number} aria-hidden="true">{index + 1}</span>
              <span><span className="visually-hidden">Step {index + 1}: </span>{plan.stepWords[id].title}
                {done && <small>{plan.answered?.(record, id) ? NEW.answered : plan.stepWords[id].done}</small>}</span>
            </button>
          </h3>
          {/* Every step stays mounted, so a half-typed reference is still there after looking at another step. */}
          <div id={`${problem}-${id}`} className={styles.body} hidden={!isOpen}>
            <Body key={`${clears}${id === plan.person?.step ? "" : person}`} record={record} change={change} today={today} typing={typing} />
            {/* Beside whatever is being typed, so it never pushes the first step down. */}
            {isOpen && kept.state !== "on" && <P className={styles.privacy}>{kept.state === "unavailable" ? NEW.notSaved : NEW.notKeptYet}</P>}
          </div>
        </li>;
      })}
    </ol>

    <KeepPanel problem={problem} keepNote={plan.keepNote} kept={kept} started={started} finished={finished} prints={prints} title={keepTitle} waiting={waiting} onOpen={go} onClear={() => {
      update(null);
      setClears((count) => count + 1);
      setOpen(firstStep(plan));
      kept.forget();
      heading.current?.focus();
    }} />
    {started && !kept.stale && <PrintedCopy plan={plan} record={record} today={today} />}

    <details className={styles.sources}>
      <summary>Where this comes from</summary>
      <P>{plan.sourceNote}</P>
      <ul>{plan.sources.map(([label, url]) => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{label}</a></li>)}</ul>
    </details>
  </div>;
}

/** Only on paper: the facts to have ready when ringing someone. The steps themselves stay on the screen. */
function PrintedCopy<R, Step extends string, Id extends string>({ plan, record, today }: { plan: Plan<R, Step, Id>; record: R; today: string }) {
  return <section className={styles.copy}>
    <h2>Dates and references</h2>
    <P>Printed {today && longDay(today)}. {NEW.printKeep}</P>
    <PrintedRows plan={plan} record={record} today={today} one={!plansBefore(record).length} />
    {plansBefore(record).map((theirs, index) => <React.Fragment key={index}>
      <h3>{NEW.otherPlan} {plan.person?.words[(theirs as { who: Person }).who]}</h3>
      <PrintedRows plan={plan} record={theirs} today={today} one={false} />
    </React.Fragment>)}
  </section>;
}

function PrintedRows<R, Step extends string, Id extends string>({ plan, record, today, one }: {
  plan: Plan<R, Step, Id>; record: R; today: string;
  /** The only plan on the paper. */
  one: boolean;
}) {
  const next = plan.next(record, today);
  const rows = [
    ["Do this next", (next.id === "finished" && !one ? NEW.planFinished : plan.nextWords[next.id].title) + (next.on ? `, ${longDay(next.on)}${next.on < today ? " (this date has passed)" : ""}` : "")],
    ["Then", next.then?.map((other) => plan.nextWords[other.id].title + (other.on ? `, ${longDay(other.on)}` : "")).join("; ")],
    ...plan.rows(record, today),
    ["Steps done", plan.steps.filter((id) => plan.done(record, id)).map((id) => plan.stepWords[id].title + (plan.answered?.(record, id) ? ` (${NEW.answered.toLowerCase()})` : "")).join("; ")],
  ];
  return <dl>{rows.map(([label, value]) => value ? <div key={label}><dt>{label}</dt><dd>{value}</dd></div> : null)}</dl>;
}
