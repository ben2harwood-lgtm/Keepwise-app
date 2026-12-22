import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { FamilyPact } from "../../components/free-tools/FamilyPact";
import styles from "../../components/free-tools/FreeTools.module.css";

export const metadata: Metadata = {
  title: "Family AI & Trust Pact",
  description:
    "Five minutes, free, no account. Agree your family's rules on AI for homework, chatbots, photos and things that look real but aren't, then print one page for the fridge.",
};

/** /family-pact — signature moment 2 (free, no account, no sales prompt). Nothing typed is stored or sent. */
export default function FamilyPactPage() {
  return (
    <>
      <SiteHeader />
      <main className={`${styles.page} kw-backdrop`}>
        <section className={`${styles.hero} ${styles.screenOnly}`}>
          <div className="narrow">
            <p className={styles.kicker}>Free · 5 minutes · no account</p>
            <h1 className={styles.title}>The Family AI &amp; Trust Pact</h1>
            <p className={styles.lede}>
              Five questions to answer together: AI for homework, chatbots, photos, things that look real but aren&apos;t, and who to go to. You get one page for the fridge, with your child&apos;s words on it.
            </p>
            <ul className={styles.meta} aria-label="About this tool">
              <li>For ages 8 to 18, with an adult</li>
              <li>Nothing saved or sent</li>
              <li>Prints on one page</li>
            </ul>
          </div>
        </section>

        <div className={`narrow ${styles.stack}`}>
          <FamilyPact />

          <section className={styles.screenOnly} aria-labelledby="pact-tips">
            <h2 id="pact-tips" className={styles.panelTitle}>Making it stick</h2>
            <div className={styles.panelBody}>
              <ul>
                <li>Let your child read the questions out and tick the boxes.</li>
                <li>If you disagree on a line, leave it off for now and come back to it.</li>
                <li>Sign it together, and put it where everyone will see it.</li>
              </ul>
              <p>
                Pair it with the <Link href="/code-word">family code word and callback card</Link>. If something has already gone wrong, the <Link href="/emergency">emergency signpost</Link> lists who to contact right now.
              </p>
            </div>
            <p className={styles.source}>Written 6 December 2026. This is general guidance for families, not legal advice. Check your school&apos;s own rules on AI.</p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
