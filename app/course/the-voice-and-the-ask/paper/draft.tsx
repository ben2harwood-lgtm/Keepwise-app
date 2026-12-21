import React from "react";
import { courseRoutes } from "../../../../components/course/worked-examples";
import { twoPartRoutes, FIRST_ROUTINE } from "../../../../components/course/two-part";
import type { Metadata } from "next";
import { SiteHeader } from "../../../../components/SiteHeader";
import { SiteFooter } from "../../../../components/SiteFooter";
import { PaperSession } from "../../../../components/course/PaperSession";
import { ROUTES } from "../../../../components/course/session-01";
import { SevenDayPaper } from "../../../../components/course/SevenDayPaper";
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
                <p className={styles.cardRule}>A secret chat, a meeting, pressure for a private picture or a threat? Stop. Don’t meet, call back, pay or send more. Tell an adult you trust now, even if you already replied. Get help with pressure or threats at keepwise.uk/emergency.</p>
                <p className={styles.cardRule}>If a message or call asks for money, a code, a password or a picture: pause. Hang up, then check on a trusted number you found separately, from another phone, or after waiting at least 10 to 15 minutes. No answer, or someone else might have that phone? Check face to face or ask another trusted person.</p>
                <p className={styles.cardRule}>We can check even if someone gets cross.</p>
                <p className={styles.cardRule}>Can someone see or control your screen? Disconnect that device from the internet now and borrow a phone. Sent money, approved a payment, or shared a bank login, bank code or card details? Could they see your bank screen? Call your bank or payment provider now on the number on your card or statement, even if nothing has left the account. Ask them to stop the payment and block any card at risk. Don’t wait for a debit, a scan or an adult.</p>
                <p className={styles.cardRule}>Already acted in another way? Tell a trusted adult now. Gift card photo or code? Contact the card brand now, then the shop where you bought it. Keep the card, receipt and messages. School or work login? Tell their IT team now. Other password or sign-in code? On a different device you trust, open the service yourself. Change the password if you can still sign in, or start its account recovery if you can’t, even if there’s no alert. Only opened a link and entered nothing? Close it and watch for unusual activity.</p>
                <p className={styles.cardRule}>Children: show a grown-up which game, school or app sent the code, and get help from that service together. For reporting, see Help now on this sheet or keepwise.uk/emergency.</p>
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
