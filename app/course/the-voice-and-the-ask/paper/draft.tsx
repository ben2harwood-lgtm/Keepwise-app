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
                <p className={styles.cardRule}><strong>If anyone is in immediate danger or someone is threatening violence, call 999 now.</strong></p>
                <p className={styles.cardRule}>If anyone is in immediate danger or someone is threatening violence, call 999 now. Someone asks for a private picture, a secret chat or a meeting, or threatens you? Stop. Don’t meet them, call back, pay or send more. Tell an adult you trust now, even if you already replied or sent something. If they can’t help, or they’re the person worrying you, tell another adult you trust. For help with pressure or threats, see Help now on this sheet or keepwise.uk/emergency.</p>
                <p className={styles.cardRule}>For other requests for money, a code or a password: pause. If it was a call, hang up. If they rang your landline, use a different phone line. If you can’t, wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. It only counts if they answer and you recognise them. Never wait to call 999. Then check on a trusted number you found separately. If it was a message, check on a trusted number you found separately. No answer, or someone else might have that phone? Check face to face or ask another trusted person.</p>
                <p className={styles.cardRule}>We can check even if someone gets cross.</p>
                <p className={styles.cardRule}>Ages 8 to 11: {OPENED_YOUNG}</p>
                <p className={styles.cardRule}>Ages 12 and over: {OPENED}</p>
                <p className={styles.cardRule}>Gift card photo or code sent? Tell a trusted adult now. Contact the shop or service that sold the gift card straight away, and the card brand if it’s different. Ask whether the card can be stopped. Keep the card and receipt. Don’t save or forward private pictures or videos.</p>
                <p className={styles.cardRule}>Children: shared a game, school or other sign-in code that isn’t for a bank? Show a grown-up you trust which game, school or app sent it, and get help from that service together. For reporting, see Help now on this sheet or keepwise.uk/emergency.</p>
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
