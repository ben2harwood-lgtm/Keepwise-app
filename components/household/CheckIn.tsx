"use client";
import Link from "next/link";
import React, { useEffect, useState, type ReactNode } from "react";
import { downloadCalendarReminder } from "../../features/calendar-reminders/download";
import { AGE_BAND_LABELS, PHONES } from "../../lib/household/catalogue";
import { CHECK_IN_DAYS, bandsToConfirm, checkInState, rechecks, withdrawnGuide, yearlyCheckIn, type Plan } from "../../lib/household/plan";
import { NOTHING, canTick, checkInId, clearFinished, clearTicks, keepOpen, kidsChanged, loadTicks, openFor, phoneKids, saveAside, saveTick, saving, savingSteps, settled, tidyTicks, TICKS_KEY, type Cleared, type Loaded, type Step } from "../../lib/household/check-in-ticks";
import { approved } from "../../lib/household/copy";
import { addDays, confirmBand, finishCheckIn, type HouseholdMap, type Person } from "../../lib/household/state";
import { YEARLY as Y } from "../../lib/household/yearly-copy";
import { MEMBER_CHANGE_EVENT } from "../../lib/member/change-event";
import { servedPath } from "../../lib/release";
import { ActionState, withdrawn } from "./ActionState";
import { formatDay } from "./parts";
import { afterSave, type Saving } from "../../lib/member/saving";
import styles from "./household.module.css";
import { useViewer } from "./viewer";
import { fileMessage } from "../../lib/files/output";

/**
 * Signature moment 6: the quarterly family check-in. Fifteen minutes: what changed, a recheck, a practice round, an AI-wise talk.
 * Once a year it's a fuller one with up to three more steps (docs/YEARLY-RECHECK.md), in place of that quarter's, never beside it.
 */
const Y_PHONES = "/library/first-phone";
const Y_AGREEMENT = "/library/tools/family-agreement";
const AI_GUIDE = "/guides/ai-and-schoolwork";
const PRACTICE = "/library/practice";
const USUAL: Step[] = ["changed", "again", "practice", "ai"];

