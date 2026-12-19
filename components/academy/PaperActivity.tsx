import React from "react";
import type { Step } from "../course/types";
import { PrintOpen } from "./PrintOpen";
import styles from "./academy.module.css";

/**
 * The practice round on paper: the same steps as the player, read aloud together, with the answers after.
 * Closed by default so the page stays light while it loads; it opens itself when printed.
 */
export function PaperActivity({ title, steps }: { title: string; steps: readonly Step[] }) {
  const answers = steps.flatMap((step) => step.kind === "choice"
    ? [{ title: step.title, right: step.options.filter((o) => o.outcome === "next") }] : []);
  return <details id="on-paper" className={styles.glass} data-print-open>
    <summary className={styles.summary}>The practice round on paper</summary>
    <h2 className={styles.h2}>{title}: on paper</h2>
    <ol className={styles.list}>{steps.filter((s) => s.kind !== "end").map((step, i) => <li key={i}>
      <h3 className={styles.h3}>{step.title}</h3>
      {step.kind === "read" && step.body.map((p, j) => <p key={j}>{p}</p>)}
      {step.kind === "choice" && <>
        {step.lead && <p>{step.lead}</p>}
        {[...(step.message ? [step.message] : []), ...(step.cards ?? [])].map((m, j) =>
          <blockquote key={j} className={styles.message}><strong>{m.from}</strong> (made up): {m.text}</blockquote>)}
        <ul>{step.options.map((o) => <li key={o.label}>{o.label}</li>)}</ul>
      </>}
      {step.kind === "say" && <p>{step.prompt}</p>}
    </li>)}</ol>
    <h3 className={styles.h3}>Answers</h3>
    <ul>{answers.map((a) => <li key={a.title}><strong>{a.title}:</strong> {a.right.map((o) => `“${o.label}”. ${o.feedback}`).join(" Also: ")}</li>)}</ul>
    <PrintOpen />
  </details>;
}
