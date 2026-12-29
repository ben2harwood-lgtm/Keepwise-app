import React from "react";
import styles from "./sharing.module.css";
import { QUICK_EXIT_LINE } from "../../lib/safety/line-fixes";

/**
 * The shared abuse question (rolling/shared-words.md item 1, word for word, with its numbers), shown before an adult asks to
 * join, starts sharing or invites someone, and before anyone is removed: sharing can be used to watch someone, and a removal
 * shows on the other adult's screen. The emergency thread owns these words; copy them again if that file changes.
 */
export const WATCHED = "Could someone who hurts or controls you be watching this device or your accounts? If you’re afraid of them, don’t change anything yet. Use a device they can’t check and get domestic abuse advice first.";
export const ABUSE_NUMBERS = [
  "England, for women: 0808 2000 247.",
  "England, for anyone, including men: Victim Support, 0808 168 9111.",
  "Scotland, for anyone: 0800 027 1234.",
  "Wales, for anyone: 0808 80 10 800.",
  "Northern Ireland, for anyone aged 18 or over: 0808 802 1414.",
  "If you’re under 19: Childline, 0800 1111.",
] as const;

export function AbuseFirst({ id }: { id: string }) {
  return <div className={styles.abuseFirst} role="note" aria-labelledby={id}>
    <p id={id}><strong>{WATCHED}</strong></p>
    {/* Before the numbers, which open a call: a call can be seen later (Astra roll-93 Q03 J01-7). Shown once signed. */}
    {!QUICK_EXIT_LINE.held && <p>{QUICK_EXIT_LINE.CALL_LOG}</p>}
    <ul className={styles.points}>
      {ABUSE_NUMBERS.map((line) => {
        const [before, number, after] = line.split(/(0[89]\d\d(?: \d+)+)/);
        return <li key={line}>{before}<a href={`tel:${number.replace(/ /g, "")}`}>{number}</a>{after}</li>;
      })}
    </ul>
  </div>;
}
