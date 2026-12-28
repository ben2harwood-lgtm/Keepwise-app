import Link from "next/link";
import { FamilyCourseLink } from "../../../components/academy/FamilyCourseLink";
import React from "react";
import { requireLibraryAccess } from "../../../lib/guard";
import { getMemberSchema } from "../../../lib/member/content";
import { MemberFrame } from "../../../lib/member/ui";
import { AcademyStatus } from "../../../components/academy/AcademyProgress";
import { ProgressNote } from "../../../components/academy/DoneNote";
import { HelpFirst } from "../../../components/academy/HelpFirst";
import { advancedTracks } from "../../../lib/academy/advanced";
import { openTracks } from "../../../lib/academy/open-tracks";
import { openPractice } from "../../../lib/academy/practice-library";
import { trackSummary } from "../../../lib/academy/tracks";
import styles from "../../../components/academy/academy.module.css";

export const metadata = { title: "Academy" };

/** Academy age tracks (Team 11): one track per age band, plus adults. */
export default async function AcademyPage() {
  await requireLibraryAccess();
  const tracks = openTracks();
  const longer = advancedTracks();
  const { simulations, missions } = await openPractice();
  return <MemberFrame title="Academy">
    <div className={styles.stack}>
      <p className={styles.lede}>Pick your age to find a mission to try together at home.</p>
      <HelpFirst script={false} />
      <ul className={styles.grid}>{tracks.map((track) => <li key={track.id}>
        <article className={`${styles.glass} ${styles.card}`}>
          <h2 className={styles.h3}><Link className={styles.cardLink} href={`/library/academy/${track.id}`}>{track.name}</Link></h2>
          <p className={styles.small} style={{ margin: 0 }}>{track.how}</p>
          <p style={{ margin: 0 }}>First mission · {track.activities[0].mission.title}</p>
        </article>
      </li>)}</ul>
      {(simulations.length > 0 || missions.length > 0 || longer.length > 0) && <section aria-labelledby="more-title">
        <h2 id="more-title" className={styles.h2}>More to try</h2>
        <ul className={styles.grid}>
          {simulations.length > 0 && <li><article className={`${styles.glass} ${styles.card}`}>
            <h3 className={styles.h3}><Link className={styles.cardLink} href="/library/academy/practice">Practice stories</Link></h3>
            <p style={{ margin: 0 }}>Choose what to do in a made-up story and see what happens.</p>
          </article></li>}
          {missions.length > 0 && <li><article className={`${styles.glass} ${styles.card}`}>
            <h3 className={styles.h3}><Link className={styles.cardLink} href="/library/academy/missions">Missions</Link></h3>
            <p style={{ margin: 0 }}>Small jobs to try together at home.</p>
          </article></li>}
          {longer.map((track) => <li key={track.id}><article className={`${styles.glass} ${styles.card}`}>
            <h3 className={styles.h3}><Link className={styles.cardLink} href={`/library/advanced/${track.id}`}>{track.name}</Link></h3>
            <p style={{ margin: 0 }}>{track.how}</p>
          </article></li>)}
        </ul>
      </section>}
      <ProgressNote />
      <AcademyStatus baseSchema={getMemberSchema()} tracks={tracks.map(trackSummary)} />
      <FamilyCourseLink />
      <p className={styles.small}>Every case is made up.</p>
    </div>
  </MemberFrame>;
}
