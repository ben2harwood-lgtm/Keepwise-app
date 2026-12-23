import Link from "next/link";
import { FamilyCourseLink } from "../../../components/academy/FamilyCourseLink";
import React from "react";
import { requireLibraryAccess } from "../../../lib/guard";
import { getMemberSchema } from "../../../lib/member/content";
import { MemberFrame } from "../../../lib/member/ui";
import { AcademyStatus } from "../../../components/academy/AcademyProgress";
import { TRACKS, trackSummary } from "../../../lib/academy/tracks";
import styles from "../../../components/academy/academy.module.css";

export const metadata = { title: "Academy" };

/** Academy age tracks (Team 11): one track per age band, plus adults. */
export default async function AcademyPage() {
  await requireLibraryAccess();
  return <MemberFrame title="Academy">
    <div className={styles.stack}>
      <p className={styles.lede}>Pick your age to find a mission to try together at home.</p>
      <ul className={styles.grid}>{TRACKS.map((track) => <li key={track.id}>
        <article className={`${styles.glass} ${styles.card}`}>
          <h2 className={styles.h3}><Link className={styles.cardLink} href={`/library/academy/${track.id}`}>{track.name}</Link></h2>
          <p className={styles.small} style={{ margin: 0 }}>{track.how}</p>
          <p style={{ margin: 0 }}>First mission · {track.activities[0].mission.title}</p>
        </article>
      </li>)}</ul>
      <AcademyStatus baseSchema={getMemberSchema()} tracks={TRACKS.map(trackSummary)} />
      <FamilyCourseLink />
      <p className={styles.small}>Every case is made up. Practice answers aren’t saved or sent. If you mark an activity done, that and the day are kept in this browser only.</p>
    </div>
  </MemberFrame>;
}
