import React from "react";
import { Dial, Numbers } from "../safety/Dial";
import { LINES } from "./AdultHelp";
import { PrintOpen } from "./PrintOpen";
import styles from "./academy.module.css";

/**
 * First thing on every page a child or teenager can open: 999, always in view, then who a child can tell, including when
 * the adult beside them is the worry. Nobody is asked to say who that is. The rest opens on a tap.
 */
export function ChildHelp({ younger = false, script = true }: { younger?: boolean; script?: boolean }) {
  return <section id="help-now" tabIndex={-1} className={styles.glass} aria-labelledby="help-now-title">
    <h2 id="help-now-title" className={styles.h2}>Need help now?</h2>
    <p style={{ margin: 0 }}><strong>If anyone is in immediate danger or someone is threatening violence, call 999 now.</strong></p>
    {younger
      ? <>
        <p style={{ margin: "var(--kw-space-3) 0 0" }}>Is someone badly hurt, or might someone hurt you or another person now? You can ring 999 yourself.</p>
        <p style={{ margin: "var(--kw-space-3) 0 0" }}>You don’t have to answer the practice questions out loud. If something has happened or you’re worried, stop here. Don’t tell anyone you’re afraid of, even if they’re with you. Tell a grown-up you trust as soon as it’s safe, like a teacher. If they don’t help, tell a different one.</p>
      </>
      : <p style={{ margin: "var(--kw-space-3) 0 0" }}>Has something happened to you, or does something worry you? You can stop here and tell an adult you trust now. If they don’t help, or you’re afraid of someone at home or school, tell a different adult you trust. Don’t tell the person you’re afraid of.</p>}
    <p style={{ margin: "var(--kw-space-3) 0 0" }}>If you’re under 19, you can call Childline free, any time, on <Dial n="0800 1111" />, or chat at childline.org.uk.</p>
    {!younger && <details className={styles.help} data-print-open>
      <summary>Is someone threatening you, or pushing you for money or pictures?</summary>
      <p>If someone is threatening violence, call 999 now. Stop replying. Don’t pay, and don’t send anything else. Tell an adult you trust now. They can help you call the police on 101 about other threats. <a href="/emergency#child-threatened">Get help with threats and blackmail now.</a></p>
      <p><Numbers>In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.</Numbers></p>
    </details>}
    <details className={styles.help} data-print-open>
      <summary>Already paid, sent a code or lost a phone?</summary>
      <p>Don’t wait until the end of this page. Tell an adult you trust now. It’s always right to ask for help.</p>
      <p>Call 999 now if the scammer is there with you, or if someone is coming to collect cash, cards or valuables. If safe, don’t hand anything over. In Scotland, also call 999 if the scam is happening right now, even if the scammer isn’t there with you.</p>
      <p>If you’re afraid of someone who might be watching the account or phone, don’t change anything yet. Tell a different adult you trust when it’s safe, or call Childline free on <Dial n="0800 1111" /> from a phone that person can’t check.</p>
      <p>Otherwise, if money or bank details may be at risk, whoever the account belongs to should call the bank now. If a scammer rang, hang up first, and don’t ring the scammer back. If they rang your landline, use a different phone line. If you can’t, wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Never wait to call 999. Then call the bank on the phone number on the bank card. <a href="/first-hour">See the first steps after a scam</a></p>
      <p>If someone may be in your account, or a phone is missing, <a href="/guides/hacked-account-or-lost-phone">see what to do about a hacked account or lost phone</a>.</p>
    </details>
    <details className={styles.help} data-print-open>
      <summary>For the adult: has a child told you something worrying?</summary>
      <p>Stop and listen now. The activity can wait. <a href={script ? "#if-something-real" : "/emergency"}>See what to say and who to call</a></p>
    </details>
    <details className={styles.help} data-print-open>
      <summary>For the adult: are you afraid of someone close to you?</summary>
      <p>Changing a setting, a password or a shared account could show them that you know. Get domestic abuse advice first, from a device they can’t check. These lines are free, any time.</p>
      <ul className={styles.steps}>{LINES.map((line) => <li key={line}><Numbers>{line}</Numbers></li>)}</ul>
    </details>
    <PrintOpen />
  </section>;
}
