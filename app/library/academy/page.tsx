import Link from "next/link";
import { shouldServe } from "../../../lib/launch";
import React from "react";
import { requireLibraryAccess } from "../../../lib/guard";
import { getMemberSchema } from "../../../lib/member/content";
import { MemberFrame } from "../../../lib/member/ui";
import { AcademyStatus } from "../../../components/academy/AcademyProgress";
import { PILLARS, TRACKS } from "../../../lib/academy/tracks";
import styles from "../../../components/academy/academy.module.css";

export const metadata = { title: "Academy" };

/** Academy age tracks (Team 11): one track per age band, plus adults. */
export default async function AcademyPage() {
  await requireLibraryAccess();
  // The course is linked only where this deployment serves it (it is off the public launch list until Ben publishes it).
  const course = shouldServe("/course", process.env.LAUNCH_ALL, false, process.env.KEEPWISE_STUDY?.trim() === "1")
    ? <Link href="/course">AI, Fakes &amp; What to Trust</Link> : <>AI, Fakes &amp; What to Trust</>;
  return <MemberFrame title="Academy">
    <div className={styles.stack}>
      <p className={styles.lede}>Short practice rounds to do together, a mission to do for real at home, and questions to talk about. One track for each age, and one for adults.</p>
      <AcademyStatus baseSchema={getMemberSchema()} />
      <ul className={styles.grid}>{TRACKS.map((track) => <li key={track.id}>
        <article className={`${styles.glass} ${styles.card}`}>
          <h2 className={styles.h3}><Link className={styles.cardLink} href={`/library/academy/${track.id}`}>{track.name}</Link></h2>
          <p className={styles.small} style={{ margin: 0 }}>{track.how}</p>
          <ul className={`${styles.steps} ${styles.small}`}>{track.activities.map((a) => <li key={a.id}>{a.title}</li>)}</ul>
        </article>
      </li>)}</ul>
      <section className={styles.glass} aria-labelledby="course">
        <h2 id="course" className={styles.h2}>The family course</h2>
        <p style={{ margin: 0 }}>For AI and fakes, the ten-session course {course} goes deeper. Each track says which course route fits that age. The academy covers all three pillars: {Object.values(PILLARS).join(", ")}.</p>
      </section>
      <p className={styles.small}>Every case is made up. Practice answers aren’t saved or sent. If you mark an activity done, that and the day are kept in this browser only.</p>
    </div>
  </MemberFrame>;
}
