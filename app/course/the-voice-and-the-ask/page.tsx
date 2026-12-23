import React from "react";
import { courseRoutes } from "../../../components/course/worked-examples";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "../../../components/SiteHeader";
import { SiteFooter } from "../../../components/SiteFooter";
import { SessionPlayer } from "../../../components/course/SessionPlayer";
import player from "../../../components/course/SessionPlayer.module.css";
import { ROUTES } from "../../../components/course/session-01";
import { SessionData, summaries } from "../../../components/course/SessionData";
import styles from "../../../components/free-tools/FreeTools.module.css";

export const metadata: Metadata = {
  title: "The voice and the ask: a family session",
  description:
    "Session 1 of AI, Fakes & What to Trust. A 15 to 20 minute session to play together. What would you do if a message sounded like someone you love?",
};

/**
 * /course/the-voice-and-the-ask — free sample of the family course (Team 8).
 * Script of record: docs/content/course/session-01-the-voice-and-the-ask.md. Nothing is stored or sent.
 */
export default function VoiceAndAskPage() {
  const routes = courseRoutes(1, ROUTES);
  return (
    <>
      <SiteHeader />
      <main className={`${styles.page} ${player.sessionOne} kw-backdrop app-lesson`}>
        <header className={`narrow ${player.intro}`}>
          <p className={styles.kicker}>Session 1 of 10 · With an adult</p>
          <h1>The voice and the ask</h1>
          <p>What if a message sounded like someone you love?</p>
        </header>

        <div className={`narrow ${styles.stack}`}>
          <SessionData id="session-data" routes={routes} />
          <SessionPlayer sessionId="the-voice-and-the-ask" routes={summaries(routes)} paperHref="/course/the-voice-and-the-ask/paper" dataId="session-data" />

          <section className={player.panel} aria-labelledby="for-adults">
            <h2 id="for-adults" className={styles.panelTitle}>For the adult running it</h2>
            <div className={styles.panelBody}>
              <p>Every message here is made up. Any of you can skip a case or stop at any time.</p>
              <p>
                If a child tells you about something real, say: &ldquo;Thank you for telling me. We can stop. Let&apos;s find someone who can help.&rdquo; Children can also talk to Childline on <span className={styles.number}>0800 1111</span>. If someone is in danger now, see <Link href="/emergency">what to do now</Link>.
              </p>
              <p>
                This is the first of ten short sessions in AI, Fakes &amp; What to Trust.
              </p>
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
