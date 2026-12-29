import React from "react";
import { Dial, Numbers } from "../safety/Dial";
import { PrintOpen } from "./PrintOpen";
import styles from "./academy.module.css";

/** Free lines, open any time. The same list as every KeepWise page that names them. */
export const LINES = [
  "England, for women: 0808 2000 247",
  "England, for anyone, including men: Victim Support, 0808 168 9111",
  "Scotland, for anyone: 0800 027 1234",
  "Wales, for anyone: 0808 80 10 800",
  "Northern Ireland, for anyone aged 18 or over: 0808 802 1414",
];

/**
 * First thing on every page for adults and 17 to 18 year olds: 999, always in view, then the first step for someone who came here because it
 * has already happened. Each question opens on a tap, so the lesson stays close. The abuse advice comes before the
 * bank, because a call or a changed password can alert the other person.
 */
export function AdultHelp({ child, young = false }: { child?: "script" | "link"; young?: boolean }) {
  return <section id="help-now" tabIndex={-1} className={styles.glass} aria-labelledby="help-now-title">
    <h2 id="help-now-title" className={styles.h2}>Need help now?</h2>
    <p style={{ margin: 0 }}><strong>If anyone is in immediate danger or someone is threatening violence, call 999 now.</strong></p>
    <p style={{ margin: "var(--kw-space-3) 0 0" }}>If you’re afraid of someone who may be watching your accounts or phone, open the first question below before you call your bank or change a password.</p>
    {young && <p style={{ margin: "var(--kw-space-3) 0 0" }}>You can stop this activity at any point. You don’t have to tell the person with you why. If you’re under 19, you can call Childline free, any time, on <Dial n="0800 1111" />, or chat at childline.org.uk.</p>}
    <details className={styles.help} data-print-open>
      <summary>Afraid of someone close to you?</summary>
      <p>Could a partner, an ex or someone close to you be watching your accounts or your phone? Changing a password, signing out a device or calling the bank could show them that you know. If you’re afraid of them, get domestic abuse advice first, from a device they can’t check.</p>
      <p>Domestic abuse advice, free, any time</p>
      <ul className={styles.steps}>{LINES.map((line) => <li key={line}><Numbers>{line}</Numbers></li>)}</ul>
    </details>
    <details className={styles.help} data-print-open>
      <summary>Is someone threatening you, or pushing you for money or pictures?</summary>
      <p>Stop replying. Don’t pay, and don’t send anything else. If nobody is in immediate danger and nobody is threatening violence, call the police on 101 now. <a href="/emergency#child-threatened">Get help with threats and blackmail now.</a></p>
      <p><Numbers>In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.</Numbers></p>
    </details>
    <details className={styles.help} data-print-open>
      <summary>Is a scam still happening?</summary>
      <p>Call 999 now if the scammer is there with you, or if someone is coming to collect cash, cards or valuables. If safe, don’t hand anything over. Use a different phone line if you can, because the scammer may still be on the landline. In Scotland, call 999 if the scam is happening right now, even if the scammer isn’t there with you. In England, Wales or Northern Ireland, if the scam is still happening and it isn’t an emergency, call the police on 101.</p>
      <p><Numbers>In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.</Numbers></p>
    </details>
    <details className={styles.help} data-print-open>
      <summary>Already paid, shared bank details or a code, or let someone into your device?</summary>
      <p>Call 999 now if the scammer is there with you, or if someone is coming to collect cash, cards or valuables. If safe, don’t hand anything over. In Scotland, also call 999 if the scam is happening right now, even if the scammer isn’t there with you.</p>
      <p>If you’re afraid of someone who may be watching your accounts, open the first question above before you call your bank. Never wait to call 999.</p>
      <p>If you’re afraid of someone close to you who may be watching, get domestic abuse advice first, from a device they can’t check. Otherwise, if someone can see or control your screen, disconnect that device from the internet now. Turn off Wi-Fi and mobile data and unplug any network cable. Then use a different phone if you can.</p>
      <p>If money or bank details may be at risk, call your bank now. Did a scammer ring you? Hang up. If they rang your landline, use a different phone line. If you can’t, wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Never wait to call 999. Then use the number on your card.</p>
      <p><a href="/first-hour">See the first steps after a scam</a></p>
    </details>
    <details className={styles.help} data-print-open>
      <summary>Lost your phone, or locked out?</summary>
      <p><a href="/guides/hacked-account-or-lost-phone">See what to do about a hacked account or lost phone</a></p>
    </details>
    {child && <details className={styles.help} data-print-open>
      <summary>Worried about a child?</summary>
      <p><a href={child === "script" ? "#if-something-real" : "/emergency"}>See what to say and who to call</a></p>
    </details>}
    <PrintOpen />
  </section>;
}
