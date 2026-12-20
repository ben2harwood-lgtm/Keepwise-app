import React from "react";
import { courseRoutes } from "../../../../components/course/worked-examples";
import { twoPartRoutes } from "../../../../components/course/two-part";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "../../../../components/SiteHeader";
import { SiteFooter } from "../../../../components/SiteFooter";
import { PaperSession } from "../../../../components/course/PaperSession";
import { returnCardsFor, sevenDayCardsFor } from "../../../../components/course/return-cards";
import { SEVEN_DAY_INTRO, SEVEN_DAY_KEY } from "../../../../components/course/returns";
import { mixedReview } from "../../../../components/course/mixed-review";
import { SESSION_ROUTES } from "../../../../components/course/sessions";
import { COURSE_SESSIONS } from "../../../../lib/course/sessions";
import styles from "../../../../components/course/PaperSession.module.css";

/** /course/[session]/paper — paper version of sessions 2 to 10 (Team 8). No script needed to read it. */
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(SESSION_ROUTES).map((session) => ({ session }));
}

export async function generateMetadata({ params }: { params: Promise<{ session: string }> }): Promise<Metadata> {
  const id = (await params).session;
  const meta = COURSE_SESSIONS.find((s) => s.id === id);
  return meta ? { title: `${meta.title}: paper version`, description: `Every case from session ${meta.number}, with answers for the adult.` } : {};
}

export default async function CourseSessionPaperPage({ params }: { params: Promise<{ session: string }> }) {
  const id = (await params).session;
  const meta = COURSE_SESSIONS.find((s) => s.id === id);
  const content = SESSION_ROUTES[id];
  if (!meta || !content) notFound();
  const routes = twoPartRoutes(courseRoutes(meta.number, content.routes), content.routine);
  const cards = returnCardsFor(id);
  const later = sevenDayCardsFor(id);
  return (
    <>
      <SiteHeader />
      <main className={`${styles.page} kw-backdrop`}>
        <PaperSession number={meta.number} title={meta.title} routes={routes} review={mixedReview(meta.number)}>
          {later && (
            <details id="seven-days" className={styles.block}>
              <summary className={styles.summary}><h2 className={styles.h2}>Seven days later</h2></summary>
              <p>{SEVEN_DAY_INTRO}</p>
              {later.map(({ message, options, lead }, i) => (
                <section key={message.from} className={styles.card}>
                  <h3 className={styles.h3}>Session {meta.number} · Seven days later · Case {i + 1} · {message.from} (made up)</h3>
                  {lead && <p>{lead}</p>}
                  <p>{message.text}</p>
                  <p>What would you do?</p>
                  <ul className={styles.boxes}>{options.map(o => <li key={o.label}>{o.label}</li>)}</ul>
                </section>
              ))}
              <details className={styles.answers}><summary className={styles.summary}>Answers for the adult · Seven days later</summary>
                <p>{SEVEN_DAY_KEY}</p>
                {later.map(({ message, options }, i) => (
                  <section key={message.from} className={styles.step}>
                    <h3 className={styles.h3}>Case {i + 1} · {message.from}</h3>
                    {options.map(o => <p key={o.label}><strong>{o.label}</strong> · {o.feedback}</p>)}
                  </section>
                ))}
              </details>
            </details>
          )}
          {cards && (
            <details id="return-cards" className={styles.block}>
              <summary className={styles.summary}><h2 className={styles.h2}>Try another message</h2></summary>
              <p>Keep the help sheet with the cards. Pick a different card next time. Read it aloud or silently. The youngest player can point, answer or pass. Adult, open the separate answer key after they choose.</p>
              {cards.map(({ message, options, lead }, i) => (
                <section key={message.from} className={styles.card}>
                  <h3 className={styles.h3}>Session {meta.number} · Card {i + 1} · {message.from} (made up)</h3>
                  {lead && <p>{lead}</p>}
                  <p>{message.text}</p>
                  <p>What would you do?</p>
                  <ul className={styles.boxes}>{options.map(o => <li key={o.label}>{o.label}</li>)}</ul>
                </section>
              ))}
              <details className={styles.answers}><summary className={styles.summary}>Answers for the adult · Another message</summary>
                {cards.map(({ message, options }, i) => (
                  <section key={message.from} className={styles.step}>
                    <h3 className={styles.h3}>Card {i + 1} · {message.from}</h3>
                    {options.map(o => <p key={o.label}><strong>{o.label}</strong> · {o.feedback}</p>)}
                  </section>
                ))}
              </details>
            </details>
          )}
        </PaperSession>
      </main>
      <SiteFooter />
    </>
  );
}
