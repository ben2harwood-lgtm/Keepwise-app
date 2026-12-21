import React from "react";
import { SEVEN_DAY_CASES } from "./seven-day";
import { SEVEN_DAY_INTRO, sevenDayEnabled } from "./returns";
import { PrintLater } from "./PrintSession";
import styles from "./PaperSession.module.css";
import { madeUpLabel } from "./types";

/**
 * The reserved seven-day case (Astra advice review round 6, addendum 2). Hidden from the day-one print and printed
 * on its own adult page. Shown only with the full course on. Nothing is stored.
 */
export function SevenDayPaper({ number }: { number: number }) {
  const entry = SEVEN_DAY_CASES[number];
  if (!sevenDayEnabled() || !entry) return null;
  const { card, key } = entry;
  return (
    <>
    <div className={styles.noPrint}>
      <h2 className={styles.h2}>Seven days later</h2>
      <PrintLater />
    </div>
    <details id="seven-days" className={`${styles.block} ${styles.later}`}>
      <summary className={styles.summary}>Seven days later: the question (open it next week)</summary>
      <p>{SEVEN_DAY_INTRO}</p>
      <section className={styles.card}>
        <h3 className={styles.h3}>Session {number} · Seven days later · {madeUpLabel(card.message.from)}</h3>
        {card.lead && <p>{card.lead}</p>}
        <p>{card.message.text}</p>
        <p>What would you do?</p>
        <ul className={styles.boxes}>{card.options.map(o => <li key={o.label}>{o.label}</li>)}</ul>
      </section>
      <details className={styles.answers}><summary className={styles.summary}>Answers for the adult · Seven days later</summary>
        <p>{key}</p>
        {card.options.map(o => <p key={o.label}><strong>{o.label}</strong> · {o.repair ? `${o.repair} ` : ""}{o.feedback}</p>)}
      </details>
    </details>
    </>
  );
}
