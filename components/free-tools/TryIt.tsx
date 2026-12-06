"use client";
import React, { useId, useState } from "react";
import styles from "./FreeTools.module.css";

export type TryItOption = { label: string; right: boolean; why: string };

/**
 * A single unseen-case rehearsal: read a fictional situation, choose, then see why.
 * Nothing is recorded or sent; the choice lives only in this component's memory.
 */
export function TryIt({ scenario, question, options }: { scenario: React.ReactNode; question: string; options: TryItOption[] }) {
  const name = useId();
  const [picked, setPicked] = useState<number | null>(null);
  const choice = picked === null ? null : options[picked];
  return (
    <div>
      <div className={styles.callout}>{scenario}</div>
      <fieldset className={styles.fieldset} style={{ marginTop: "var(--kw-space-4)" }}>
        <legend className={styles.legend}>{question}</legend>
        <div className={styles.choices}>
          {options.map((option, index) => (
            <label key={option.label} className={styles.choice}>
              <input type="radio" name={name} checked={picked === index} onChange={() => setPicked(index)} />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div aria-live="polite">
        {choice && (
          <div className={styles.feedback}>
            <p>
              <strong>{choice.right ? "Yes, that's the routine." : "Not quite."}</strong>
            </p>
            <p>{choice.why}</p>
          </div>
        )}
      </div>
    </div>
  );
}