export function CheckIn({ map, plan, today, save, onEdit, onConfirmed }: {
  map: HouseholdMap; plan: Plan; today: string; save: (next: HouseholdMap) => Saving; onEdit: (id: Person["id"]) => void;
  /** After the adult confirms a child's band: leads into that child's rules review (components/household/AgeUp.tsx). */
  onConfirmed?: (id: Person["id"]) => void;
}) {
  const { label, phrase } = useViewer(map);
  const state = checkInState(map, today);
  const [open, setOpen] = useState(false);
  // "Not now" pressed: a child's age group alone doesn't keep the steps open.
  const [aside, setAside] = useState(false);
  const [note, setNote] = useState("");
  // The day a check-in was finished on this page. The date it leads to is read from the plan, which another tab may change.
  const [finishedOn, setFinishedOn] = useState("");
  const recorded = finishedOn !== "" && state.last === finishedOn;
  // A withdrawn guide is never something to pick. The whole plan still shows it, with its warning.
  const due = rechecks(plan);
  const again = due.filter(a => !withdrawn(a));
  // The yearly steps and the ticks open together, once their wording is approved.
  const fuller = approved("yearly-check-in");
  // A child's age group alone is one question, asked on the closed card: a finished check-in must look finished.
  // Finishing twice on one day would change nothing, and its ticks couldn't be told from the first one's, whatever opened it.
  const doneToday = fuller && state.last === today;
  const showSteps = state.due || (open && !doneToday) || (!fuller && !aside && bandsToConfirm(map, today).length > 0);
  const yearly = fuller && yearlyCheckIn(map, today);
  // Age groups are confirmed a year after they were set, often the day after this. Ask now, so it isn't a second visit.
  const bands = bandsToConfirm(map, yearly && showSteps ? addDays(today, CHECK_IN_DAYS) : today);
  const yearlyNext = fuller && yearlyCheckIn(map, state.dueOn);
  // What's stored, as last read. The screen shows nothing else, apart from a change in the moment it's being saved.
  const [stored, setStored] = useState<Loaded>(NOTHING);
  const ticking = fuller && canTick() && !stored.ahead;
  const [trying, setTrying] = useState<Partial<Record<Step, boolean>>>(savingSteps);
  const busy = Object.keys(trying).length > 0;
  const [unsaved, setUnsaved] = useState<Step[]>([]);
  const covered = phoneKids(map);
  const ticks = settled(stored.ticks, covered);
  const ticked = (step: Step) => trying[step] ?? ticks?.done.includes(step) ?? false;
  // A message about the ticks, and what its button tries again. `tidy`: old ticks the page couldn't delete by itself.
  const [problem, setProblem] = useState<{ text: string; retry?: () => Promise<Cleared>; tidy?: true } | null>(null);
  const [asking, setAsking] = useState(false);
  const begun = checkInId(map);
  function read() {
    const latest = loadTicks(map, today);
    setStored(latest);
    return latest.ticks;
  }
  useEffect(() => {
    if (!fuller) return;
    let gone = false;
    setAsking(false);
    setUnsaved([]);
    const saved = read();
    setOpen(openFor(map) ?? !!saved?.open);
    // A save started before this card was taken off the page and put back: still under way here until it's over.
    setTrying(savingSteps());
    void saving().then(() => { if (!gone) { read(); setTrying(savingSteps()); } });
    // Tried again for this day and check-in, so an earlier failure's message and button never outlast it.
    const tidy = () => tidyTicks(map, today);
    setProblem(now => now?.tidy ? null : now);
    void tidy().then(result => { if (result === "failed" && !gone) setProblem(now => now ?? { text: Y.notCleared, retry: tidy, tidy: true }); });
    const onStorage = (event: StorageEvent) => {
      if (event.key !== TICKS_KEY && event.key !== null) return;
      const latest = read();
      if (latest) show(latest.open);
    };
    window.addEventListener("storage", onStorage);
    return () => { gone = true; window.removeEventListener("storage", onStorage); };
    // The ticks belong to one check-in, so they're read again only when that changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fuller, begun, today]);

  function show(isOpen: boolean) {
    setOpen(isOpen);
    keepOpen(map, isOpen);
  }
  const toHeading = () => requestAnimationFrame(() => document.getElementById("check-in")?.focus({ preventScroll: true }));
  /** To the top of the card, where its messages are: the button or tick that led to one can be a long way below. */
  const toTop = () => requestAnimationFrame(() => {
    const heading = document.getElementById("check-in");
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start" });
  });
  async function tick(step: Step, on: boolean) {
    // One change to a step at a time. The box says so with aria-disabled: "disabled" would take the keyboard off it.
    if (step in trying) return;
    setTrying(now => ({ ...now, [step]: on }));
    setUnsaved(now => now.filter(other => other !== step));
    setAsking(false);
    setProblem(null);
    show(true);
    const result = await saveTick(map, step, on, today);
    read();
    setTrying(now => Object.fromEntries(Object.entries(now).filter(([other]) => other !== step)));
    setUnsaved(now => [...now.filter(other => other !== step), ...(result === "failed" ? [step] : [])]);
    if (result === "ahead") toTop();
    if (result === "older" || result === "children") {
      // Another window has changed the plan. The tick is let go, and the latest plan is shown.
      setProblem({ text: result === "older" ? Y.newer : Y.kidsChanged });
      window.dispatchEvent(new Event(MEMBER_CHANGE_EVENT));
      toTop();
    }
  }
  /** Delete ticks, and say so if they're still there. `text` is what to say if the browser won't. */
  async function clear(attempt: () => Promise<Cleared>, text: string) {
    const result = await attempt();
    setProblem(result === "failed" ? { ...problem, text, retry: attempt } : result === "changed" ? { text: Y.changedTicks } : null);
    setUnsaved([]);
    read();
    // The button that was pressed has gone, so the keyboard goes to the card's heading.
    toTop();
  }
  const clearButton = (attempt: () => Promise<Cleared>, text: string) => <button type="button" disabled={busy}
    className={`button button-secondary ${styles.button} ${styles.noPrint}`} onClick={() => void clear(attempt, text)}>{Y.clear}</button>;
  const done = (step: Step, title: string): ReactNode => ticking && <div className={styles.noPrint}>
    <label className={styles.tick}>
      <input type="checkbox" aria-label={`${Y.done}: ${title}`} checked={ticked(step)} aria-disabled={step in trying || undefined} onChange={event => void tick(step, event.target.checked)} />{Y.done}
    </label>
    {unsaved.includes(step) && <p role="alert" className={styles.small} style={{ margin: 0 }}>{Y.unsaved}</p>}
    {step === "phones" && kidsChanged(stored.ticks, covered) && <p className={styles.small} style={{ margin: 0 }}>{Y.kidsChanged}</p>}
  </div>;
  const phones = map.people.some(p => p.role === "child" && p.devices.some(d => PHONES.includes(d)));
  const kids = map.people.some(p => p.role === "child");
  const extra: { step: Step; title: string; text: string; href: string; link: string }[] = !yearly ? [] : [
    { step: "plan", ...Y.plan, href: "#whole-plan" },
    ...(phones && servedPath(Y_PHONES) ? [{ step: "phones" as const, ...Y.phones, href: Y_PHONES }] : []),
    ...(kids && servedPath(Y_AGREEMENT) ? [{ step: "agreement" as const, ...Y.agreement, href: Y_AGREEMENT }] : []),
  ];

  const steps: Step[] = [...USUAL, ...extra.map(e => e.step)];
  const allTicked = steps.every(ticked);

  const ageGroups = bands.map((p) => <div key={p.id} className={styles.row} role="group" aria-labelledby={`age-group-${p.id}`}>
    <span id={`age-group-${p.id}`} className={styles.rowLabel}>Is {fuller ? phrase(p) : label(p)} still age {AGE_BAND_LABELS[p.ageBand!]}?</span>
    <button type="button" className={`button button-secondary ${styles.button}`} aria-describedby={`age-group-${p.id}`} onClick={() => { void afterSave(save(confirmBand(map, p.id, today)), saved => { if (saved) onConfirmed?.(p.id); }); }}>Yes, still right</button>
    <button type="button" className={`button button-secondary ${styles.button}`} aria-describedby={`age-group-${p.id}`} onClick={() => onEdit(p.id)}>Change it</button>
  </div>);

  const focusOn = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus());
  function finish(anyway = false) {
    if (ticking && !allTicked && !anyway) {
      setAsking(true);
      return focusOn("check-in-confirm");
    }
    setAsking(false);
    // Once a day, however the steps came to be open.
    if (doneToday) return setOpen(false);
    // A device whose date has gone back would lose the check-ins recorded after it (finishCheckIn keeps earlier ones only).
    if (state.last && state.last > today) {
      setNote(fuller ? Y.datedLater : "");
      return toHeading();
    }
    void afterSave(save(finishCheckIn(map, today)), saved => {
      if (saved) return finished();
      setNote(fuller ? Y.notRecorded : "");
      toHeading();
    });
  }
  /** Only once the check-in is stored: until then its ticks are still needed. */
  function finished() {
    setOpen(false);
    setNote("");
    setFinishedOn(today);
    if (!fuller) return;
    keepOpen(map, false);
    setStored(NOTHING);
    setUnsaved([]);
    setProblem(null);
    const attempt = () => clearFinished(map);
    void attempt().then(result => { if (result === "failed") setProblem({ text: Y.recordedNotCleared, retry: attempt }); });
    // The steps have gone, so the page is much shorter: take the adult to the top of the card, where it says so.
    toTop();
  }
  async function calendar(day: string) {
    try {
      setNote(fileMessage(await downloadCalendarReminder(day, "review"),
        fuller ? Y.calendar.done : "Calendar file ready. It says only “Household review”, and nothing was sent anywhere.",
        "Could not prepare a calendar file in this browser."));
    } catch { setNote("Could not prepare a calendar file in this browser."); }
  }
  const nextLine = `Check-in recorded. The next one is on ${formatDay(state.dueOn)}.`;
  const [beforeNumber, afterNumber] = Y.danger.split("999");

  return <section className={`${styles.glass} ${state.due ? styles.tinted : ""}`} aria-labelledby="check-in">
    <h2 tabIndex={-1} id="check-in" className={styles.h2}>{state.due ? (yearly ? Y.due : "Time for your family check-in") : (showSteps ? yearly : yearlyNext && !recorded) ? Y.heading : "Family check-in"}</h2>
    {fuller && <p role="status" className={styles.small} style={{ marginTop: 0 }}>{recorded && `${nextLine}${yearlyNext ? ` ${Y.next}` : ""} ${Y.others}`}</p>}
    {fuller && problem && <p role="alert" className={styles.small}>{problem.text} {problem.retry && clearButton(problem.retry, problem.text)}</p>}
    {!showSteps ? <>
      {ageGroups}
      {!(fuller && recorded) && <p style={{ marginTop: 0 }}>
        {state.last ? `Last done ${formatDay(state.last)}. ` : ""}{yearlyNext ? <>Next one on {formatDay(state.dueOn)}. {Y.next}</>
          : fuller ? <>Next one on {formatDay(state.dueOn)}. {Y.usual}</>
          : <>Next one on {formatDay(state.dueOn)}: fifteen minutes together to keep the plan current.</>}
      </p>}
      {fuller && <p className={`${styles.small} ${styles.noPrint}`}>{Y.calendar.before}</p>}
      <div className={`${styles.row} ${styles.noPrint}`}>
        <button type="button" className={`button button-secondary ${styles.button}`} data-kw-save onClick={() => void calendar(state.dueOn)}>{fuller ? Y.calendar.button : "Add it to your calendar"}</button>
        {!doneToday && <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => { show(true); setAside(false); setFinishedOn(""); setNote(""); }}>{yearlyNext && !yearlyCheckIn(map, today) ? Y.startShorter : "Start one now"}</button>}
      </div>
    </> : <>
      <p style={{ marginTop: 0 }}>{!fuller ? "Fifteen minutes, ideally together. Four steps." : `${yearly ? Y.intro : Y.usual} ${Y.freely}${state.due || (state.last ?? map.madeOn) >= today ? "" : ` ${Y.early}`}`}</p>
      {fuller && <>
        <p>{beforeNumber}<a href="tel:999">999</a>{afterNumber} {Y.told} <Link href="/emergency">{Y.help}</Link></p>
        {ticking && <p className={`${styles.small} ${styles.noPrint}`}>{Y.ticks}</p>}
        {stored.ahead && <p role="status" className={`${styles.small} ${styles.noPrint}`}>{Y.ticksAhead}</p>}
      </>}
      <ol className={styles.week}>
        <li className={styles.task}>
          <h3 className={styles.h3}>1. What’s changed?</h3>
          <p style={{ margin: 0 }}>{fuller ? Y.changed : "A new phone, console, app or AI tool? Someone new to look out for? Update the map first: the plan follows it."}</p>
          {ageGroups}
          <p style={{ margin: 0 }}><a href="#the-map">Go to the map</a></p>
          {done("changed", "What’s changed?")}
        </li>
        <li className={styles.task}>
          <h3 className={styles.h3}>2. Look again at one thing</h3>
          {again.length ? <>
            <p style={{ margin: 0 }}>These are due another look. Pick one.</p>
            <ul className={styles.steps}>{again.map(a => <li key={a.key}>
              {a.link ? <a href={a.link.href}>{a.title}</a> : a.title}
              <ActionState map={map} action={a} today={today} />
            </li>)}</ul>
          </> : <p style={{ margin: 0 }}>{fuller ? (due.length ? Y.withdrawn : Y.nothingDue) : "Nothing is due a recheck. Pick any action from this week instead."}</p>}
          {done("again", "Look again at one thing")}
        </li>
        <li className={styles.task}>
          <h3 className={styles.h3}>3. One practice round</h3>
          <p style={{ margin: 0 }}>Try one made-up message or call together and talk about what gave it away.</p>
          {!withdrawnGuide(PRACTICE, today) ? <p style={{ margin: 0 }}><Link href={PRACTICE}>Open practice</Link></p>
            : fuller && <p style={{ margin: 0 }}>{Y.withdrawn}</p>}
          {done("practice", "One practice round")}
        </li>
        <li className={styles.task}>
          <h3 className={styles.h3}>4. {fuller ? Y.ai.title : "One AI-wise conversation"}</h3>
          <p style={{ margin: 0 }}>{fuller ? Y.ai.text : "Ask what AI tools everyone has used lately, and whether your pact still fits."}</p>
          {fuller && <p style={{ margin: 0 }}>{Y.ai.private}</p>}
          {(kids || !fuller) && (!withdrawnGuide(AI_GUIDE, today) ? <p style={{ margin: 0 }}><Link href={AI_GUIDE}>Review your rules for AI and schoolwork</Link></p>
            : fuller && <p style={{ margin: 0 }}>{Y.withdrawn}</p>)}
          {done("ai", Y.ai.title)}
        </li>
        {extra.map((e, i) => <li key={e.step} className={styles.task}>
          <h3 className={styles.h3}>{i + 5}. {e.title}</h3>
          <p style={{ margin: 0 }}>{e.text}</p>
          <p style={{ margin: 0 }}>{withdrawnGuide(e.href, today) ? Y.withdrawn : e.href.startsWith("#") ? <a href={e.href}>{e.link}</a> : <Link href={e.href}>{e.link}</Link>}</p>
          {done(e.step, e.title)}
        </li>)}
      </ol>
      {asking ? <div role="group" aria-labelledby="check-in-confirm" className={styles.noPrint}>
        <p id="check-in-confirm" tabIndex={-1} style={{ fontWeight: 700 }}>{Y.confirm}</p>
        <div className={styles.actions}>
          <button type="button" className={`button button-primary ${styles.button}`} onClick={() => { setAsking(false); focusOn("check-in-finish"); }}>{Y.keepGoing}</button>
          <button type="button" className={`button button-secondary ${styles.button}`} disabled={busy} onClick={() => finish(true)}>{Y.finishAnyway}</button>
        </div>
      </div> : <div className={`${styles.actions} ${styles.noPrint}`}>
        <button type="button" id="check-in-finish" className={`button button-primary ${styles.button}`} disabled={busy} onClick={() => finish()}>{fuller ? Y.finish : "We’ve done our check-in"}</button>
        {!state.due && <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => { show(false); setAside(true); void saveAside(map, today).then(read); }}>Not now</button>}
        {fuller && (!!stored.ticks || stored.ahead) && !problem?.retry && clearButton(() => clearTicks(stored.raw), Y.notCleared)}
      </div>}
    </>}
    <p role="status" aria-live="polite" className={styles.small} style={{ marginBottom: 0 }}>{note || (!fuller && recorded ? nextLine : "")}</p>
  </section>;
}
