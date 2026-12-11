import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { CoursePath } from "../../components/course/CoursePath";
import { COURSE_TITLE } from "../../lib/course/sessions";
import styles from "../../components/free-tools/FreeTools.module.css";

export const metadata: Metadata = {
  title: `${COURSE_TITLE}: a family course`,
  description:
    "Ten short sessions to practise together, for ages 8 to 18 with an adult. Session 1 is a free sample. The full course is planned for February.",
};

/** /course — the family course's progress path (Team 8). Progress is opt-in and kept on the device only. */
export default function CoursePage() {
  return (
    <>
      <SiteHeader />
      <main className={`${styles.page} kw-backdrop`}>
        <section className={`${styles.hero} no-print`}>
          <div className="narrow">
            <p className={styles.kicker}>Family course · ten short sessions · ages 8 to 18 with an adult</p>
            <h1 className={styles.title}>{COURSE_TITLE}</h1>
            <p className={styles.lede}>
              A voice, a photo or a confident answer can be made by AI. Each session practises one habit for deciding what to trust, with made-up cases and no scores. Session 1 is a free sample. The full course is planned for February.
            </p>
            <ul className={styles.meta} aria-label="About this course">
              <li>15 to 30 minutes a session</li>
              <li>Progress kept on your device only if you choose</li>
              <li>A family certificate once all ten sessions are finished</li>
              <li><Link href="/privacy#children">What happens to your information, for children</Link></li>
            </ul>
          </div>
        </section>
        <div className={`narrow ${styles.stack}`}>
          <CoursePath />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
