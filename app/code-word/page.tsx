import { Numbers } from "../../components/safety/Dial";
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
import { BANK, CODE_WORD_FIXES as FIX, CODE_WORD_LANDLINE as LANDLINE, SIGNED_999, codeWordFixesHeld } from "../../lib/free-tools/code-word-fixes";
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
  // Astra B35 and B36 corrections, held until Ben signs them (lib/free-tools/code-word-fixes.ts). Held: the page as before.
  const fixed = !codeWordFixesHeld();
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
              <li>{CODE_WORD_SHARE ? "KeepWise uses what you type only to make your printable callback cards." : fixed ? FIX.PRIVACY : "We don’t save or receive what you type"}</li>
              <li>Your word stays off the card</li>
            </ul>
          </div>
        </section>

        <div className={`narrow ${styles.stack}`}>
          {/* Held, only Ben's signed 999 line shows here (Astra R41 J01-7): the rest waits for his approval. */}
          <section className={`kw-glass ${styles.panel} ${styles.screenOnly}`} aria-labelledby="do-now" data-kw-code-word-now="">
            <h2 id="do-now" className={styles.panelTitle}>{FIX.NOW_TITLE}</h2>
            {fixed ? (
              <div className={styles.panelBody}>
                {/* Shared words SETTLED order: D, then C, then A, then the bank. 999 first, a crime happening now and someone
                    coming to collect included (D; Astra Q03 J01-2). Then the watching question (C, shared words item 1). Then hang
                    up and the landline line (A). Then, before ringing anyone, the bank for money sent or details shared (Q03 J01-3).
                    Then the callback. No 101 before the line check (Astra Q03 J01-1): 101 for reporting (shared words item 3) comes
                    only after the callback, then the network line (B) beside it (Q03 J01-2). */}
                <p className={styles.doFirst}><strong>{FIX.EMERGENCY.now}</strong> {FIX.EMERGENCY.collect}</p>
                <p>{FIX.WATCHING}</p>
                <p>{FIX.ON_A_CALL.now} {LANDLINE}</p>
                <p>{FIX.OTHERWISE} {BANK}</p>
                <p>{FIX.PASSWORD_OR_CODE}</p>
                <p>{FIX.ALREADY.ask} <Link href="/first-hour">{FIX.ALREADY.link}</Link>.</p>
                <p>{FIX.ON_A_CALL.callBack}</p>
                {/* 101 only after the bank and the callback (Astra roll-53 Q02 J01-2; shared words SETTLED order): shared
                    words item 3, with its Scotland exception, then B beside it (Astra Q03 J01-2). */}
                <p><Numbers>{FIX.REPORT}</Numbers></p>
                <p><Numbers>{FIX.NI_NETWORK}</Numbers></p>
              </div>
            ) : (
              <div className={styles.panelBody}>
                <p className={styles.doFirst}><strong>{SIGNED_999}</strong></p>
              </div>
            )}
          </section>
          <CodeWordBuilder fixed={fixed} />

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
                options={fixed ? [
                  // Every answer: the page's 999 sentence first (one 999 list per screen, shared words item 0), then hang up, the
                  // landline line, and only then the callback (Astra R41 J01-8, Q18 J01-1).
                  { label: "Send the money. He knew our word.", right: false, why: `${FIX.EMERGENCY.now} ${FIX.WORD_WHY.lead} ${LANDLINE} ${FIX.WORD_WHY.callBack}` },
                  { label: "Keep him talking and ask more questions.", right: false, why: `${FIX.EMERGENCY.now} ${FIX.KEEP_TALKING.lead} ${LANDLINE} ${FIX.KEEP_TALKING.callBack}` },
                  { label: FIX.RIGHT_LABEL, right: true, why: `${FIX.EMERGENCY.now} ${FIX.RIGHT_WHY} ${LANDLINE} ${FIX.NO_ANSWER}` },
                ] : [
                  { label: "Send the money. He knew our word.", right: false, why: "The word can be overheard, guessed or said under pressure, and he said it before you asked. A request for money is the signal to stop, whatever they know. Hang up and call back on his saved number, then on someone who's with him." },
                  { label: "Keep him talking and ask more questions.", right: false, why: "Questions buy the caller time to build pressure, and a cloned voice can be convincing. Ending the call takes the pressure off: then call back on a number you already have." },
                  // The "two-minute delay" and "a real emergency survives a callback" are gone from both versions (Astra R41 J01-7).
                  // Held: the joined build's answer (Astra A3.52), led by Ben's signed 999 line. Its landline words are the shared
                  // words items 5 and 19 (SAME-FAULT-landline.md, 28 Dec): a different phone line, someone else's voice.
                  // Signed lines only. The line check before ringing back (Astra round-2 CLM-8817) is in the corrected version above.
                  // The line check before ringing back, in the label too (round-2 dashboard words CLM-8817).
                  { label: "Hang up and check the line first. Then ring his saved number.", right: true, why: `${SIGNED_999} ${LANDLINE} If you can't reach him, try another person you trust on a number you already have. If you still can't check, don't send money or share details.` },
                ]}
              />
            </div>
          </section>

          <section className={`kw-glass ${styles.panel} ${styles.screenOnly}`} aria-labelledby="teens">
            <h2 id="teens" className={styles.panelTitle}>It works both ways</h2>
            {fixed ? (
              <div className={styles.panelBody}>
                <p>
                  Children and teenagers get these too: a text from &ldquo;Mum&rdquo; on a new number, or a voice note from a friend asking for a code that just arrived. {FIX.MESSAGE.lead} {LANDLINE} {FIX.MESSAGE.callBack}
                </p>
                <p>{FIX.TELL} {FIX.AFRAID}</p>
                <p><Numbers>{FIX.CHILDLINE}</Numbers></p>
                <p>{FIX.PRACTISE}</p>
              </div>
            ) : (
            <div className={styles.panelBody}>
              <p>
                Children and teenagers get these too: a text from &ldquo;Mum&rdquo; on a new number, or a voice note from a friend asking for a code that just arrived. The same rule fits every age: stop, hang up, call back on the number you already have. Never share a code that arrives on your phone. Tell an adult you trust.
              </p>
              {/* No ranking of who is targeted most, and no promise about being told off (Astra R41 J01-15, J01-12). */}
            </div>
            )}
          </section>

          <section className={styles.screenOnly} aria-labelledby="next">
            <h2 id="next" className={styles.panelTitle}>If it has already happened</h2>
            <p className={styles.lede} style={{ fontSize: "var(--kw-text-body)" }}>
              {fixed
                ? <>Money sent, or details given? Go to <Link href="/first-hour">the first hour after a scam</Link>.</>
                : <>Sent money or shared bank details? Use a different phone line if you can. If you call your bank on the landline they rang, first ring someone else whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Call your bank now on the number on your card or statement. Then go to <Link href="/first-hour">the first hour after a scam</Link>.</>}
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
