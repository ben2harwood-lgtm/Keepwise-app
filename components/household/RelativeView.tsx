"use client";
/**
 * The relative view: a large-type page for an older relative, on screen or printed for the fridge.
 * Nothing here is typed or stored. The code word and phone numbers are never on the page: they write
 * names and numbers on the printout by hand, and the code word stays between the family.
 */
import React, { useEffect, useRef } from "react";
import type { HouseholdMap, Person } from "../../lib/household/state";
import { useViewer } from "./viewer";
import styles from "./household.module.css";

export function RelativeView({ map, person, onClose }: { map: HouseholdMap; person: Person; onClose: () => void }) {
  const { label, phrase, me } = useViewer(map);
  const mine = me(person);
  const top = useRef<HTMLHeadingElement>(null);
  useEffect(() => { top.current?.focus(); }, []);
  const helper = map.people.find((p) => p.id === person.checksWith);
  return <section className={styles.relative} data-relative-view aria-labelledby="relative-title">
    <div className={`${styles.row} ${styles.noPrint}`}>
      <button type="button" className={`button button-secondary ${styles.button}`} onClick={onClose}>Back to the map</button>
      <button type="button" className={`button button-primary ${styles.button}`} onClick={() => window.print()}>Print it</button>
    </div>
    <p className={`${styles.muted} ${styles.noPrint}`}>
      {mine ? "Your large-type view. Keep it on your tablet or print it for the fridge."
        : `Large-type view for ${phrase(person)}. Show it on their tablet or print it for the fridge.`}
      {mine ? helper ? ` On the map, you check with ${phrase(helper)}.` : " On the map, who you check with isn’t decided yet."
        : helper ? ` On your map, they check with ${phrase(helper)}.` : " On your map, who they check with isn’t decided yet."}
      {" "}Write names and numbers on the printout by hand. Nothing here is saved.
    </p>
    <h2 id="relative-title" ref={top} tabIndex={-1} className={styles.relativeTitle}>If a call, text or message feels wrong</h2>
    <ol className={styles.relativeSteps}>
      <li><strong>Stop.</strong> Anyone real will wait while you check.</li>
      <li><strong>Hang up, or don’t reply.</strong> Never share a code or a password, and never move money because someone asks.</li>
      <li><strong>Call back</strong> on a number you already have, not one they give you. Even if they sound right or know our word. Use a different phone if you can, or wait a few minutes before using the same landline.</li>
      <li><strong>Not sure? Ask first.</strong> Call the person below before you do anything. Nobody minds being asked.</li>
    </ol>
    <dl className={styles.relativeNumbers} aria-label="Numbers to write in by hand">
      {["I check with", "Or", "Or"].map((label, i) => <div key={i}><dt>{label}</dt><dd><span className="visually-hidden">Write a name and number here</span></dd></div>)}
    </dl>
    <p className={styles.relativeLine}>Our family word: ask them for it. Never say it first.</p>
    <p className={styles.relativeLine}>Worried about your bank? Call <strong>159</strong>, or the number on the back of your bank card.</p>
    <p className={styles.relativeLine}>Report a scam: Report Fraud on <strong>0300 123 2040</strong>, or Police Scotland on <strong>101</strong> in Scotland.</p>
    <p className={styles.relativeLine}>In danger right now? Call <strong>999</strong>.</p>
    <p className={`${styles.relativeLine} ${styles.muted}`}>{mine ? "" : `For ${label(person)}. `}No one in this family gets told off for checking.</p>
  </section>;
}
