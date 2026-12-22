import React from "react";
import { courseRoutes } from "../../../components/course/worked-examples";
import { twoPartRoutes } from "../../../components/course/two-part";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "../../../components/SiteHeader";
import { SiteFooter } from "../../../components/SiteFooter";
import { SessionPlayer } from "../../../components/course/SessionPlayer";
import { Disclosure } from "../../../components/course/Disclosure";
import { HelpVoice } from "../../../components/course/HelpVoice";
import { returnCardsFor } from "../../../components/course/return-cards";
import player from "../../../components/course/SessionPlayer.module.css";
import { mixedReview } from "../../../components/course/mixed-review";
import { SESSION_ROUTES } from "../../../components/course/sessions";
import { SessionData, summaries } from "../../../components/course/SessionData";
import { COURSE_SESSIONS, COURSE_TITLE } from "../../../lib/course/sessions";
import styles from "../../../components/free-tools/FreeTools.module.css";

/** /course/[session] — sessions 2 to 10 of the family course (Team 8). Answers stay in the player's memory. */
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(SESSION_ROUTES).map((session) => ({ session }));
}

function find(id: string) {
  const meta = COURSE_SESSIONS.find((s) => s.id === id);
  const content = SESSION_ROUTES[id];
  return meta && content ? { meta, content } : null;
}

export async function generateMetadata({ params }: { params: Promise<{ session: string }> }): Promise<Metadata> {
  const found = find((await params).session);
  if (!found) return {};
  return {
    title: `${found.meta.title}: session ${found.meta.number} of ${COURSE_TITLE}`,
    description: `Session ${found.meta.number} of 10 of ${COURSE_TITLE}, a family course for ages 8 to 18 with an adult. Choose what to do, then talk it through together.`,
  };
}

export default async function CourseSessionPage({ params }: { params: Promise<{ session: string }> }) {
  const found = find((await params).session);
  if (!found) notFound();
  const { meta, content } = found;
  const routes = twoPartRoutes(courseRoutes(meta.number, content.routes), content.routine);
  return (
    <>
      <SiteHeader />
      <main className={`${styles.page} kw-backdrop app-lesson`}>
        <section className={styles.hero}>
          <div className="narrow">
            <p className={styles.kicker}>
              <Link href="/course" prefetch={false}>{COURSE_TITLE}</Link> · session {meta.number} of 10
            </p>
            <h1 className={styles.title}>{meta.title}</h1>
            <p className={styles.lede}>Let the youngest player choose first. Give them time to decide before you talk it through together.</p>
            <ul className={styles.meta} aria-label="About this session">
              <li>Ages 8 to 18, with an adult</li>
              <li>This exercise doesn&apos;t save or send your answers</li>
            </ul>
          </div>
        </section>
        <div className={`narrow ${styles.stack}`}>
          <SessionData id="session-data" routes={routes} />
          <SessionPlayer key={meta.id} sessionId={meta.id} routes={summaries(routes)}
            paperHref={`/course/${meta.id}/paper`} dataId="session-data" phoneSurface={process.env.NEXT_PUBLIC_COURSE_FULL === "1"}
            review={mixedReview(meta.number)} returnCards={returnCardsFor(meta.id)} />
          <section className={player.panel} aria-labelledby="for-adults">
            <h2 id="for-adults" className={styles.panelTitle}>For the adult running it</h2>
            <div className={styles.panelBody}>
              <p>Every case here is made up. Any of you can skip a step or stop at any time.</p>
              <p>
                <Disclosure numberClass={styles.number} />
              </p>
              <HelpVoice id="help-now" />
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
