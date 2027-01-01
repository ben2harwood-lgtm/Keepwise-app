"use client";
/**
 * The relative view: a large-type page for an older relative, on screen or printed for the fridge.
 * Only the day of practice is recorded. The code word and phone numbers are never on the page: they write
 * names and numbers on the printout by hand, and the code word stays between the family.
 */
import React, { useEffect, useRef } from "react";
import type { HouseholdMap, Person } from "../../lib/household/state";
import type { PlannedAction } from "../../lib/household/plan";
import { ActionState, CompleteButton } from "./ActionState";
import { formatDay } from "./parts";
import { useViewer } from "./viewer";
import styles from "./household.module.css";
import { printPage } from "../../lib/files/output";
import { urgentLine } from "../../lib/safety/line-fixes";
import { PrintLabel } from "@/components/files/PrintLabel";

export function RelativeView({ map, person, practice, today, save, onClose }: {
  map: HouseholdMap; person: Person; practice: PlannedAction; today: string; save: (map: HouseholdMap) => unknown; onClose: () => void;
}) {
  const { label, phrase, me } = useViewer(map);
  const mine = me(person);
  const top = useRef<HTMLHeadingElement>(null);
  useEffect(() => { top.current?.focus(); }, []);
  const helper = map.people.find((p) => p.id === person.checksWith);
  return <section className={styles.relative} data-relative-view aria-labelledby="relative-title">
    <div className={`${styles.row} ${styles.noPrint}`}>
      <button type="button" className={`button button-secondary ${styles.button}`} onClick={onClose}>Back to the map</button>
      <button type="button" className={`button button-primary ${styles.button}`} data-kw-print onClick={() => void printPage()}><PrintLabel>Print it</PrintLabel></button>
    </div>
    <p className={`${styles.muted} ${styles.noPrint}`}>
      {mine ? "Your large-type view. Keep it on your tablet or print it for the fridge."
        : `Large-type view for ${phrase(person)}. Show it on their tablet or print it for the fridge.`}
      {helper && (mine ? ` On the map, you check with ${phrase(helper)}.` : ` On your map, they check with ${phrase(helper)}.`)}
      {" "}Write names and numbers on the printout by hand. We only record the day you practise.
    </p>
    <p className={styles.relativeLine}><strong>{urgentLine()}</strong> {"In Scotland, call 999 if the scam is happening right now."}</p>
    <h2 id="relative-title" ref={top} tabIndex={-1} className={styles.relativeTitle}>If a call, text or message feels wrong</h2>
    <ol className={styles.relativeSteps}>
      <li><strong>Stop.</strong> Anyone real will wait while you check.</li>
      <li><strong>Hang up, or don’t reply.</strong> Never share a code or a password, and never move money because someone asks.</li>
      {/* Shared words A (SETTLED 29 Dec): the line check before any call back (Astra roll-90 Q01 J01-1). */}
      <li><strong>Check the line first.</strong> Use a different phone line if you can. If you call your bank, a relative or any non-emergency number on the landline they rang, first ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Or wait at least 10 to 15 minutes after hanging up, because the scammer may still be connected. Never wait to call 999.</li>
      <li><strong>Call back on a number you already know.</strong> Ignore any number they give you, even if they sound right or know our word.</li>
      <li><strong>Not sure? Ask first.</strong> Call the person below before you do anything. Nobody minds being asked.</li>
    </ol>
    <div>
      <strong>Callback practice</strong>
      {practice.doneOn && <p className={styles.relativeLine}>Practised together on {formatDay(practice.doneOn)}</p>}
      <ActionState map={map} action={practice} today={today} />
      {practice.status !== "done" && <div className={styles.noPrint}>
        <p>{practice.steps.join(" ")}</p>
        <CompleteButton map={map} action={practice} today={today} save={save} />
      </div>}
    </div>
    <dl className={styles.relativeNumbers} aria-label="Numbers to write in by hand">
      {["I check with", "Or", "Or"].map((label, i) => <div key={i}><dt>{label}</dt><dd>
        {/* On paper the line stays blank for a name and number written by hand. */}
        {i === 0 && (person.checksWith === "unsure" || person.checksWith === "outside") && <span className={styles.noPrint}>
          {person.checksWith === "unsure" ? "Not answered yet" : "Someone outside the household"}</span>}
        <span className="visually-hidden">Write a name and number here</span>
      </dd></div>)}
    </dl>
    <p className={styles.relativeLine}>Our family word: ask them for it. Never say it first.</p>
    <p className={styles.relativeLine}>Worried about your bank? Use a different phone line if you can. Call your bank on the number on your card or statement, or dial 159 yourself.</p>
    <p className={styles.relativeLine}>Report a scam to Report Fraud (formerly Action Fraud) on 0300 123 2040 (England, Wales, NI). In Scotland, report to Police Scotland on 101.</p>
    <p className={`${styles.relativeLine} ${styles.muted}`}>{mine ? "" : `For ${label(person)}. `}No one in this family gets told off for checking.</p>
  </section>;
}
