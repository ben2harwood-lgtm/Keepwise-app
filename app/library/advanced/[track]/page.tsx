import Link from "next/link";
import React from "react";
import { notFound } from "next/navigation";
import { requireLibraryAccess } from "../../../../lib/guard";
import { MemberFrame } from "../../../../lib/member/ui";
import { advancedCopy, tapTarget, advancedLibraryEnabled, findAdvancedTrack } from "../../../../lib/academy/advanced";
import { academyOpens } from "../../../../lib/academy/open.mjs";
import { AdultHelp } from "../../../../components/academy/AdultHelp";
import { ChildHelp } from "../../../../components/academy/ChildHelp";
import styles from "../../../../components/academy/academy.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Advanced library track", robots: { index: false, follow: false } };

/** KW-ADVLIB: one advanced track and its six sessions. Dark (lib/academy/advanced.ts). */
export default async function AdvancedTrackPage({ params }: { params: Promise<{ track: string }> }) {
  if (!advancedLibraryEnabled()) notFound();
  await requireLibraryAccess();
  const track = findAdvancedTrack((await params).track);
  if (!track) notFound();
  return <MemberFrame title={track.name}>
    <div className={styles.stack}>
      {!academyOpens("/library/advanced") && <p className={styles.small} style={{ margin: 0 }}>{advancedCopy.draft}</p>}
      <p className={styles.lede}>{track.how}</p>
      {track.id === "teens" ? <ChildHelp script={false} /> : <AdultHelp />}
      <ol className={styles.list}>{track.sessions.map((s) => <li key={s.id}>
        <article className={`${styles.glass} ${styles.card}`}>
          <span className={styles.tag}>About {s.minutes} minutes, then a family action</span>
          <h2 className={styles.h3}><Link className={styles.cardLink} style={tapTarget} href={`/library/advanced/${track.id}/${s.id}`}>{s.title}</Link></h2>
          <p className={styles.muted} style={{ margin: 0 }}>{s.aim}</p>
        </article>
      </li>)}</ol>
      <p className={styles.small}><Link style={tapTarget} href="/library/advanced">Choose another track</Link></p>
    </div>
  </MemberFrame>;
}
