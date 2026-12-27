"use client";
import Link from "next/link";
import React, { useEffect, useRef, useState, type ReactNode } from "react";
import { downloadCalendarReminder } from "../../features/calendar-reminders/download";
import { AGE_BAND_LABELS, PHONES } from "../../lib/household/catalogue";
import { CHECK_IN_DAYS, bandsToConfirm, checkInState, rechecks, withdrawnGuide, yearlyCheckIn, type Plan } from "../../lib/household/plan";
import { clearFinished, clearTicks, heldFor, kidsChanged, loadTicks, phoneKids, saveHeld, settled, tidyTicks, withPending, TICKS_KEY, type Step, type Ticks } from "../../lib/household/check-in-ticks";
import { approved } from "../../lib/household/copy";
import { addDays, confirmBand, finishCheckIn, type HouseholdMap, type Person } from "../../lib/household/state";
import { YEARLY as Y } from "../../lib/household/yearly-copy";
import { MEMBER_CHANGE_EVENT } from "../../lib/member/change-event";
import { servedPath } from "../../lib/release";
import { ActionState, withdrawn } from "./ActionState";
import { formatDay } from "./parts";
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
  map: HouseholdMap; plan: Plan; today: string; save: (next: HouseholdMap) => boolean; onEdit: (id: Person["id"]) => void;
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
  const showSteps = state.due || open || (!fuller && !aside && bandsToConfirm(map, today).length > 0);
  const yearly = fuller && yearlyCheckIn(map, today);
  // Age groups are confirmed a year after they were set, often the day after this. Ask now, so it isn't a second visit.
  const bands = bandsToConfirm(map, yearly && showSteps ? addDays(today, CHECK_IN_DAYS) : today);
  const yearlyNext = fuller && yearlyCheckIn(map, state.dueOn);
  const [shown, setTicks] = useState<Ticks | null>(null);
  const covered = phoneKids(map);
  const ticks = settled(shown, covered);
  // The record as last read, so clearing never deletes one another window has saved since.
  const seen = useRef<string | null>(null);
  // A save that's under way, so a clear pressed straight after a tick waits for it.
  const saving = useRef<Promise<void>>(Promise.resolve());
  // The check-in this page has just finished. A tick still being saved for it is let go without a message.
  const finished = useRef("");
  const [unsaved, setUnsaved] = useState<Step[]>([]);
  // A problem with clearing or saving ticks. `raw` is a record this browser wouldn't delete, to try again.
  const [problem, setProblem] = useState<{ text: string; raw?: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const begun = `${map.madeOn} ${state.last ?? ""}`;
  function read() {
    const { ticks: saved, raw } = loadTicks(map, today);
    const kept = heldFor(map, today);
    seen.current = raw;
    setTicks(withPending(saved, kept.pending, map, today));
    setUnsaved(kept.failed ? Object.keys(kept.pending!.changes) as Step[] : []);
    return saved;
  }
  useEffect(() => {
    if (!fuller) return;
    let gone = false;
    setAsking(false);
    const saved = read();
    setOpen(heldFor(map, today).open ?? !!saved?.open);
    void tidyTicks(map, today).then(raw => { if (raw && !gone) setProblem(now => now ?? { text: Y.notCleared, raw }); });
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
    heldFor(map, today).open = isOpen;
  }
  const toHeading = () => requestAnimationFrame(() => document.getElementById("check-in")?.focus({ preventScroll: true }));
  /** To the top of the card, where its messages are: the button or tick that led to one can be a long way below. */
  const toTop = () => requestAnimationFrame(() => {
    const heading = document.getElementById("check-in");
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start" });
  });
  function keep() { saving.current = store(); }
  async function store() {
    const saved = await saveHeld(map, today);
    if (finished.current === begun) return;
    if (saved.result === "newer") {
      // This window was showing an older check-in. Its change is let go, and the latest plan is shown.
      Object.assign(heldFor(map, today), { pending: null, failed: false });
      setProblem({ text: Y.newer });
      window.dispatchEvent(new Event(MEMBER_CHANGE_EVENT));
      toTop();
    }
    read();
  }
  function tick(step: Step, on: boolean) {
    const kept = heldFor(map, today);
    kept.pending = { day: kept.pending?.day ?? today, changes: { ...kept.pending?.changes, [step]: on },
      kids: step === "phones" || !kept.pending ? covered : kept.pending.kids };
    setTicks(withPending(shown, kept.pending, map, today));
    setAsking(false);
    setProblem(null);
    show(true);
    keep();
  }
  /** Clear the ticks on screen, or try again to delete a record that wouldn't go. */
  async function clear(retry?: string) {
    const { pending } = heldFor(map, today);
    await saving.current;
    const result = await clearTicks(retry ?? seen.current);
    if (result === "failed") setProblem({ text: problem?.raw ? problem.text : Y.notCleared, raw: retry ?? seen.current ?? "" });
    else {
      // A step ticked while this was under way isn't part of what was cleared.
      if (!retry && result === "cleared" && heldFor(map, today).pending === pending) Object.assign(heldFor(map, today), { pending: null, failed: false });
      setProblem(result === "changed" ? { text: Y.changedTicks } : null);
      read();
    }
    // The button that was pressed has gone, so the keyboard goes to the card's heading.
    toTop();
  }
  const done = (step: Step, title: string): ReactNode => fuller && <div className={styles.noPrint}>
    <label className={styles.tick}>
      <input type="checkbox" aria-label={`${Y.done}: ${title}`} checked={ticks?.done.includes(step) ?? false} onChange={event => tick(step, event.target.checked)} />{Y.done}
    </label>
    {unsaved.includes(step) && <p role="alert" className={styles.small} style={{ margin: 0 }}>{Y.unsaved}{" "}
      <button type="button" className={`button button-secondary ${styles.button}`} onClick={event => {
        // The button goes once the save works, so the keyboard goes back to the tick.
        event.currentTarget.closest("li")?.querySelector("input")?.focus();
        keep();
      }}>{Y.saveAgain}</button></p>}
    {step === "phones" && kidsChanged(shown, covered) && <p className={styles.small} style={{ margin: 0 }}>{Y.kidsChanged}</p>}
  </div>;
  const phones = map.people.some(p => p.role === "child" && p.devices.some(d => PHONES.includes(d)));
  const kids = map.people.some(p => p.role === "child");
  const extra: { step: Step; title: string; text: string; href: string; link: string }[] = !yearly ? [] : [
    { step: "plan", ...Y.plan, href: "#whole-plan" },
    ...(phones && servedPath(Y_PHONES) ? [{ step: "phones" as const, ...Y.phones, href: Y_PHONES }] : []),
    ...(kids && servedPath(Y_AGREEMENT) ? [{ step: "agreement" as const, ...Y.agreement, href: Y_AGREEMENT }] : []),
  ];

  const steps: Step[] = [...USUAL, ...extra.map(e => e.step)];
  const allTicked = steps.every(step => ticks?.done.includes(step));

  const ageGroups = bands.map((p) => <div key={p.id} className={styles.row} role="group" aria-labelledby={`age-group-${p.id}`}>
    <span id={`age-group-${p.id}`} className={styles.rowLabel}>Is {fuller ? phrase(p) : label(p)} still age {AGE_BAND_LABELS[p.ageBand!]}?</span>
    <button type="button" className={`button button-secondary ${styles.button}`} aria-describedby={`age-group-${p.id}`} onClick={() => { if (save(confirmBand(map, p.id, today))) onConfirmed?.(p.id); }}>Yes, still right</button>
    <button type="button" className={`button button-secondary ${styles.button}`} aria-describedby={`age-group-${p.id}`} onClick={() => onEdit(p.id)}>Change it</button>
  </div>);

  const focusOn = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus());
  function finish(anyway = false) {
    if (fuller && !allTicked && !anyway) {
      setAsking(true);
      return focusOn("check-in-confirm");
    }
    setAsking(false);
    // A device whose date has gone back would lose the check-ins recorded after it (finishCheckIn keeps earlier ones only).
    if (state.last && state.last > today) {
      setNote(fuller ? Y.datedLater : "");
      return toHeading();
    }
    if (!save(finishCheckIn(map, today))) {
      setNote(fuller ? Y.notRecorded : "");
      return toHeading();
    }
    setOpen(false);
    setNote("");
    setFinishedOn(today);
    if (!fuller) return;
    finished.current = begun;
    Object.assign(heldFor(map, today), { pending: null, failed: false, open: false });
    setTicks(null);
    setUnsaved([]);
    setProblem(null);
    void clearFinished(map).then(raw => { if (raw) setProblem({ text: Y.recordedNotCleared, raw }); });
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
  const clearButton = (retry?: string) => <button type="button" className={`button button-secondary ${styles.button} ${styles.noPrint}`} onClick={() => void clear(retry)}>{Y.clear}</button>;
  const [beforeNumber, afterNumber] = Y.danger.split("999");

  return <section className={`${styles.glass} ${state.due ? styles.tinted : ""}`} aria-labelledby="check-in">
    <h2 tabIndex={-1} id="check-in" className={styles.h2}>{state.due ? (yearly ? Y.due : "Time for your family check-in") : (showSteps ? yearly : yearlyNext && !recorded) ? Y.heading : "Family check-in"}</h2>
    {fuller && <p role="status" className={styles.small} style={{ marginTop: 0 }}>{recorded && `${nextLine}${yearlyNext ? ` ${Y.next}` : ""} ${Y.others}`}</p>}
    {fuller && problem && <p role="alert" className={styles.small}>{problem.text} {problem.raw !== undefined && clearButton(problem.raw)}</p>}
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
        {/* Finishing twice on one day would change nothing, and its ticks couldn't be told from the first one's. */}
        {!(fuller && state.last === today) && <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => { show(true); setAside(false); setFinishedOn(""); setNote(""); }}>{yearlyNext && !yearlyCheckIn(map, today) ? Y.startShorter : "Start one now"}</button>}
      </div>
    </> : <>
      <p style={{ marginTop: 0 }}>{!fuller ? "Fifteen minutes, ideally together. Four steps." : `${yearly ? Y.intro : Y.usual} ${Y.freely}${state.due || (state.last ?? map.madeOn) >= today ? "" : ` ${Y.early}`}`}</p>
      {fuller && <>
        <p>{beforeNumber}<a href="tel:999">999</a>{afterNumber} {Y.told} <Link href="/emergency">{Y.help}</Link></p>
        <p className={`${styles.small} ${styles.noPrint}`}>{Y.ticks}</p>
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
          <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => finish(true)}>{Y.finishAnyway}</button>
        </div>
      </div> : <div className={`${styles.actions} ${styles.noPrint}`}>
        <button type="button" id="check-in-finish" className={`button button-primary ${styles.button}`} onClick={() => finish()}>{fuller ? Y.finish : "We’ve done our check-in"}</button>
        {!state.due && <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => { show(false); setAside(true); if (ticks) keep(); }}>Not now</button>}
        {fuller && !!shown && problem?.raw === undefined && clearButton()}
      </div>}
    </>}
    <p role="status" aria-live="polite" className={styles.small} style={{ marginBottom: 0 }}>{note || (!fuller && recorded ? nextLine : "")}</p>
  </section>;
}
