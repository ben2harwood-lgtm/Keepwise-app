import React from "react";
import { courseRoutes } from "../../../../components/course/worked-examples";
import { twoPartRoutes, FIRST_ROUTINE } from "../../../../components/course/two-part";
import type { Metadata } from "next";
import { SiteHeader } from "../../../../components/SiteHeader";
import { SiteFooter } from "../../../../components/SiteFooter";
import { PaperSession } from "../../../../components/course/PaperSession";
import { ROUTES } from "../../../../components/course/session-01";
import styles from "../../../../components/course/PaperSession.module.css";

export const metadata: Metadata = {
  title: "The voice and the ask: paper version",
  description:
    "The whole family session on paper: every case in all three age routes, answers for the adult, and a blank callback card to fill in by hand.",
};

export default function PaperSessionPage() {
  const routes = twoPartRoutes(courseRoutes(1, ROUTES), FIRST_ROUTINE);
  return (
    <>
      <SiteHeader />
      <main className={`${styles.page} kw-backdrop`}>
        <PaperSession number={1} title="The voice and the ask" routes={routes} tells>
            <section id="card" className={styles.block} aria-labelledby="card-title">
              <h2 id="card-title" className={styles.h2}>Blank callback card</h2>
              <p>Use pretend contacts only. Leave out real names, numbers and your check word.</p>
              <div className={styles.card}>
                <p className={styles.cardRule}>If a message or call asks for money, a code, a password or a picture: pause, and call back on a number we already have.</p>
                <p className={styles.cardRule}>We can check even if someone gets cross.</p>
                <p className={styles.cardRule}>If someone threatens us or pressures us for a photo, we don’t call back, pay or send more. We tell an adult we trust now.</p>
                <p className={styles.cardRule}>Already paid or shared a code? Call the bank or the app’s help now, then report it.</p>
                <p className={styles.line}>Pretend contact ____________________</p>
                <p className={styles.line}>Pretend contact ____________________</p>
                <p className={styles.line}>Pretend contact ____________________</p>
              </div>
            </section>
        </PaperSession>
      </main>
      <SiteFooter />
    </>
  );
}
