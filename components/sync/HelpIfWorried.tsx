import React from "react";
import styles from "./sharing.module.css";

/**
 * Shown on every sharing screen. Numbers checked against GOV.UK "Domestic abuse: how to get help" on 7 Dec 2026.
 * Safeguarding review (G2) to confirm wording before sharing is switched on for families.
 */
export function HelpIfWorried() {
  return <section className={styles.glass} aria-labelledby="worried-h">
    <h2 id="worried-h" className={styles.h2}>If you’re worried about someone you share with</h2>
    <ul className={styles.points}>
      <li>Only share the plan with adults you’d trust with your account details. It shows who helps each person get back into their accounts.</li>
      <li>Leaving or removing someone changes the list they see. If that could put you at risk, talk to a specialist first.</li>
      <li>We can’t remove what someone has already seen, or clear traces from a device.</li>
    </ul>
    <h3 className={styles.h3}>Free, confidential help</h3>
    <ul className={styles.points}>
      <li>National Domestic Abuse Helpline (England): <a href="tel:08082000247">0808 2000 247</a></li>
      <li>Men’s Advice Line: <a href="tel:08088010327">0808 801 0327</a></li>
      <li>Scotland: <a href="tel:08000271234">0800 027 1234</a> · Wales, Live Fear Free: <a href="tel:08088010100">0808 80 10 100</a> · Northern Ireland: <a href="tel:08088021414">0808 802 1414</a></li>
      <li>In danger now: call 999. If you can’t speak, cough or tap, and on a mobile press 55 when asked.</li>
    </ul>
  </section>;
}
