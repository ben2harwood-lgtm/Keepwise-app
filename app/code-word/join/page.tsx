import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "../../../components/SiteHeader";
import { SiteFooter } from "../../../components/SiteFooter";
import { BlankNumbers, CALLBACK_RULE } from "../../../components/free-tools/CallbackCard";
import styles from "../../../components/free-tools/FreeTools.module.css";
import { CODE_WORD_SHARE } from "../../../lib/launch";

export const metadata: Metadata = {
  title: "Your family callback card",
  robots: { index: false, follow: false },
};

export default function CodeWordJoinPage() {
  // The all-routes QA job visits every page. next.config.mjs forbids it on R0 and R1.
  const allRoutesQA = process.env.LAUNCH_ALL === "1" && !process.env.KEEPWISE_RELEASE;
  if (!CODE_WORD_SHARE && !allRoutesQA) notFound();
  return (
    <>
      <SiteHeader />
      <main className={`${styles.page} kw-backdrop`}>
        <div className={`narrow ${styles.stack}`}>
          <div className={`${styles.hero} ${styles.screenOnly}`}>
            <p className={styles.kicker}>Short version · No account needed</p>
            <h1 className={styles.title}>Your family callback card</h1>
            <p className={styles.lede}>A familiar voice can be copied and a code word can be overheard. Agree how you’ll check before anyone asks for money.</p>
          </div>
          <section className={`${styles.printCard} ${styles.fridgeCard}`}>
            <h2 className={styles.panelTitle}>Our callback rule</h2>
            <p>{CALLBACK_RULE}</p>
            <p>Use a saved number, never one the caller gives you.</p>
            <BlankNumbers />
          </section>
          <section className={styles.screenOnly}>
            <h2 className={styles.panelTitle}>Print the card</h2>
            <div className={styles.panelBody}>
              <p>Choose Print in your browser, then write in names and numbers from your contacts. Leave the word off the card.</p>
            </div>
          </section>
          <section className={styles.screenOnly}>
            <h2 className={styles.panelTitle}>Make your own word with your family</h2>
            <div className={styles.panelBody}>
              <p>Pick two unrelated words together, face to face. Keep them out of messages. Don’t tell a caller the words. If a call worries you, hang up and call back on a number you already trust, even if they know the words.</p>
              <a href="/code-word">Make your own wallet and fridge cards</a>
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
