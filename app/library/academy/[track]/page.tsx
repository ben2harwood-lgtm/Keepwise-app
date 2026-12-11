import Link from "next/link";
import { shouldServe } from "../../../../lib/launch";
import React from "react";
import { notFound } from "next/navigation";
import { requireLibraryAccess } from "../../../../lib/guard";
import { getMemberSchema } from "../../../../lib/member/content";
import { MemberFrame } from "../../../../lib/member/ui";
import { TrackStatus } from "../../../../components/academy/AcademyProgress";
import { PILLARS, findTrack } from "../../../../lib/academy/tracks";
import styles from "../../../../components/academy/academy.module.css";

export const metadata = { title: "Academy track" };

export default async function TrackPage({ params }: { params: Promise<{ track: string }> }) {
  await requireLibraryAccess();
  // The course is linked only where this deployment serves it (it is off the public launch list until Ben publishes it).
  const course = shouldServe("/course", process.env.LAUNCH_ALL, false, process.env.KEEPWISE_STUDY?.trim() === "1")
    ? <Link href="/course">AI, Fakes &amp; What to Trust</Link> : <>AI, Fakes &amp; What to Trust</>;
  const track = findTrack((await params).track);
  if (!track) notFound();
  return <MemberFrame title={`Academy: ${track.name}`}>
    <div className={styles.stack}>
      <p className={styles.lede}>{track.how}</p>
      <TrackStatus baseSchema={getMemberSchema()} track={track.id} />
      <ol className={styles.list}>{track.activities.map((a) => <li key={a.id}>
        <article className={`${styles.glass} ${styles.card}`}>
          <span className={styles.tag}>{PILLARS[a.pillar]} · about {a.minutes} minutes</span>
          <h2 className={styles.h3}><Link className={styles.cardLink} href={`/library/academy/${track.id}/${a.id}`}>{a.title}</Link></h2>
          <p className={styles.muted} style={{ margin: 0 }}>{a.summary}</p>
        </article>
      </li>)}</ol>
      <p className={styles.small}>Going further on AI and fakes: the family course {course}, {track.id === "adults" ? track.course : `${track.course} route`}. <Link href="/library/academy">All tracks</Link></p>
    </div>
  </MemberFrame>;
}
