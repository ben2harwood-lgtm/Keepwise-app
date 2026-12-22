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
import { EasyRead, EasyReadLink, FacilitatorNote, RecallPrompt, ReturnHook } from "../../components/free-tools/LearningExtras";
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
            <p className={styles.lede}><EasyReadLink />: shorter lines and bigger type.</p>
            <ul className={styles.meta} aria-label="About this tool">
              <li>{CODE_WORD_SHARE ? "KeepWise uses what you type only to make your printable callback cards." : "Nothing saved or sent"}</li>
              <li>Your word stays off the card</li>
              <li>Prints on one page</li>
            </ul>
          </div>
        </section>

        <div className={`narrow ${styles.stack}`}>
          <RecallPrompt
            title="Before you start"
            question="A voice you know rings in a panic and asks for money. What is your first move? Say it out loud, then check."
            answer="Hang up. Use a different phone if you can. Call your bank on the number on your card or statement, or dial 159 yourself. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to the scammer. If you don't know what to do yet, that's fine. The next steps show you."
          />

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
                      Your phone rings from a number you don&apos;t know. It&apos;s your son&apos;s voice, upset: &ldquo;It&apos;s me, I&apos;ve lost my phone, I&apos;m on a friend&apos;s. I need £400 for a train home right now. Our word is kettle zebra, OK? I&apos;m really scared.&rdquo;
                    </p>
                  </>
                }
                question="What do you do?"
                options={[
                  { label: "Send the money. He knew our word.", right: false, why: "The word can be overheard, guessed or said under pressure, and he said it before you asked. A request for money is the signal to stop, whatever they know. Hang up and call back on his saved number, then on someone who's with him." },
                  { label: "Keep him talking and ask more questions.", right: false, why: "Questions buy the caller time to build pressure, and a cloned voice can be convincing. Ending the call takes the pressure off: then call back on a number you already have." },
                  { label: "Say you'll call straight back, hang up, and ring his saved number.", right: true, why: "If it's really him, a two-minute delay costs nothing. If you can't reach him, call the backup person on your card. A real emergency survives a callback. A scam usually doesn't." },
                ]}
              />
            </div>
          </section>

          <section className={`kw-glass ${styles.panel} ${styles.screenOnly}`} aria-labelledby="teens">
            <h2 id="teens" className={styles.panelTitle}>It works both ways</h2>
            <div className={styles.panelBody}>
              <p>
                Children and teenagers get these too: a text from &ldquo;Mum&rdquo; on a new number, or a voice note from a friend asking for a code that just arrived. The same rule fits every age: stop, hang up, call back on the number you already have.
              </p>
              <p>
                Older relatives may be targeted most. Give them a card, and agree that calling back is never rude. No one in the family gets told off for checking.
              </p>
            </div>
          </section>

          <section className={styles.screenOnly} aria-labelledby="next">
            <h2 id="next" className={styles.panelTitle}>If it has already happened</h2>
            <p className={styles.lede} style={{ fontSize: "var(--kw-text-body)" }}>
              Money sent, or details given? Go to <Link href="/first-hour">the first hour after a scam</Link>.
              {servedPath("/family-pact") && <> Next, try the <Link href="/family-pact">Family AI &amp; Trust Pact</Link>.</>}
            </p>
            <p className={styles.source}>
              Phone numbers checked 6 December 2026 against Stop Scams UK (159), Report Fraud and Police Scotland. This is general guidance, not legal or financial advice.
            </p>
          </section>

          <ReturnHook
            intro="A month on, ask the family these questions. It takes two minutes and nobody is tested."
            checks={[
              "If someone can't find their card, then print it again and put it somewhere they will see it.",
              "If a number on the card has changed, then fix it on the card today.",
              "If anyone had a call or message that felt odd, then talk about it with no telling-off, and say what you each did.",
              "If the made-up call above is too easy now, then ask each person to make up a new one for the others.",
            ]}
          />

          <FacilitatorNote
            ifWrong="If someone picks 'send the money', say: 'Lots of people would. These calls are built to hurry us.' Read the reason together, then try again."
            light="Use a silly made-up family for the practice call. Keep it to five minutes, with a biscuit if that helps."
            stop="Stop when anyone is tired or worried. You can finish another day. If a real call has already happened, go to the first hour page."
          />

          <EasyRead intro="Short lines. One idea each. Read them out loud together.">
            <ul>
              <li>A voice on the phone can be copied.</li>
              <li>A code word can be overheard.</li>
              <li>So we have one rule that matters more.</li>
              <li>If a call asks for money in a rush: stop.</li>
              <li>Hang up.</li>
              <li>Use a different phone if you can. Call your bank on the number on your card or statement, or dial 159 yourself.</li>
              <li>If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to the scammer.</li>
              <li>Pick two odd words together, face to face.</li>
              <li>Do not write the words down. Do not text them.</li>
              <li>Pick one or two back-up people for your card.</li>
              <li>Checking is never rude.</li>
              <li>Nobody gets told off for checking.</li>
            </ul>
          </EasyRead>
          <WhatNext page="/code-word" />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
