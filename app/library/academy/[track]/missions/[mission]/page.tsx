import Link from "next/link";
import { notFound } from "next/navigation";
import React from "react";
import { Numbers } from "../../../../../../components/safety/Dial";
import { HelpFirst } from "../../../../../../components/academy/HelpFirst";
import { BeforeYouStart, OfficialHelp, TalkAboutIt } from "../../../../../../components/academy/ItemNotes";
import styles from "../../../../../../components/academy/academy.module.css";
import { findItem, openPractice } from "../../../../../../lib/academy/practice-library";
import { requireLibraryAccess } from "../../../../../../lib/guard";
import { MemberFrame } from "../../../../../../lib/member/ui";

export const metadata = { title: "Academy mission" };

/** Opens only under an age the item was written for; any other age in the address is a 404. One mission, written to be read aloud or printed. Nothing is ticked off or stored. */
export default async function MissionPage({ params }: { params: Promise<{ track: string; mission: string }> }) {
  await requireLibraryAccess();
  const { track, mission } = await params;
  const item = findItem((await openPractice()).missions, track, mission);
  if (!item) notFound();
  const { steps, expectedOutput, safeStop, privacyBoundary, content } = item.record;
  return <MemberFrame title={item.title}>
    <div className={styles.stack}>
      <p className={styles.small} style={{ margin: 0 }}><Link href="/library/academy/missions">Missions</Link> · {item.who}</p>
      <p className={styles.lede}>{item.summary}</p>
      <HelpFirst track={item.tracks.find((id) => id === track)} />
      <BeforeYouStart item={item} />
      <section className={styles.glass} aria-labelledby="stop-title">
        <h2 id="stop-title" className={styles.h2}>When to stop</h2>
        <p style={{ margin: 0 }}><Numbers>{safeStop}</Numbers></p>
        <h2 className={styles.h2} style={{ marginTop: "var(--kw-space-4)" }}>Keep it private</h2>
        <p style={{ margin: 0 }}>{privacyBoundary}</p>
      </section>
      <section className={styles.glass} aria-labelledby="steps-title">
        <h2 id="steps-title" className={styles.h2}>What to do</h2>
        <ol className={styles.missionSteps}>{steps.map(({ id, instruction, alternative }) => <li key={id}>
          <p className={styles.instruction}><Numbers>{instruction}</Numbers></p>
          {alternative && <p className={styles.message}><strong>Another way:</strong> {alternative}</p>}
        </li>)}</ol>
      </section>
      <section className={styles.glass} aria-labelledby="end-title">
        <h2 id="end-title" className={styles.h2}>What you’ll have at the end</h2>
        <p style={{ margin: 0 }}>{expectedOutput}</p>
      </section>
      <TalkAboutIt item={item} />
      <OfficialHelp routes={content.helpRoutes} />
      <p className={`${styles.small} ${styles.noPrint}`} style={{ margin: 0 }}>You can print this page and do it on paper. KeepWise doesn’t save what you do in a mission. Your browser may remember that you opened this page, and other people may see anything you print or write down.</p>
    </div>
  </MemberFrame>;
}
