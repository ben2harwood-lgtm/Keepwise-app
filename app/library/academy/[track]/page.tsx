import Link from "next/link";
import { FamilyCourseLink } from "../../../../components/academy/FamilyCourseLink";
import React from "react";
import { notFound } from "next/navigation";
import { requireLibraryAccess } from "../../../../lib/guard";
import { getMemberSchema } from "../../../../lib/member/content";
import { MemberFrame } from "../../../../lib/member/ui";
import { ProgressNote } from "../../../../components/academy/DoneNote";
import { HelpFirst } from "../../../../components/academy/HelpFirst";
import { TrackStatus } from "../../../../components/academy/AcademyProgress";
import { openTracks } from "../../../../lib/academy/open-tracks";
import { itemPath, openPractice } from "../../../../lib/academy/practice-library";
import { PILLARS, trackSummary } from "../../../../lib/academy/tracks";
import styles from "../../../../components/academy/academy.module.css";

export const metadata = { title: "Academy track" };

export default async function TrackPage({ params }: { params: Promise<{ track: string }> }) {
  await requireLibraryAccess();
  const id = (await params).track;
  const track = openTracks().find((open) => open.id === id);
  if (!track) notFound();
  const { simulations, missions } = await openPractice();
  // The whole list fits a grown-up. A child sees only what is written for their age.
  const more = [
    { kind: "practice" as const, name: "Practice stories", items: simulations },
    { kind: "missions" as const, name: "Missions", items: missions },
  ].map((group) => ({ ...group, items: group.items.filter(({ tracks }) => tracks.includes(track.id)) })).filter(({ items }) => items.length > 0);
  return <MemberFrame title={`Academy: ${track.name}`}>
    <div className={styles.stack}>
      <p className={styles.lede}>{track.how}</p>
      <HelpFirst track={track.id} script={false} />
      <ProgressNote />
      <TrackStatus baseSchema={getMemberSchema()} track={trackSummary(track)} />
      <ol className={styles.list}>{track.activities.map((a) => <li key={a.id}>
        <article className={`${styles.glass} ${styles.card}`}>
          <span className={styles.tag}>{PILLARS[a.pillar]} · about {a.minutes} minutes</span>
          <h2 className={styles.h3}><Link className={styles.cardLink} href={`/library/academy/${track.id}/${a.id}`}>{a.title}</Link></h2>
          <p className={styles.muted} style={{ margin: 0 }}>{a.summary}</p>
        </article>
      </li>)}</ol>
      {more.map(({ kind, name, items }) => <section key={kind} aria-labelledby={`${kind}-title`}>
        <h2 id={`${kind}-title`} className={styles.h2}>{name}</h2>
        {track.id === "adults"
          ? <p style={{ margin: 0 }}><Link href={`/library/academy/${kind}`}>{kind === "practice" ? "See practice stories" : "See missions to do at home"}</Link></p>
          : <ul className={styles.grid}>{items.map((item) => <li key={item.id}>
            <article className={`${styles.glass} ${styles.card}`}>
              <span className={styles.tag}>{item.who}</span>
              <h3 className={styles.h3}><Link prefetch={false} className={styles.cardLink} href={itemPath(kind, track.id, item.slug)}>{item.title}</Link></h3>
              <p className={styles.muted} style={{ margin: 0 }}>{item.summary}</p>
            </article>
          </li>)}</ul>}
      </section>)}
      <p className={styles.small}><Link href="/library/academy">Choose another age track</Link></p>
      <FamilyCourseLink route={track.course} />
    </div>
  </MemberFrame>;
}
