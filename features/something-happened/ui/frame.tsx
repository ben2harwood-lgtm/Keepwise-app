"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { WatchedDevice } from "../../../components/safety/WatchedDevice";
import { shownDay } from "../../../lib/household/server-day";
import { another, answered, describe, MAX_PLANS, newBook, onShow, opened, rechecked, redacted, turnTo, untouched, type Book, type Entry } from "../logic/book";
import { longDay } from "../logic/days";
import type { Person } from "../logic/shared";
import { KEEP_NOTES, NEW, START } from "../words";
import { SHARED } from "../words-shared";
import { KeepPanel, useCanPrint, useKept } from "./keep";
import { P, type Draft, type Part } from "./parts";
import type { Plan } from "./plan";
import styles from "./path.module.css";

/** Where a fresh page starts: whatever has to be asked or done first. */
const firstStep = <R, Step extends string, Id extends string>(plan: Plan<R, Step, Id>) => plan.next(plan.empty, "").step;

/** What the question at the start needs to know about a page that is already open. */
export type Handle = {
  /** There is something on it. */
  touched: () => boolean;
  /** Everything on it is kept, or there is nothing on it, so it can be put away. */
  settled: () => boolean;
  /** Starts a plan for someone else, beside the ones already there. Null when there is no room for one. */
  another: (() => void) | null;
  /** What is on it is the kept record, or was until that changed. */
  joined: () => boolean;
  /** Puts the kept record in place of what is on it, then says why not, or null once it is open. Does neither if it is no longer `wanted` by its turn. */
  openKept: (then: (problem: string | null) => void, wanted: () => boolean) => void;
};

