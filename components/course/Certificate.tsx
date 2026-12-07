"use client";

import React, { useId, useState } from "react";
import { COURSE_TITLE } from "../../lib/course/sessions";
import { dayLabel } from "../../lib/course/progress";
import styles from "./CoursePath.module.css";

/** Wording from docs/content/course/session-10-our-family-plan.md. It records completion, never a score. */
export function certificateText(names: string, day: string): string {
  return `This records that ${names} completed "${COURSE_TITLE}" together and agreed their own routines on ${dayLabel(day)}. It records completion, not a score or a measured skill.`;
}

/**
 * The family certificate, made in the browser. The names live only in this component's memory: they are not
 * saved or sent, and they are gone when the page closes.
 */
export function Certificate({ day }: { day: string }) {
  const id = useId();
  const [names, setNames] = useState("");
  const shown = names.trim() || "our family";

  return (
    <section className={`kw-glass ${styles.panel}`} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className={`${styles.title} ${styles.screenOnly}`}>
        Your family certificate
      </h2>
      <div className={styles.screenOnly}>
        <label htmlFor={`${id}-names`} className={styles.label}>
          Your names (first names are enough)
        </label>
        <input
          id={`${id}-names`}
          className={styles.input}
          value={names}
          maxLength={120}
          autoComplete="off"
          onChange={(event) => setNames(event.target.value)}
        />
        <p className={styles.hint}>The names stay on this page. They aren&apos;t saved or sent.</p>
      </div>
      <div className={styles.certificate}>
        <p className={styles.certKicker}>Keepwise · {COURSE_TITLE}</p>
        <p className={styles.certText}>{certificateText(shown, day)}</p>
      </div>
      <div className={styles.screenOnly}>
        <button type="button" className="button button-primary" onClick={() => window.print()}>
          Print the certificate
        </button>
      </div>
    </section>
  );
}
