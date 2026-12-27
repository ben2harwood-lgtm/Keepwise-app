import Link from "next/link";
import React from "react";
import { notFound } from "next/navigation";
import { requireLibraryAccess } from "../../../../../lib/guard";
import { getMemberSchema } from "../../../../../lib/member/content";
import { MemberFrame } from "../../../../../lib/member/ui";
import { SessionPlayer } from "../../../../../components/course/SessionPlayer";
import { SessionData, summaries } from "../../../../../components/course/SessionData";
import { ActivityDone } from "../../../../../components/academy/AcademyProgress";
import { AdultHelp, DoneNote } from "../../../../../components/academy/AdultHelp";
import { PaperActivity } from "../../../../../components/academy/PaperActivity";
import { SomethingReal } from "../../../../../components/academy/SomethingReal";
import { openPractice, relatedTo } from "../../../../../lib/academy/practice-library";
import { PILLARS, activityRoute, findActivity } from "../../../../../lib/academy/tracks";
import styles from "../../../../../components/academy/academy.module.css";

export const metadata = { title: "Academy activity" };

/** One academy activity: the practice round (Team 8's player; answers in memory only), the mission and the talk. */
export default async function ActivityPage({ params }: { params: Promise<{ track: string; activity: string }> }) {
  await requireLibraryAccess();
  const { track: trackId, activity: activityId } = await params;
  const found = findActivity(trackId, activityId);
  if (!found) notFound();
  const { track, activity } = found;
  const route = activityRoute(track, activity);
  const related = relatedTo(await openPractice(), track.id, activity.id);
  return <MemberFrame title={activity.title}>
    <div className={styles.stack}>
      <p className={styles.small} style={{ margin: 0 }}><a href={`/library/academy/${track.id}`}>{track.name}</a> · {PILLARS[activity.pillar]} · about {activity.minutes} minutes</p>
      {track.id === "adults" && <AdultHelp child />}
      <div className={`${styles.row} ${styles.noPrint}`}>
        <a className={`button button-primary ${styles.button}`} href="#mission">Your mission · {activity.mission.title}</a>
        <span className={styles.small}>
          <a href="/library/academy">Change age track</a>. Changing tracks starts a new round.
          Your answers clear and activities marked done stay ticked.
        </span>
      </div>
      <p className={styles.lede}>{activity.summary}</p>
      <section className={styles.glass} aria-labelledby="adult-title">
        <h2 id="adult-title" className={styles.h2}>{track.id === "adults" ? "Before you start" : "For the adult, before you start"}</h2>
        <ul className={styles.steps}>
          <li><strong>If an answer is wrong, say:</strong> {track.adult.wrong}</li>
          <li><strong>To keep it easy:</strong> {track.adult.easy}</li>
          <li><strong>When to stop:</strong> {track.adult.stop}</li>
        </ul>
        {track.id !== "adults" && <p className={styles.small} style={{ margin: "var(--kw-space-3) 0 0" }}><a href="#if-something-real">If a child tells you about something real</a></p>}
      </section>
      <div id="practice" tabIndex={-1} className={styles.noPrint}>
        <SessionData id="activity-data" routes={[route]} />
        <SessionPlayer sessionId={`academy-${track.id}-${activity.id}`} routes={summaries([route])} paperHref="#on-paper" dataId="activity-data" />
      </div>
      <section id="mission" tabIndex={-1} className={styles.glass} aria-labelledby="mission-title">
        <h2 id="mission-title" className={styles.h2}>Mission: {activity.mission.title}</h2>
        <ol className={styles.steps}>{activity.mission.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
        {activity.mission.link && <p style={{ margin: "var(--kw-space-3) 0 0" }}><a href={activity.mission.link.href}>{activity.mission.link.label}</a></p>}
        <p className={styles.noPrint}><a href="#practice">Try the practice round</a></p>
      </section>
      <section className={styles.glass} aria-labelledby="talk-title">
        <h2 id="talk-title" className={styles.h2}>Talk about it</h2>
        <ul className={styles.steps}>{activity.talk.map((q, i) => <li key={i}>{q}</li>)}</ul>
        <p className={styles.small} style={{ margin: "var(--kw-space-3) 0 0" }}>Anyone can skip a question. Every case here is made up.</p>
        <SomethingReal />
      </section>
      <div className={styles.noPrint}>{track.id === "adults" && <DoneNote />}<ActivityDone baseSchema={getMemberSchema()} track={track.id} activity={activity.id} /></div>
      {related.length > 0 && <section className={`${styles.glass} ${styles.noPrint}`} aria-labelledby="related-title">
        <h2 id="related-title" className={styles.h2}>Keep going</h2>
        <ul className={styles.steps}>{related.map(({ href, title, kind }) => <li key={href}>{kind}: <Link href={href}>{title}</Link></li>)}</ul>
      </section>}
      <PaperActivity title={activity.title} steps={activity.practice} />
    </div>
  </MemberFrame>;
}
