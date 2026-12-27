import React from "react";
import styles from "./academy.module.css";

/** Free lines, open any time. The same list as every KeepWise page that names them. */
const LINES = [
  "England, for women: 0808 2000 247",
  "England, for anyone, including men: Victim Support, 0808 168 9111",
  "Scotland, for anyone: 0800 027 1234",
  "Wales, for anyone: 0808 80 10 800",
  "Northern Ireland, for anyone aged 18 or over: 0808 802 1414",
];

/**
 * First thing on every page for adults: 999, then the first step for someone who came here because it has already
 * happened. The abuse advice comes before the bank, because a call or a changed password can alert the other person.
 */
export function AdultHelp({ child = false }: { child?: boolean }) {
  return <section id="help-now" tabIndex={-1} className={styles.glass} aria-labelledby="help-now-title">
    <h2 id="help-now-title" className={styles.h2}>Need help now?</h2>
    <p style={{ margin: 0 }}><strong>If anyone is in immediate danger or someone is threatening violence, call 999 now.</strong></p>
    <ul className={styles.steps} style={{ marginTop: "var(--kw-space-3)" }}>
      <li>
        <strong>Afraid of someone close to you?</strong> Could a partner, an ex or someone close to you be watching your accounts or your phone? Changing a password, signing out a device or calling the bank could show them that you know. If you’re afraid of them, get domestic abuse advice first, from a device they can’t check.
        <details>
          <summary>Domestic abuse advice, free, any time</summary>
          <ul className={styles.steps}>{LINES.map((line) => <li key={line}>{line}</li>)}</ul>
        </details>
      </li>
      <li><strong>Is a scam still happening?</strong> Call 999 if someone is coming to collect cash or a card, and don’t hand anything over. If it’s still happening but nobody is coming, call the police on 101.</li>
      <li><strong>Already paid, or shared bank details or a code?</strong> If money or bank details may be at risk, call your bank now. Did a scammer ring you? Hang up. Use another phone if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Then use the number on your card. <a href="/first-hour">See the first steps after a scam</a>.</li>
      <li><strong>Lost your phone, or locked out?</strong> <a href="/guides/hacked-account-or-lost-phone">See what to do about a hacked account or lost phone</a>.</li>
      {child && <li><strong>Worried about a child?</strong> <a href="#if-something-real">See what to say and who to call</a>.</li>}
    </ul>
  </section>;
}

/** Beside "Mark this activity done": what it saves, before anyone presses it. */
export function DoneNote() {
  return <p className={styles.small} style={{ margin: "0 0 var(--kw-space-2)" }}>You can finish without marking this done. Marking it done saves the activity and the date in this browser, where anyone else using it may see them.</p>;
}
