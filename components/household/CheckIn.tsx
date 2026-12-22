"use client";
import Link from "next/link";
import React, { useEffect, useState, type ReactNode } from "react";
import { downloadCalendarReminder } from "../../features/calendar-reminders/download";
import { AGE_BAND_LABELS, PHONES } from "../../lib/household/catalogue";
import { CHECK_IN_DAYS, bandsToConfirm, checkInState, rechecks, yearlyCheckIn, type Plan } from "../../lib/household/plan";
import { loadTicks, saveTicks, startTicks, TICKS_KEY, type Step, type Ticks } from "../../lib/household/check-in-ticks";
import { approved } from "../../lib/household/copy";
import { addDays, confirmBand, finishCheckIn, type HouseholdMap, type Person } from "../../lib/household/state";
import { YEARLY as Y } from "../../lib/household/yearly-copy";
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

export function CheckIn({ map, plan, today, save, onEdit, onConfirmed }: {
  map: HouseholdMap; plan: Plan; today: string; save: (next: HouseholdMap) => boolean; onEdit: (id: Person["id"]) => void;
  /** After the adult confirms a child's band: leads into that child's rules review (components/household/AgeUp.tsx). */
  onConfirmed?: (id: Person["id"]) => void;
}) {
  const { label } = useViewer(map);
  const state = checkInState(map, today);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const again = rechecks(plan);
  const showSteps = state.due || bandsToConfirm(map, today).length > 0 || open;
  // The yearly steps and the ticks open together, once their wording is approved.
  const fuller = approved("yearly-check-in");
  const yearly = fuller && yearlyCheckIn(map, today);
  // Age groups are confirmed a year after they were set, often the day after this. Ask now, so it isn't a second visit.
  const bands = bandsToConfirm(map, yearly ? addDays(today, CHECK_IN_DAYS) : today);
  const yearlyNext = fuller && yearlyCheckIn(map, state.dueOn);
  const [ticks, setTicks] = useState<Ticks | null>(null);
  const [unsaved, setUnsaved] = useState(false);
  const begun = `${map.madeOn} ${state.last ?? ""}`;
  useEffect(() => {
    if (!fuller) return;
    const load = () => { const saved = loadTicks(map, today); setTicks(saved); setOpen(!!saved?.open); };
    load();
    const onStorage = (event: StorageEvent) => { if (event.key === TICKS_KEY || event.key === null) load(); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
    // The ticks belong to one check-in, so they're read again only when that changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fuller, begun, today]);

  function keep(next: Ticks | null) {
    setTicks(next);
    setUnsaved(!saveTicks(next));
  }
  function tick(step: Step, on: boolean) {
    // Another tab may have ticked something since.
    const now = loadTicks(map, today) ?? ticks ?? startTicks(map, today);
    keep({ ...now, open: true, done: [...now.done.filter(s => s !== step), ...(on ? [step] : [])] });
  }
  const done = (step: Step, title: string): ReactNode => fuller && <label className={`${styles.tick} ${styles.noPrint}`}>
    <input type="checkbox" aria-label={`${Y.done}: ${title}`} checked={ticks?.done.includes(step) ?? false} onChange={event => tick(step, event.target.checked)} />{Y.done}
  </label>;
  const phones = map.people.some(p => p.role === "child" && p.devices.some(d => PHONES.includes(d)));
  const kids = map.people.some(p => p.role === "child");
  const extra: { step: Step; title: string; text: string; href: string; link: string }[] = !yearly ? [] : [
    { step: "plan", ...Y.plan, href: "#whole-plan" },
    ...(phones && servedPath(Y_PHONES) ? [{ step: "phones" as const, ...Y.phones, href: Y_PHONES }] : []),
    ...(kids && servedPath(Y_AGREEMENT) ? [{ step: "agreement" as const, ...Y.agreement, href: Y_AGREEMENT }] : []),
  ];

  async function calendar(day: string) {
    try {
      setNote(fileMessage(await downloadCalendarReminder(day, "review"),
        "Calendar file ready. It says only “Household review”, and nothing was sent anywhere.",
        "Could not prepare a calendar file in this browser."));
    } catch { setNote("Could not prepare a calendar file in this browser."); }
  }

  return <section className={`${styles.glass} ${state.due ? styles.tinted : ""}`} aria-labelledby="check-in">
    <h2 tabIndex={-1} id="check-in" className={styles.h2}>{state.due ? (yearly ? Y.due : "Time for your family check-in") : (showSteps ? yearly : yearlyNext) ? Y.heading : "Family check-in"}</h2>
    {!showSteps ? <>
      <p style={{ marginTop: 0 }}>
        {state.last ? `Last done ${formatDay(state.last)}. ` : ""}{yearlyNext ? <>Next one on {formatDay(state.dueOn)}. {Y.next}</>
          : <>Next one on {formatDay(state.dueOn)}: fifteen minutes together to keep the plan current.</>}
      </p>
      <div className={`${styles.row} ${styles.noPrint}`}>
        <button type="button" className={`button button-secondary ${styles.button}`} data-kw-save onClick={() => void calendar(state.dueOn)}>Add it to your calendar</button>
        <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => { setOpen(true); if (fuller) keep({ ...(ticks ?? startTicks(map, today)), open: true }); }}>Start one now</button>
      </div>
    </> : <>
      <p style={{ marginTop: 0 }}>{yearly ? Y.intro : "Fifteen minutes, ideally together. Four steps."}{fuller && ` ${Y.ticks}`}</p>
      <ol className={styles.week}>
        <li className={styles.task}>
          <h3 className={styles.h3}>1. What’s changed?</h3>
          <p style={{ margin: 0 }}>A new phone, console, app or AI tool? Someone new to look out for? Update the map first: the plan follows it.</p>
          {bands.map((p) => <div key={p.id} className={styles.row}>
            <span className={styles.rowLabel}>Is {label(p)} still age {AGE_BAND_LABELS[p.ageBand!]}?</span>
            <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => { if (save(confirmBand(map, p.id, today))) onConfirmed?.(p.id); }}>Yes, still right</button>
            <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => onEdit(p.id)}>Change it</button>
          </div>)}
          <p style={{ margin: 0 }}><a href="#the-map">Go to the map</a></p>
          {done("changed", "What’s changed?")}
        </li>
        <li className={styles.task}>
          <h3 className={styles.h3}>2. Look again at one thing</h3>
          {again.length ? <>
            <p style={{ margin: 0 }}>These are due another look. Pick one.</p>
            <ul className={styles.steps}>{again.map(a => <li key={a.key}>
              {a.link && !withdrawn(a) ? <a href={a.link.href}>{a.title}</a> : a.title}
              <ActionState map={map} action={a} today={today} />
            </li>)}</ul>
          </> : <p style={{ margin: 0 }}>Nothing is due a recheck. Pick any action from this week instead.</p>}
          {done("again", "Look again at one thing")}
        </li>
        <li className={styles.task}>
          <h3 className={styles.h3}>3. One practice round</h3>
          <p style={{ margin: 0 }}>Try one made-up message or call together and talk about what gave it away.</p>
          <p style={{ margin: 0 }}><Link href="/library/practice">Open practice</Link></p>
          {done("practice", "One practice round")}
        </li>
        <li className={styles.task}>
          <h3 className={styles.h3}>4. One AI-wise conversation</h3>
          <p style={{ margin: 0 }}>Ask what AI tools everyone has used lately, and whether your pact still fits.</p>
          <p style={{ margin: 0 }}><Link href="/guides/ai-and-schoolwork">Review your rules for AI and schoolwork</Link></p>
          {done("ai", "One AI-wise conversation")}
        </li>
        {extra.map((e, i) => <li key={e.step} className={styles.task}>
          <h3 className={styles.h3}>{i + 5}. {e.title}</h3>
          <p style={{ margin: 0 }}>{e.text}</p>
          <p style={{ margin: 0 }}>{e.href.startsWith("#") ? <a href={e.href}>{e.link}</a> : <Link href={e.href}>{e.link}</Link>}</p>
          {done(e.step, e.title)}
        </li>)}
      </ol>
      <div className={`${styles.actions} ${styles.noPrint}`}>
        <button type="button" className={`button button-primary ${styles.button}`} onClick={() => {
          if (save(finishCheckIn(map, today))) { setOpen(false); if (fuller) keep(null); setNote(`Check-in recorded. The next one is on ${formatDay(addDays(today, CHECK_IN_DAYS))}.`); }
        }}>We’ve done our check-in</button>
        {!state.due && <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => { setOpen(false); if (ticks) keep({ ...ticks, open: false }); }}>Not now</button>}
      </div>
    </>}
    <p role="status" aria-live="polite" className={styles.small} style={{ marginBottom: 0 }}>{unsaved ? Y.unsaved : note}</p>
  </section>;
}
