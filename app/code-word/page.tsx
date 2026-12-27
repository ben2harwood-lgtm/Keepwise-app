import { searchMetadata } from "@/lib/search";
import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { CODE_WORD_SHARE } from "../../lib/launch";
import { servedPath } from "../../lib/release";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { CodeWordBuilder } from "../../components/free-tools/CodeWordBuilder";
import { TryIt } from "../../components/free-tools/TryIt";
import { WhatNext } from "../../components/free-tools/WhatNext";
import styles from "../../components/free-tools/FreeTools.module.css";

export const metadata: Metadata = {
  ...searchMetadata("/code-word"),
  title: "Family code word and callback card",
  description:
    "Five minutes, free, no account. Agree a family code word and a callback rule for calls that sound like someone you love, then print a wallet card and a fridge card.",
};

/**
 * /code-word — signature moment 1 (free, no account).
 * The word never replaces the callback. Nothing typed here is stored or sent (see CodeWordBuilder).
 */
export default function CodeWordPage() {
  return (
    <>
      <SiteHeader />
      <main className={`${styles.page} kw-backdrop`}>
        <section className={`${styles.hero} ${styles.screenOnly}`}>
          <div className="narrow">
            <p className={styles.kicker}>Free · 5 minutes · no account</p>
            <h1 className={styles.title}>A family code word, and the rule that matters more</h1>
            <p className={styles.lede}>
              AI can copy a voice from a short clip. If someone who sounds like your child, parent or partner calls in a panic asking for money, you need a plan you made before that moment. Here&apos;s one you can make together now.
            </p>
            <ul className={styles.meta} aria-label="About this tool">
              <li>{CODE_WORD_SHARE ? "KeepWise uses what you type only to make your printable callback cards." : "We don’t save or receive what you type"}</li>
              <li>Your word stays off the card</li>
              <li>Prints on one page</li>
            </ul>
          </div>
        </section>

        <div className={`narrow ${styles.stack}`}>
          <CodeWordBuilder />

          <section className={`kw-glass ${styles.panel} ${styles.screenOnly}`} aria-labelledby="try-it">
            <div className={styles.panelHead}>
              <span className={styles.stepNumber} aria-hidden="true">5</span>
              <h2 id="try-it" className={styles.panelTitle}>Try it once, together</h2>
            </div>
            <div className={styles.panelBody}>
              <p>Read this out. It&apos;s made up, but it&apos;s built the way real ones are.</p>
              <TryIt
                scenario={
                  <>
                    <p>
                      Your phone rings from a number you don&apos;t know. It&apos;s your son&apos;s voice, upset: &ldquo;It&apos;s me, I&apos;ve lost my phone, I&apos;m on a friend&apos;s. I need £400 for a train home right now. Our word is banjo tractor, OK? I&apos;m really scared.&rdquo;
                    </p>
                  </>
                }
                question="What do you do?"
                options={[
                  { label: "Send the money. He knew our word.", right: false, why: "The word can be overheard, guessed or said under pressure, and he said it before you asked. A request for money is the signal to stop, whatever they know. Hang up and call back on his saved number, then on someone who's with him." },
                  { label: "Keep him talking and ask more questions.", right: false, why: "Questions buy the caller time to build pressure, and a cloned voice can be convincing. Ending the call takes the pressure off: then call back on a number you already have." },
                  { label: "Hang up and ring his saved number, from another phone if you can.", right: true, why: "If anyone is in immediate danger or someone is threatening violence, call 999 now. If you can't reach him, check with the backup person on your card before you send anything. If the landline they rang is your only phone, first ring someone whose voice you know, or wait at least 10 to 15 minutes." },
                ]}
              />
            </div>
          </section>

          <section className={`kw-glass ${styles.panel} ${styles.screenOnly}`} aria-labelledby="teens">
            <h2 id="teens" className={styles.panelTitle}>It works both ways</h2>
            <div className={styles.panelBody}>
              <p>
                Children and teenagers get these too: a text from &ldquo;Mum&rdquo; on a new number, or a voice note from a friend asking for a code that just arrived. The same rule fits every age: stop, hang up, call back on the number you already have. Never share a code that arrives on your phone. Tell an adult you trust.
              </p>
              <p>
                Older relatives may be targeted most. Give them a card, and agree that calling back is never rude. No one in the family gets told off for checking.
              </p>
            </div>
          </section>

          <section className={styles.screenOnly} aria-labelledby="next">
            <h2 id="next" className={styles.panelTitle}>If it has already happened</h2>
            <p className={styles.lede} style={{ fontSize: "var(--kw-text-body)" }}>
              Sent money or shared bank details? If the scammer rang your landline, use another phone, or wait at least 10 to 15 minutes. Call your bank now on the number on your card or statement. Then go to <Link href="/first-hour">the first hour after a scam</Link>.
              {servedPath("/family-pact") && <> Next, try the <Link href="/family-pact">Family AI &amp; Trust Pact</Link>.</>}
            </p>
            <p className={styles.source}>
              Phone numbers checked 6 December 2026 against Stop Scams UK (159), Report Fraud and Police Scotland. This is general guidance, not legal or financial advice.
            </p>
          </section>
          <WhatNext page="/code-word" />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
