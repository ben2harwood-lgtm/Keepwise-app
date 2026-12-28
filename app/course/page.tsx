import { CLEARING_WARNING } from "../../lib/deletion-copies";
import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isStudyBuild } from "../../lib/launch";
import { servedPath } from "../../lib/release";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { CoursePath } from "../../components/course/CoursePath";
import { returnPracticeEnabled } from "../../components/course/return-cards";
import { COURSE_TITLE } from "../../lib/course/sessions";
import styles from "../../components/free-tools/FreeTools.module.css";

export const metadata: Metadata = {
  title: `${COURSE_TITLE}: a family course`,
  description:
    "Ten short sessions to practise together, for ages 8 to 18 with an adult.",
};

/** /course — the family course's progress path (Team 8). Progress is opt-in and kept on the device only. */
export default function CoursePage() {
  if (!servedPath("/course")) notFound();
  return (
    <>
      <SiteHeader />
      <main className={`${styles.page} kw-backdrop`}>
        <section className={`${styles.hero} no-print`}>
          <div className="narrow">
            <p className={styles.kicker}>{isStudyBuild() ? "Family study" : "Family course"} · ages 8 to 18 with an adult</p>
            <h1 className={styles.title}>{COURSE_TITLE}</h1>
            <p className={styles.lede}>
              Practise deciding what to trust with made-up cases and no scores.
            </p>
            <ul className={styles.meta} aria-label="About this course">
              <li>10 sessions · 15 to 30 minutes each</li>
              <li>Progress stays here only if you choose</li>
              <li>Family certificate after all ten</li>
              <li><Link href="/privacy#children">For children · what we keep</Link></li>
            </ul>
          </div>
        </section>
        <div className={`narrow ${styles.stack}`}>
          <CoursePath returnPractice={returnPracticeEnabled()} clearing={CLEARING_WARNING} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
