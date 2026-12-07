import React from "react";
import type { Metadata } from "next";
import { SiteHeader } from "../../../components/SiteHeader";
import { SiteFooter } from "../../../components/SiteFooter";
import { PrintButton } from "../../../components/free-tools/PrintButton";
import { COURSE_SESSIONS, COURSE_TITLE } from "../../../lib/course/sessions";
import styles from "../../../components/course/PaperSession.module.css";

export const metadata: Metadata = {
  title: `${COURSE_TITLE}: paper record`,
  description: "A printable record to tick off the family course by hand. This page doesn't save course progress.",
};

/** /course/record — the anonymous paper route to completion (Astra round 3). No script, nothing stored. */
export default function CourseRecordPage() {
  return (
    <>
      <SiteHeader />
      <main className={`${styles.page} kw-backdrop`}>
        <div className="narrow">
          <header className={styles.head}>
            <p className={styles.kicker}>Paper record · this page doesn&apos;t save course progress</p>
            <h1 className={styles.title}>Our course record</h1>
            <p className={styles.lede}>
              Print this, tick each session when you finish it, and fill in the last line when all ten are done. No names needed.
            </p>
            <p className={`${styles.lede} ${styles.noPrint}`}>
              If you save it as a PDF or your printer keeps a queue, that copy stays on the device until you delete it.
            </p>
            <div className={styles.noPrint}>
              <PrintButton label="Print the record" />
            </div>
          </header>
          <section className={styles.card} aria-labelledby="record-title">
            <h2 id="record-title" className={styles.h2}>{COURSE_TITLE}</h2>
            <ul className={styles.boxes}>
              {COURSE_SESSIONS.map((s) => (
                <li key={s.id}>
                  Session {s.number}: {s.title}. Finished on ____________
                </li>
              ))}
            </ul>
            <p className={styles.line}>
              Our family marked all ten sessions finished on ____________. It records completion, not a score or a measured skill.
            </p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
