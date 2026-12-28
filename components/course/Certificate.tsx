"use client";

import React, { useId } from "react";
import { COURSE_TITLE } from "../../lib/course/sessions";
import { dayLabel } from "../../lib/course/progress";
import styles from "./CoursePath.module.css";
import { printPage } from "../../lib/files/output";
import { brand } from "../../lib/brand";

/**
 * Wording (Astra round 3): ticks on a device can only show that the family marked the sessions finished, so that is
 * all it says.
 */
export function certificateText(day: string): string {
  return `Our family marked all ten sessions of "${COURSE_TITLE}" finished on ${dayLabel(day)}. It records completion, not a score or a measured skill.`;
}

export function Certificate({ day }: { day: string }) {
  const id = useId();
  return (
    <section className={`kw-glass ${styles.panel}`} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className={`${styles.title} ${styles.screenOnly}`}>
        Your family certificate
      </h2>
      <div className={styles.certificate}>
        <p className={styles.certKicker}>{brand.name} · {COURSE_TITLE}</p>
        <p className={styles.certText}>{certificateText(day)}</p>
      </div>
      <div className={styles.screenOnly}>
        <button type="button" className="button button-primary" data-kw-print onClick={() => void printPage()}>
          Print the certificate
        </button>
      </div>
    </section>
  );
}
