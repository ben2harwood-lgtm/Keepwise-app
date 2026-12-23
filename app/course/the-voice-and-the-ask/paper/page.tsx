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
              <p className={styles.noPrint}>Cut it out and fill it in by hand. Leave the check word off: say it out loud instead.</p>
              <div className={styles.card}>
                <p className={styles.cardRule}>If a message or call asks for money, a code, a password or a picture: pause, and call back on a number we already have.</p>
                <p className={styles.cardRule}>We can check even if someone gets cross.</p>
                <p className={styles.line}>Name ____________________ Number ____________________</p>
                <p className={styles.line}>Name ____________________ Number ____________________</p>
                <p className={styles.line}>Name ____________________ Number ____________________</p>
              </div>
            </section>
        </PaperSession>
      </main>
      <SiteFooter />
    </>
  );
}
