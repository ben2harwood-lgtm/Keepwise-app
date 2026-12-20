import React from "react";
import { notFound } from "next/navigation";
import { requireLibraryAccess } from "../../../../../lib/guard";
import { MemberFrame } from "../../../../../lib/member/ui";
import { SessionPlayer } from "../../../../../components/course/SessionPlayer";
import { SessionData, summaries } from "../../../../../components/course/SessionData";
import { PaperActivity } from "../../../../../components/academy/PaperActivity";
import { advancedCopy, advancedLibraryEnabled, findAdvancedSession, sessionRoute, sessionSteps } from "../../../../../lib/academy/advanced";
import styles from "../../../../../components/academy/academy.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Advanced library session", robots: { index: false, follow: false } };

/** KW-ADVLIB: one session. Scenario and choice in the course player (answers in memory only), then the family action. */
export default async function AdvancedSessionPage({ params }: { params: Promise<{ track: string; session: string }> }) {
  if (!advancedLibraryEnabled()) notFound();
  await requireLibraryAccess();
  const { track: trackId, session: sessionId } = await params;
  const found = findAdvancedSession(trackId, sessionId);
  if (!found) notFound();
  const { track, session } = found;
  const route = sessionRoute(track, session);
  return <MemberFrame title={session.title}>
    <div className={styles.stack}>
      <p className={styles.small} style={{ margin: 0 }}><a href={`/library/advanced/${track.id}`}>{track.name}</a> · about {session.minutes} minutes</p>
      <p className={styles.small} style={{ margin: 0 }}>{advancedCopy.draft}</p>
      <p className={styles.lede}>{session.summary}</p>
      <div id="practice" tabIndex={-1} className={styles.noPrint}>
        <SessionData id="advanced-data" routes={[route]} />
        <SessionPlayer sessionId={`advanced-${track.id}-${session.id}`} routes={summaries([route])} paperHref="#on-paper" dataId="advanced-data" />
      </div>
      <section id="action" tabIndex={-1} className={styles.glass} aria-labelledby="action-title">
        <h2 id="action-title" className={styles.h2}>{session.action.title}</h2>
        <ol className={styles.steps}>{session.action.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      </section>
      <section className={styles.glass} aria-labelledby="talk-title">
        <h2 id="talk-title" className={styles.h2}>Talk about it</h2>
        <ul className={styles.steps}>{session.talk.map((q, i) => <li key={i}>{q}</li>)}</ul>
        <p className={styles.small} style={{ margin: "var(--kw-space-3) 0 0" }}>{advancedCopy.talk}</p>
      </section>
      <p className={styles.small}>{advancedCopy.answers}</p>
      <PaperActivity title={session.title} steps={sessionSteps(session)} />
    </div>
  </MemberFrame>;
}
