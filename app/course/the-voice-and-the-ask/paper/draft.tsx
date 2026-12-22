import React from "react";
import { courseRoutes } from "../../../../components/course/worked-examples";
import { twoPartRoutes, FIRST_ROUTINE } from "../../../../components/course/two-part";
import type { Metadata } from "next";
import { SiteHeader } from "../../../../components/SiteHeader";
import { SiteFooter } from "../../../../components/SiteFooter";
import { PaperSession } from "../../../../components/course/PaperSession";
import { ROUTES } from "../../../../components/course/session-01";
import { SevenDayPaper } from "../../../../components/course/SevenDayPaper";
import { OPENED, OPENED_YOUNG } from "../../../../components/course/recovery";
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
        <PaperSession number={1} title="The voice and the ask" routes={routes} tells later={<SevenDayPaper number={1} />}>
            <section id="card" className={styles.block} aria-labelledby="card-title">
              <h2 id="card-title" className={styles.h2}>Blank callback card</h2>
              <p>Use pretend contacts only. Leave out real names, numbers and your check word.</p>
              <div className={styles.card}>
                <p className={styles.cardRule}>A secret chat, a meeting, pressure for a private picture or a threat? Stop. Don’t meet, call back, pay or send more. Tell an adult you trust now, even if you already replied or sent something. For help with pressure or threats, see Help now on this sheet or keepwise.uk/emergency.</p>
                <p className={styles.cardRule}>If a message or call asks for money, a code, a password or a picture: pause. Hang up, then check on a trusted number you found separately, from another phone, or after waiting at least 10 to 15 minutes. No answer, or someone else might have that phone? Check face to face or ask another trusted person.</p>
                <p className={styles.cardRule}>We can check even if someone gets cross.</p>
                <p className={styles.cardRule}>Ages 8 to 11: {OPENED_YOUNG}</p>
                <p className={styles.cardRule}>Ages 12 and over: {OPENED}</p>
                <p className={styles.cardRule}>Gift card photo or code sent? Tell a trusted adult now. Contact the card brand straight away, then the shop where you bought it. Keep the card, receipt and messages.</p>
                <p className={styles.cardRule}>Children: shared a sign-in code? Show a grown-up you trust which game, school or app sent it, and get help from that service together. For reporting, see Help now on this sheet or keepwise.uk/emergency.</p>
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
