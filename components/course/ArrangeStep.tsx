import React from "react";
import { SORT_ACTIONS, type Option, type Step } from "./types";
import styles from "./SessionPlayer.module.css";

type Arrange = Extract<Step, { kind: "order" | "sort" }>;

/** Once the order or sort is right, the button becomes the next action (`done`), so speech names that instead (Astra round 2, G006). */
export function arrangementSpeech(step: Arrange, draft: string[], done?: string) {
  if (step.kind === "order") {
    const items = draft.length ? draft : step.items;
    return [...(done ? [] : ["Use Up and Down to put the steps in order."]), ...items.map((item, i) => `${i + 1}. ${item}`), done ? `${done}.` : "Check my order."];
  }
  return [
    ...step.messages.map(({ text }, i) => `${text} ${draft[i] ? "Chosen. " + draft[i] : SORT_ACTIONS.join(", ")}.`),
    done ? `${done}.` : "Check my choices.",
  ];
}

export function ArrangeStep({ step, draft, change, feedback, check, onNext, nextLabel = "Continue" }: {
  nextLabel?: string;
  step: Arrange;
  draft: string[];
  change: (draft: string[]) => void;
  feedback?: Option;
  check: (option: Option) => void;
  onNext: () => void;
}) {
  const resolved = feedback?.outcome === "next";
  const items = step.kind === "order" && !draft.length ? step.items : draft;
  const ready = step.kind === "order" || step.messages.every((_, i) => draft[i]);

  function submit() {
    if (resolved) return onNext();
    if (!ready) return;
    if (step.kind === "order") {
      const correct = step.answer.every((item, i) => item === items[i]);
      check({ label: step.title, outcome: correct ? "next" : "stay", feedback: correct ? step.feedback : step.hint });
    } else {
      // A more careful answer is never wrong: checking first or getting help is accepted for any message (Astra CO37, CO47, CO49, CO52, CO55).
      const missed = step.messages.findIndex((m, i) => SORT_ACTIONS.indexOf(draft[i] as typeof m.action) < SORT_ACTIONS.indexOf(m.action));
      check({
        label: step.title, outcome: missed < 0 ? "next" : "stay",
        feedback: missed < 0 ? step.messages.map(m => m.why).join(" ")
          : `Try message ${missed + 1} again. ${step.messages[missed].why}`,
      });
    }
  }

  return (
    <>
      <p className={styles.text}>{step.lead}</p>
      {step.kind === "order" ? (
        <>
          {!resolved && <p className={styles.text}>Use Up and Down to put the steps in order.</p>}
          <ol className={styles.cards} aria-label="Your checking steps">
            {items.map((item, i) => (
              <li key={item} className={styles.card}>
                <span>{i + 1}. {item}</span>
                <div className={styles.tools}>
                  {[-1, 1].map(delta => {
                    const target = i + delta;
                    const label = delta < 0 ? "Up" : "Down";
                    const blocked = target < 0 || target >= items.length;
                    return (
                      <button key={label} type="button" className={styles.option} disabled={resolved}
                        aria-label={`${label}, step ${i + 1} of ${items.length}, ${item}`} aria-disabled={blocked || resolved}
                        onClick={event => {
                          if (blocked) return;
                          const button = event.currentTarget;
                          const next = [...items];
                          [next[i], next[target]] = [next[target], next[i]];
                          change(next);
                          requestAnimationFrame(() => button.focus());
                        }}>{label}</button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ol>
          <div role="status" className="visually-hidden">{draft.join(" ")}</div>
        </>
      ) : (
        <ol className={styles.cards} aria-label="Messages to sort">
          {step.messages.map(({ text }, i) => (
            <li className={styles.card} key={text}>
              <p id={`sort-message-${i}`}>{i + 1}. {text}</p>
              <div className={styles.tools} role="group" aria-labelledby={`sort-message-${i}`}>
                {SORT_ACTIONS.map(action => (
                  <button key={action} type="button" className={styles.option} disabled={resolved}
                    aria-pressed={draft[i] === action} onClick={() => {
                      const next = [...draft];
                      next[i] = action;
                      change(next);
                    }}>{action}</button>
                ))}
              </div>
            </li>
          ))}
        </ol>
      )}
      <div role="status">{feedback && <p className={styles.feedback}>{feedback.feedback}</p>}</div>
      <div data-reply-row className={styles.actions}>
        <button type="button" className="button button-primary" disabled={!ready} onClick={submit}>
          {resolved ? nextLabel : step.kind === "order" ? "Check my order" : "Check my choices"}
        </button>
      </div>
    </>
  );
}
