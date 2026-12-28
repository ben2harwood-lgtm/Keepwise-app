import React from "react";
import type { Step } from "../course/types";
import { onPaper } from "../../lib/academy/steps";
import { PrintOpen } from "./PrintOpen";
import { Numbers } from "../safety/Dial";
import styles from "./academy.module.css";

/**
 * The practice round on paper: the same steps as the player, read aloud together, with the answers after.
 * Closed by default so the page stays light while it loads; it opens itself when printed.
 */
export function PaperActivity({ title, steps }: { title: string; steps: readonly Step[] }) {
  const answers = steps.flatMap((step) => step.kind === "choice"
    ? [{ title: step.title, right: step.options.filter((o) => o.outcome === "next") }] : []);
  const others = steps.flatMap((step) => step.kind === "choice"
    ? [{ title: step.title, options: step.options.filter((o) => o.outcome !== "next") }] : []);
  const finish = steps.filter((step) => step.kind === "end");
  return <details id="on-paper" className={styles.glass} data-print-open>
    <summary className={styles.summary}>The practice round on paper</summary>
    <h2 className={styles.h2}>{title}: on paper</h2>
    <ol className={styles.list}>{steps.filter((s) => s.kind !== "end").map((step, i) => <li key={i}>
      <h3 className={styles.h3}>{step.title}</h3>
      {step.kind === "read" && step.body.map((p, j) => <p key={j}><Numbers>{p}</Numbers></p>)}
      {step.kind === "choice" && <>
        {step.lead && <p><Numbers>{step.lead}</Numbers></p>}
        {[...(step.message ? [step.message] : []), ...(step.cards ?? [])].map((m, j) =>
          <blockquote key={j} className={styles.message}><strong>{m.from}</strong>{m.from.endsWith("(made up)") ? "" : " (made up)"}: {m.text}</blockquote>)}
        <ul>{step.options.map((o) => <li key={o.label}><Numbers>{o.label}</Numbers></li>)}</ul>
      </>}
      {step.kind === "say" && <p><Numbers>{step.prompt}</Numbers></p>}
    </li>)}</ol>
    <h3 className={styles.h3}>Answers</h3>
    <ul>{answers.map((a) => <li key={a.title}><strong>{a.title}:</strong> <Numbers>{a.right.map((o) => `“${o.label}”. ${o.feedback}`).join(" Also: ")}</Numbers></li>)}</ul>
    <h3 className={styles.h3}>If you chose something else</h3>
    <p>Read the line for your answer. You can try another one if you like.</p>
    <ul>{others.map((a) => <li key={a.title}><strong>{a.title}:</strong>
      <ul>{a.options.map((o) => <li key={o.label}><Numbers>{`“${o.label}”. ${o.feedback}`}</Numbers></li>)}</ul>
    </li>)}</ul>
    {steps.some((step) => step.kind === "say") && <>
      <h3 className={styles.h3}>Examples for the “say it” step</h3>
      <ul>{steps.flatMap((step) => step.kind === "say" ? step.example : []).map((line) => <li key={line}><Numbers>{line}</Numbers></li>)}</ul>
    </>}
    {finish.map((step) => <React.Fragment key={step.title}>
      <h3 className={styles.h3}>{step.title}</h3>
      {step.kind === "end" && step.body.map(onPaper).filter(Boolean).map((line) => <p key={line}><Numbers>{line}</Numbers></p>)}
    </React.Fragment>)}
    <PrintOpen />
  </details>;
}
