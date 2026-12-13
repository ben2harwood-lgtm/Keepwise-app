"use client";
import Link from "next/link";
import React, { useState } from "react";
import { downloadCalendarReminder } from "../../features/calendar-reminders/download";
import { AGE_BAND_LABELS } from "../../lib/household/catalogue";
import { CHECK_IN_DAYS, bandsToConfirm, checkInState, rechecks, type Plan } from "../../lib/household/plan";
import { addDays, confirmBand, finishCheckIn, type HouseholdMap, type Person } from "../../lib/household/state";
import { formatDay } from "./parts";
import styles from "./household.module.css";
import { usePageFlags, useViewer } from "./viewer";

/** Signature moment 6: the quarterly family check-in. Fifteen minutes: what changed, a recheck, a practice round, an AI-wise talk. */
export function CheckIn({ map, plan, today, save, onEdit }: {
  map: HouseholdMap; plan: Plan; today: string; save: (next: HouseholdMap) => boolean; onEdit: (id: Person["id"]) => void;
}) {
  const { label } = useViewer(map);
  const { corrections } = usePageFlags();
  const state = checkInState(map, today);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const bands = bandsToConfirm(map, today);
  const again = rechecks(plan);
  const showSteps = state.due || open;

  function calendar(day: string) {
    try { downloadCalendarReminder(day, "review"); setNote("Calendar file ready. It says only “Household review”, and nothing was sent anywhere."); }
    catch { setNote("Could not prepare a calendar file in this browser."); }
  }

  return <section className={`${styles.glass} ${state.due ? styles.tinted : ""}`} aria-labelledby="check-in">
    <h2 id="check-in" className={styles.h2}>{state.due ? "Time for your family check-in" : "Family check-in"}</h2>
    {!showSteps ? <>
      <p style={{ marginTop: 0 }}>
        {state.last ? `Last done ${formatDay(state.last)}. ` : ""}Next one on {formatDay(state.dueOn)}: fifteen minutes together to keep the plan current.
      </p>
      <div className={`${styles.row} ${styles.noPrint}`}>
        <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => calendar(state.dueOn)}>Add it to your calendar</button>
        <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => setOpen(true)}>Start one now</button>
      </div>
    </> : <>
      <p style={{ marginTop: 0 }}>Fifteen minutes, ideally together. Four steps.</p>
      <ol className={styles.week}>
        <li className={styles.task}>
          <h3 className={styles.h3}>1. What’s changed?</h3>
          <p style={{ margin: 0 }}>A new phone, console, app or AI tool? Someone new to look out for? Update the map first: the plan follows it.</p>
          {bands.map((p) => <div key={p.id} className={styles.row}>
            <span className={styles.rowLabel}>Is {label(p)} still age {AGE_BAND_LABELS[p.ageBand!]}?</span>
            <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => save(confirmBand(map, p.id, today))}>Yes, still right</button>
            <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => onEdit(p.id)}>Change it</button>
          </div>)}
          <p style={{ margin: 0 }}><a href="#the-map">Go to the map</a></p>
        </li>
        <li className={styles.task}>
          <h3 className={styles.h3}>2. Look again at one thing</h3>
          {again.length ? <>
            <p style={{ margin: 0 }}>These are due another look. Pick one.</p>
            <ul className={styles.steps}>{again.map((a) => {
              // A withdrawn guide is never linked: say so and point to the correction log instead.
              const gone = a.correction?.action === "withdrawn";
              return <li key={a.key}>{a.link && !gone ? <a href={a.link.href}>{a.title}</a> : a.title}
                {gone ? <> (guide withdrawn: don’t follow the old guide{corrections && <>, <Link href="/trust/corrections">see what changed</Link></>})</>
                  : a.status === "updated" ? (a.correction ? " (guide corrected)" : " (guidance updated)") : ""}</li>;
            })}</ul>
          </> : <p style={{ margin: 0 }}>Nothing is due a recheck. Pick any action from this week instead.</p>}
        </li>
        <li className={styles.task}>
          <h3 className={styles.h3}>3. One practice round</h3>
          <p style={{ margin: 0 }}>Try one made-up message or call together and talk about what gave it away.</p>
          <p style={{ margin: 0 }}><Link href="/library/practice">Open practice</Link></p>
        </li>
        <li className={styles.task}>
          <h3 className={styles.h3}>4. One AI-wise conversation</h3>
          <p style={{ margin: 0 }}>Ask what AI tools everyone has used lately, and whether your pact still fits.</p>
          <p style={{ margin: 0 }}><Link href="/guides/ai-and-schoolwork">Review your rules for AI and schoolwork</Link></p>
        </li>
      </ol>
      <div className={`${styles.actions} ${styles.noPrint}`}>
        <button type="button" className={`button button-primary ${styles.button}`} onClick={() => {
          if (save(finishCheckIn(map, today))) { setOpen(false); setNote(`Check-in recorded. The next one is on ${formatDay(addDays(today, CHECK_IN_DAYS))}.`); }
        }}>We’ve done our check-in</button>
        {!state.due && <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => setOpen(false)}>Not now</button>}
      </div>
    </>}
    <p role="status" aria-live="polite" className={styles.small} style={{ marginBottom: 0 }}>{note}</p>
  </section>;
}
