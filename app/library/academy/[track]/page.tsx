import Link from "next/link";
import { FamilyCourseLink } from "../../../../components/academy/FamilyCourseLink";
import React from "react";
import { notFound } from "next/navigation";
import { requireLibraryAccess } from "../../../../lib/guard";
import { getMemberSchema } from "../../../../lib/member/content";
import { MemberFrame } from "../../../../lib/member/ui";
import { TrackStatus } from "../../../../components/academy/AcademyProgress";
import { PILLARS, findTrack, trackSummary } from "../../../../lib/academy/tracks";
import styles from "../../../../components/academy/academy.module.css";

export const metadata = { title: "Academy track" };

export default async function TrackPage({ params }: { params: Promise<{ track: string }> }) {
  await requireLibraryAccess();
  const track = findTrack((await params).track);
  if (!track) notFound();
  return <MemberFrame title={`Academy: ${track.name}`}>
    <div className={styles.stack}>
      <p className={styles.lede}>{track.how}</p>
      <TrackStatus baseSchema={getMemberSchema()} track={trackSummary(track)} />
      <ol className={styles.list}>{track.activities.map((a) => <li key={a.id}>
        <article className={`${styles.glass} ${styles.card}`}>
          <span className={styles.tag}>{PILLARS[a.pillar]} · about {a.minutes} minutes</span>
          <h2 className={styles.h3}><Link className={styles.cardLink} href={`/library/academy/${track.id}/${a.id}`}>{a.title}</Link></h2>
          <p className={styles.muted} style={{ margin: 0 }}>{a.summary}</p>
        </article>
      </li>)}</ol>
      <p className={styles.small}><Link href="/library/academy">Choose another age track</Link></p>
      <FamilyCourseLink route={track.course} />
    </div>
  </MemberFrame>;
}
