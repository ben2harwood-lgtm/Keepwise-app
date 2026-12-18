import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { FamilyPact } from "../../components/free-tools/FamilyPact";
import { EasyRead, EasyReadLink, FacilitatorNote, RecallPrompt, ReturnHook } from "../../components/free-tools/LearningExtras";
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
            <p className={styles.lede}><EasyReadLink />: shorter lines and bigger type.</p>
            <ul className={styles.meta} aria-label="About this tool">
              <li>For ages 8 to 18, with an adult</li>
              <li>Nothing saved or sent</li>
              <li>Prints on one page</li>
            </ul>
          </div>
        </section>

        <div className={`narrow ${styles.stack}`}>
          <RecallPrompt
            title="Before you start"
            question="Think of one thing you already know about AI, or about photos online. Where did you hear it? Say it out loud to each other."
          />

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

          <ReturnHook
            intro="A month on, read the pact out loud together. Then check each line."
            checks={[
              "If a line doesn't fit any more, then change it together and print a new page.",
              "If someone didn't keep a line, then ask 'What happened?' and 'What would help?'. Nobody is told off.",
              "If something online has worried someone, then they go to the person named on the pact, and you help first.",
              "If the youngest person wants to add a line in their own words, then add it.",
            ]}
          />

          <FacilitatorNote
            ifWrong="There are no wrong answers in a pact. If a line is missing or someone disagrees, leave it off and come back to it. If a child tells you something they did online, say 'Thank you for telling me' before anything else."
            light="Let the youngest person read the questions out and tick the boxes. Use their own words. Stop for a snack if you want to."
            stop="Stop after two or three questions if attention drifts, and print what you have. You can add the rest another day."
          />

          <EasyRead intro="A pact is a promise we make together. Read it out loud.">
            <ul>
              <li>We answer five questions together.</li>
              <li>1. How do we use AI for homework?</li>
              <li>2. What are our limits with chatbots?</li>
              <li>3. What are our rules for photos?</li>
              <li>4. What do we do when something looks real but might not be?</li>
              <li>5. Who do we go to?</li>
              <li>The first line is always: We help first. No blame.</li>
              <li>The youngest person adds one line in their own words.</li>
              <li>We print one page for the fridge.</li>
              <li>Nothing you type is saved. Print before you close the page.</li>
            </ul>
          </EasyRead>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
