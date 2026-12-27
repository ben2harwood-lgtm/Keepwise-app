import Link from "next/link";
import React from "react";
import { notFound } from "next/navigation";
import { requireLibraryAccess } from "../../../lib/guard";
import { MemberFrame } from "../../../lib/member/ui";
import { advancedCopy, tapTarget, advancedLibraryEnabled, advancedTracks } from "../../../lib/academy/advanced";
import { academyOpens } from "../../../lib/academy/open.mjs";
import { ChildHelp } from "../../../components/academy/ChildHelp";
import styles from "../../../components/academy/academy.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Advanced library", robots: { index: false, follow: false } };

/** KW-ADVLIB: dark. 404 unless ADVANCED_LIBRARY_PREVIEW=1 on a local development or test server (lib/academy/advanced.ts). */
export default async function AdvancedLibraryPage() {
  if (!advancedLibraryEnabled()) notFound();
  await requireLibraryAccess();
  return <MemberFrame title="Advanced library">
    <div className={styles.stack}>
      {!academyOpens("/library/advanced") && <p className={styles.small} style={{ margin: 0 }}>{advancedCopy.draft}</p>}
      <p className={styles.lede}>{advancedCopy.intro}</p>
      <ChildHelp script={false} />
      <ul className={styles.grid}>{advancedTracks().map((track) => <li key={track.id}>
        <article className={`${styles.glass} ${styles.card}`}>
          <h2 className={styles.h3}><Link className={styles.cardLink} style={tapTarget} href={`/library/advanced/${track.id}`}>{track.name}</Link></h2>
          <p className={styles.small} style={{ margin: 0 }}>{track.who}</p>
          <p style={{ margin: 0 }}>{track.how}</p>
        </article>
      </li>)}</ul>
      <p className={styles.small}>{advancedCopy.answers}</p>
    </div>
  </MemberFrame>;
}
