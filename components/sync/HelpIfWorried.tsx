"use client";
import React from "react";
import { QUICK_EXIT_LINE } from "../../lib/safety/line-fixes";
import { LeavePage } from "../free-tools/LeavePage";
import styles from "./sharing.module.css";

/**
 * One small control, always first on the page, reachable by keyboard. It is the same link as on /emergency, so it works before
 * the scripts load. Once they have, it also clears the screen at once.
 */
export function QuickExit() {
  const className = `button button-secondary ${styles.button} ${styles.quickExit}`;
  return <LeavePage className={className}>Quick exit</LeavePage>;
}

/**
 * Beside Quick exit, in plain sight: it leaves the page but doesn't hide the visit (Astra roll-93 Q03 J01-7). The emergency
 * thread's own sentence, shown once it is signed, like the rest of these lines.
 */
export function QuickExitNote() {
  if (QUICK_EXIT_LINE.held) return null;
  return <p className={styles.small}>{QUICK_EXIT_LINE.text}</p>;
}

/**
 * Support, behind one discreet control so the headings aren't on screen for someone looking over a shoulder.
 * Numbers checked on 22 Dec 2026 against each service's own page, with a second official source (GOV.UK's
 * "Domestic abuse: how to get help" gives a wrong Wales number, so it is not the source): nationaldahelpline.org.uk,
 * mensadviceline.org.uk, sdafmh.org.uk, gov.wales/live-fear-free/contact-live-fear-free, dsahelpline.org.
 * While its words wait for approval it shows nothing, never an older list, and keepwise.uk stays closed (lib/opening-holds.ts).
 */
export function HelpIfWorried() {
  if (QUICK_EXIT_LINE.held) return null;
  return <details className={`${styles.glass} ${styles.details}`}>
    <summary>Support and quick exit</summary>
    <ul className={styles.points}>
      <li>{QUICK_EXIT_LINE.DANGER}</li>
      <li><a href="/emergency#no-voice">{QUICK_EXIT_LINE.NO_VOICE}</a></li>
      <li>If you’re worried about someone you share with, you can talk to a specialist before you change anything here. Leaving or removing someone changes the list they see.</li>
      <li>{QUICK_EXIT_LINE.CALL_LOG} {QUICK_EXIT_LINE.text}</li>
      {[...QUICK_EXIT_LINE.NUMBERS, QUICK_EXIT_LINE.UNDER_19].map((line) => {
        const [before, number, after] = line.split(/(08\d\d(?: \d+)+)/);
        return <li key={line}>{before}<a href={`tel:${number.replace(/ /g, "")}`}>{number}</a>{after}</li>;
      })}
    </ul>
  </details>;
}