/** One kind of problem from start to finish: what to do now, the steps, keeping it, and a copy to print. */
export function Path<R extends object, Step extends string, Id extends string>({ plan, initial, day, headingRef, shown = true, resume = false, took, handle, alone = true, onClear }: {
  plan: Plan<R, Step, Id>; initial?: R | Book<R>; day?: string; headingRef?: React.RefObject<HTMLHeadingElement>;
  /** False while the adult is choosing a different problem. */
  shown?: boolean;
  /** The adult has just asked for the saved record. `took` is called once that has been dealt with. */
  resume?: boolean; took?: () => void;
  handle?: (now: Handle | null) => void;
  /** False while another problem is open in this tab too. */
  alone?: boolean;
  /** Clears every problem open in this tab, and leaves what is kept alone. */
  onClear?: () => void;
}) {
  const { problem, steps, empty } = plan;
  const [today, setToday] = useState(day ?? "");
  const [book, setBook] = useState<Book<R>>(() => initial && "plans" in initial ? initial : newBook(initial as R | undefined ?? empty));
  const { id: planId, record } = onShow(book);
  const [unsaved, setUnsaved] = useState<readonly string[]>([]);
  /** The different person just chosen, until the adult says whether that means another plan. */
  const [wanted, setWanted] = useState<Person | null>(null);
  const [open, setOpen] = useState<Step | null>(() => firstStep(plan));
  const [clears, setClears] = useState(0);
  /** Half-typed forms, for each plan. */
  const drafts = useRef(new Map<string, Map<string, Draft>>());
  if (!drafts.current.has(planId)) drafts.current.set(planId, new Map());
  const typedIn = (id: string) => (drafts.current.get(id)?.size ?? 0) > 0;
  const typed = unsaved.length > 0 || typedIn(planId);
  const ownHeading = useRef<HTMLHeadingElement>(null);
  const heading = headingRef ?? ownHeading;
  const sections = useRef<Partial<Record<Step, HTMLElement | null>>>({});

  const apply = (next: Partial<R>) => setBook((last) => answered(plan, last, next, today));
  /** One person's answers never count for another, so a different person is asked about before anything changes. */
  function change(next: Partial<R>) {
    const now = describe(record).who, { who } = describe(next);
    if (now && who && who !== now && (typed || !untouched(record, empty))) { setWanted(who); return; }
    setWanted(null);
    apply(next);
  }

  // The adult's own date. Checked again when a page left open overnight is looked at.
  useEffect(() => {
    if (day) return;
    const read = () => setToday(shownDay());
    read();
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, [day]);

  const next = plan.next(record, today);
  /** Every other plan here, so nothing left to do for anyone is out of sight. */
  const others = book.plans.filter(({ id }) => id !== planId);
  const othersOpen = others.some(({ done }) => !done);
  const ended = next.id === "finished";
  const started = book.plans.some((each) => each.record !== empty);
  /** Anything here that clearing would lose. */
  const touched = started || typed || others.some(({ id }) => typedIn(id));
  const kept = useKept(plan, {
    plans: book.plans, blank: (each) => each === empty, dirty: typed || others.some(({ id }) => typedIn(id)),
    halfTyped: () => JSON.stringify([...drafts.current].map(([id, forms]) => [id, [...forms]])), shown, started, ready: today !== "",
    resume, took: took ?? (() => undefined),
    adopt(found, joined) {
      // A plan with something half-typed in it, and nothing else yet, stays on the page beside what has just been kept.
      const typing = (last: Book<R>) => joined ? last.plans.filter(({ id }) => typedIn(id) && !found?.some((each) => each.id === id)) : [];
      setBook((last) => found ? opened([...rechecked(plan, found), ...typing(last)], last.current) : newBook(empty));
      if (joined) return;
      // Every form starts again from the new copy. What was typed for another one never joins it.
      blank();
      if (!found) setOpen(firstStep(plan));
    },
  });
  /** What the page shows may not be what is kept, so it can't say that anything is finished. */
  const held = kept.stale || kept.unsure;
  const prints = useCanPrint();
  function blank() { drafts.current = new Map(); setClears((count) => count + 1); setWanted(null); }
  function toTop() {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView?.({ block: "start" });
  }
  const room = book.plans.length < MAX_PLANS;
  function start(first: Partial<R> | null) {
    setBook((last) => another(plan, last, first ? { ...empty, ...first, ...plan.begin?.(today) } : empty, typed));
    setWanted(null);
    setOpen(firstStep(plan));
    toTop();
  }
  function turn(id: string) {
    setBook((last) => turnTo(plan, last, id, typed));
    setWanted(null);
    toTop();
  }
  /** "Plan 2: A child, started Monday 11 January 2027". No name is ever asked for. */
  function name(each: Entry<R>) {
    const { who, startedOn } = describe(each.record);
    const about = [who && plan.person?.words[who], startedOn && `started ${longDay(startedOn)}`].filter(Boolean).join(", ");
    return `Plan ${book.plans.findIndex(({ id }) => id === each.id) + 1}${about && `: ${about}`}`;
  }
  const asking = wanted && {
    // Only the answer about who it is was wrong, so everything else on the page stands.
    same: () => { apply({ who: wanted } as unknown as Partial<R>); setWanted(null); },
    fresh: room ? () => start({ who: wanted } as unknown as Partial<R>) : null,
    cancel: () => setWanted(null),
    theirs: others.filter((each) => describe(each.record).who === wanted).map((each) => ({ name: name(each), open: () => turn(each.id) })),
  };

  useEffect(() => {
    handle?.({ touched: () => touched, settled: () => !touched || kept.settled(), another: room ? () => start(null) : null, joined: () => kept.state === "on", openKept: kept.openOther });
    return () => handle?.(null);
  });

  // Answers that are never kept don't wait on the page either, once the adult looks at a different problem.
  useEffect(() => {
    const { keepable } = plan;
    if (!shown && keepable) setBook((last) => redacted(last, (each) => each === empty ? each : keepable(each)));
  }, [shown, plan, empty]);

  const typing = useCallback((id: string, now: boolean) => setUnsaved((ids) =>
    ids.includes(id) === now ? ids : now ? [...ids, id] : ids.filter((other) => other !== id)), []);
  const waiting = steps.flatMap((step, index) =>
    unsaved.some((id) => plan.contactSteps[id] === step) ? [{ step, number: index + 1 }] : []);
  const keepTitle = prints ? "Keep, print or clear this" : "Keep or clear this";
  const words = !ended ? plan.nextWords[next.id] : held ? NEW.checkFirst : othersOpen ? { title: NEW.planFinished, text: NEW.planOpen } : plan.nextWords.finished;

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
  /** The step "Keep this on this device" was pressed in. Its answer shows there, and takes the focus once the button has gone. */
  const [keptIn, setKeptIn] = useState<Step | null>(null);
  const answer = useRef<HTMLParagraphElement>(null);
  const toldOnce = useRef(false);
  useEffect(() => {
    if (!keptIn || kept.state !== "on" || toldOnce.current) return;
    toldOnce.current = true;
    answer.current?.focus({ preventScroll: true });
  }, [keptIn, kept.state]);
  // It stays until another step opens. Taking it away as the focus leaves would move the page under the press that did it.
  useEffect(() => setKeptIn(null), [open]);

  return <div className={styles.path}>
    {/* Where the reader lands, so nothing below is reached before the lines about danger and being watched. */}
    <div className={styles.start}><h2 ref={heading} tabIndex={-1}>{START[problem].title}</h2></div>
    <P className={styles.urgent}>{SHARED.urgent}</P>
    <P>{SHARED.ni101}</P>
    <WatchedDevice />
    {plan.first}
    <P>{plan.notThis}</P>
    {others.length > 0 && <P><strong>{name(onShow(book))}</strong></P>}
    {/* Above what to do next, because that may come from an older copy. */}
    {held && <div className={`${styles.warning} ${styles.ask}`} role="status">
      <P>{kept.stale ? NEW.oldCopy : NEW.unsure}</P>
      {kept.stale ? toKeep("button button-secondary", keepTitle) : <button type="button" className="button button-secondary" onClick={kept.recheck}>Check again</button>}
    </div>}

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
      {others.map((each) => {
        const theirs = plan.next(each.record, today);
        return <div key={each.id} className={styles.also}>
          <P><strong>{name(each)}</strong>{!(held && each.done) && <><br />{each.done ? NEW.planFinished : plan.nextWords[theirs.id].title}{!each.done && theirs.on && <> · <time dateTime={theirs.on}>{longDay(theirs.on)}</time></>}</>}
            {typedIn(each.id) && <><br />{NEW.typedThere}</>}</P>
          <button type="button" className="button button-secondary" onClick={() => turn(each.id)}>Open this plan<span className="visually-hidden"> · {name(each)}</span></button>
        </div>;
      })}
    </section>

    {/* Two children are both "a child", so a plan for someone else is always one press away. */}
    <div className={`${styles.ask} ${styles.privacy}`}>
      <P>{NEW.onePlan}</P>
      {(touched || others.length > 0) && (room
        ? <button type="button" className="button button-secondary" disabled={!touched || (!typed && record === empty)} onClick={() => start(null)}>{NEW.startOther}</button>
        : <P>{NEW.noRoom}</P>)}
    </div>

    {kept.state === "on" && !kept.unsure && <P className={styles.privacy}>
      {kept.behind ? <strong>{NEW.notKept}</strong> : START.kept} {toKeep(undefined, keepTitle)}
    </P>}
    {(kept.state === "elsewhere" || kept.state === "unreadable") && <P>{toKeep(undefined, keepTitle)}</P>}
    {/* While a step is open the offer is in it, beside what has just been put in. */}
    {offer && open === null && <P>{NEW.keepSoon} {NEW.keepWho} {toKeep("button button-secondary", keepTitle)}</P>}

    <ol className={styles.steps}>
      {steps.map((id, index) => {
        const Body: React.FunctionComponent<Part<R>> = plan.bodies[id];
        const done = !held && plan.done(record, id);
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
            <Body key={`${clears}-${planId}`} record={record} change={change} today={today} typing={typing} drafts={drafts.current.get(planId)!} asking={asking} another={room ? start : null} />
            {/* Beside whatever is being typed, so it never pushes the first step down. */}
            {isOpen && kept.state !== "on" && <>
              {/* Said before there is anything to lose, with the button as soon as there is something to keep. */}
              {offer ? <div className={`${styles.warning} ${styles.ask}`}>
                <P><strong>{NEW.gone}</strong> {NEW.keepWho}{plan.keepNote && ` ${plan.keepNote}`}</P>
                <button type="button" className="button button-primary" onClick={() => { toldOnce.current = false; setKeptIn(id); kept.keep(); }}>Keep this on this device</button>
              </div> : <P>{NEW.gone}{(kept.state === "elsewhere" || kept.state === "unreadable") && started && <> {toKeep(undefined, keepTitle)}</>}</P>}
              <P className={styles.privacy}>{kept.state === "unavailable" ? NEW.notSaved : NEW.notKeptYet}</P>
            </>}
            {isOpen && keptIn === id && kept.note && <p ref={answer} tabIndex={-1} className={styles.note}>{kept.unsure ? NEW.unsure : KEEP_NOTES[kept.note]}{!kept.unsure && kept.note === "kept" && plan.neverKept && ` ${plan.neverKept}`}{!kept.unsure && kept.state === "on" && typed && ` ${NEW.unsaved}`}</p>}
          </div>
        </li>;
      })}
    </ol>

    <KeepPanel problem={problem} keepNote={plan.keepNote} kept={{ ...kept, keep() { setKeptIn(null); kept.keep(); }, remove(version) { setKeptIn(null); kept.remove(version); } }} started={started} alone={alone} clearable={(touched && kept.state !== "on") || !alone} finished={!othersOpen && onShow(book).done} prints={prints && record !== empty} several={others.length > 0} title={keepTitle} waiting={waiting} onOpen={go} onClear={() => onClear?.()} />
    {record !== empty && !held && <section className={styles.copy}>
      <h2>Dates and references</h2>
      <P>Printed {today && longDay(today)}. {NEW.printKeep}</P>
      {/* Only the plan on the screen. Another may be about someone else, whose details this reader wouldn't expect to hand over. */}
      {others.length > 0 && <h3>{name(onShow(book))}</h3>}
      <PrintedRows plan={plan} entry={onShow(book)} today={today} one={!others.length} />
    </section>}

    <details className={styles.sources}>
      <summary>Where this comes from</summary>
      <P>{plan.sourceNote}</P>
      <ul>{plan.sources.map(([label, url]) => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{label}</a></li>)}</ul>
    </details>
  </div>;
}

/** Only on paper: the facts to have ready when ringing someone. The steps themselves stay on the screen. */
function PrintedRows<R, Step extends string, Id extends string>({ plan, entry: { record, done }, today, one }: {
  plan: Plan<R, Step, Id>; entry: Entry<R>; today: string;
  /** The only plan on the paper. */
  one: boolean;
}) {
  const next = plan.next(record, today);
  const rows = [
    ["Do this next", (done && !one ? NEW.planFinished : plan.nextWords[next.id].title) + (!done && next.on ? `, ${longDay(next.on)}${next.on < today ? " (this date has passed)" : ""}` : "")],
    ["Then", next.then?.map((other) => plan.nextWords[other.id].title + (other.on ? `, ${longDay(other.on)}` : "")).join("; ")],
    ...plan.rows(record, today),
    ["Steps done", plan.steps.filter((id) => plan.done(record, id)).map((id) => plan.stepWords[id].title + (plan.answered?.(record, id) ? ` (${NEW.answered.toLowerCase()})` : "")).join("; ")],
  ];
  return <dl>{rows.map(([label, value]) => value ? <div key={label}><dt>{label}</dt><dd>{value}</dd></div> : null)}</dl>;
}
