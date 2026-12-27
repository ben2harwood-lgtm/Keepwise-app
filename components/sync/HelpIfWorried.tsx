"use client";
import React from "react";
import { QUICK_EXIT_LINE } from "../../lib/safety/line-fixes";
import { LEAVE_TO } from "../free-tools/leave";
import { LeavePage } from "../free-tools/LeavePage";
import styles from "./sharing.module.css";

/**
 * One small control, always first on the page, reachable by keyboard. It is the same link as on /emergency, so it works before
 * the scripts load. Until its new line is signed it opens the weather page the old line names, in the apps too.
 */
export function QuickExit() {
  const className = `button button-secondary ${styles.button} ${styles.quickExit}`;
  if (!QUICK_EXIT_LINE.held) return <LeavePage className={className}>Quick exit</LeavePage>;
  return <a className={className} href={LEAVE_TO} rel="noreferrer" onClick={(event) => { event.preventDefault(); window.location.replace(LEAVE_TO); }}>Quick exit</a>;
}

/**
 * Support, behind one discreet control so the headings aren't on screen for someone looking over a shoulder.
 * Numbers checked on 22 Dec 2026 against each service's own page, with a second official source (GOV.UK's
 * "Domestic abuse: how to get help" gives a wrong Wales number, so it is not the source): nationaldahelpline.org.uk,
 * mensadviceline.org.uk, sdafmh.org.uk, gov.wales/live-fear-free/contact-live-fear-free, dsahelpline.org.
 * Safeguarding review (G2) to confirm wording before sharing is switched on for families.
 */
export function HelpIfWorried() {
  return <details className={`${styles.glass} ${styles.details}`}>
    <summary>Support and quick exit</summary>
    <ul className={styles.points}>
      {!QUICK_EXIT_LINE.held && <li>{QUICK_EXIT_LINE.DANGER}</li>}
      <li>If you’re worried about someone you share with, you can talk to a specialist before you change anything here. Leaving or removing someone changes the list they see.</li>
      {QUICK_EXIT_LINE.held ? <>
        <li>National Domestic Abuse Helpline (England): <a href="tel:08082000247">0808 2000 247</a></li>
        <li>Men’s Advice Line: <a href="tel:08088010327">0808 801 0327</a></li>
        <li>Scotland: <a href="tel:08000271234">0800 027 1234</a> · Wales, Live Fear Free: <a href="tel:08088010800">0808 80 10 800</a> · Northern Ireland: <a href="tel:08088021414">0808 802 1414</a></li>
        <li>In danger now: call 999. If you can’t speak, cough or tap, and on a mobile press 55 when asked.</li>
        <li>Calling a number leaves it in your phone’s call log. The Quick exit button at the top of this page opens a weather page at once, but it doesn’t clear your browser history or call log.</li>
      </> : <>
        <li>{QUICK_EXIT_LINE.CALL_LOG} {QUICK_EXIT_LINE.text}</li>
        {QUICK_EXIT_LINE.NUMBERS.map((line) => {
          const [before, number, after] = line.split(/(08\d\d(?: \d+)+)/);
          return <li key={line}>{before}<a href={`tel:${number.replace(/ /g, "")}`}>{number}</a>{after}</li>;
        })}
      </>}
    </ul>
  </details>;
}
