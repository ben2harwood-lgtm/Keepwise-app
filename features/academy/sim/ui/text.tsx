import React from "react";
import styles from "../../../../components/academy/academy.module.css";
import { Numbers } from "../../../../components/safety/Dial";

/** A story prompt can open with a "Recall first" question and can hold a printed code drawn in block characters. */
export function splitPrompt(prompt: string) {
  const lines = prompt.split("\n");
  const isCode = (line: string) => /^[█░]{21,}$/.test(line);
  const words = lines.filter((line) => !isCode(line)).join(" ").trim();
  const recall = words.match(/^Recall first: ([^?]*\?)\s*(.+)$/s);
  return { recall: recall ? recall[1].charAt(0).toUpperCase() + recall[1].slice(1) : null, story: recall ? recall[2] : words, code: lines.filter(isCode) };
}

/** An ending finishes with an if-then plan to say, or to keep to yourself. */
export function splitEnding(feedback: string) {
  const [result, plan] = feedback.split(" Your plan: ");
  const next = plan?.search(/ (Tell one person|You can keep your practice answer)/) ?? -1;
  return { result, plan: plan && next > 0 ? plan.slice(0, next) : plan ?? null, next: next > 0 ? plan.slice(next + 1) : null };
}

export function Prompt({ id, prompt }: { id?: string; prompt: string }) {
  const { recall, story, code } = splitPrompt(prompt);
  return <div id={id} className={styles.prompt}>
    {recall && <p className={styles.recall}><strong>Think first:</strong> {recall}</p>}
    <p><Numbers>{story}</Numbers></p>
    {code.length > 0 && <svg className={styles.code} viewBox={`-4 -4 ${code[0].length + 8} ${code.length + 8}`} role="img"
      aria-label="A made-up printed code. You can read its words as text in the story." shapeRendering="crispEdges">
      <rect className={styles.codePaper} x="-4" y="-4" width="100%" height="100%" />
      <path className={styles.codeInk} d={code.flatMap((row, y) => [...row].flatMap((cell, x) => cell === "█" ? [`M${x} ${y}h1v1h-1z`] : [])).join("")} />
    </svg>}
  </div>;
}

export function Ending({ id, prompt, feedback }: { id?: string; prompt: string; feedback: string }) {
  const { result, plan, next } = splitEnding(feedback);
  return <div id={id} className={styles.prompt}>
    <p><strong>{prompt}</strong></p>
    <p><Numbers>{result}</Numbers></p>
    {plan && <p className={styles.message}><strong>Your plan:</strong> <Numbers>{plan}</Numbers></p>}
    {next && <p><Numbers>{next}</Numbers></p>}
  </div>;
}
