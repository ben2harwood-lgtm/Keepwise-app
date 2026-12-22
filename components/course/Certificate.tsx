"use client";

import React, { useId, useState } from "react";
import { COURSE_TITLE } from "../../lib/course/sessions";
import { dayLabel } from "../../lib/course/progress";
import styles from "./CoursePath.module.css";
import { printPage } from "../../lib/files/output";

/**
 * Wording (Astra round 3): ticks on a device can only show that the family marked the sessions finished, so that is
 * all it says. Names are optional and never part of the claim.
 */
export function certificateText(day: string): string {
  return `Our family marked all ten sessions of "${COURSE_TITLE}" finished on ${dayLabel(day)}. It records completion, not a score or a measured skill.`;
}

/**
 * The family certificate, made in the browser. The names live only in this component's memory: they are not
 * saved or sent, and they are gone when the page closes.
 */
export function Certificate({ day }: { day: string }) {
  const id = useId();
  const [names, setNames] = useState("");
  const family = names.trim();

  return (
    <section className={`kw-glass ${styles.panel}`} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className={`${styles.title} ${styles.screenOnly}`}>
        Your family certificate
      </h2>
      <div className={styles.screenOnly}>
        <label htmlFor={`${id}-names`} className={styles.label}>
          Family names on the certificate (optional; first names are enough)
        </label>
        <input
          id={`${id}-names`}
          className={styles.input}
          value={names}
          maxLength={120}
          autoComplete="off"
          onChange={(event) => setNames(event.target.value)}
        />
        <p className={styles.hint}>
          The names stay on this page. They aren&apos;t saved or sent. If you save the certificate as a PDF or your printer keeps a queue, that copy stays on the device until you delete it, so think about who else uses it.
        </p>
      </div>
      <div className={styles.certificate}>
        <p className={styles.certKicker}>Keepwise · {COURSE_TITLE}</p>
        <p className={styles.certText}>{certificateText(day)}</p>
        {family && <p className={styles.certNames}>{family}</p>}
      </div>
      <div className={styles.screenOnly}>
        <button type="button" className="button button-primary" data-kw-print onClick={() => void printPage()}>
          Print the certificate
        </button>
      </div>
    </section>
  );
}
