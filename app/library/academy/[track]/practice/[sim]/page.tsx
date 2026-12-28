import Link from "next/link";
import { notFound } from "next/navigation";
import React from "react";
import { HelpFirst } from "../../../../../../components/academy/HelpFirst";
import { BeforeYouStart, OfficialHelp, TalkAboutIt } from "../../../../../../components/academy/ItemNotes";
import { PaperSimulation } from "../../../../../../components/academy/PaperSimulation";
import styles from "../../../../../../components/academy/academy.module.css";
import { SimulationPlayer } from "../../../../../../features/academy/sim/ui/player";
import { findItem, forBrowser, openPractice } from "../../../../../../lib/academy/practice-library";
import { requireLibraryAccess } from "../../../../../../lib/guard";
import { MemberFrame } from "../../../../../../lib/member/ui";

export const metadata = { title: "Academy practice story" };

/** Only an adult is offered the story alone: under a child’s age it is always played with someone. */
/** Opens only under an age the item was written for; any other age in the address is a 404. One practice story: played on the page with nothing stored, or read from paper. */
export default async function SimulationPage({ params }: { params: Promise<{ track: string; sim: string }> }) {
  await requireLibraryAccess();
  const { track, sim } = await params;
  const item = findItem((await openPractice()).simulations, track, sim);
  if (!item) notFound();
  const simulation = forBrowser(item.record);
  const together = { label: "", simulation, together: true };
  const alone = { label: "", simulation, together: false };
  return <MemberFrame title={item.title}>
    <div className={styles.stack}>
      <p className={styles.small} style={{ margin: 0 }}><Link href="/library/academy/practice">Practice stories</Link> · {item.who}</p>
      <p className={styles.lede}>{item.summary}</p>
      <HelpFirst track={item.tracks.find((id) => id === track)} />
      <BeforeYouStart item={item} />
      <div id="practice" tabIndex={-1} className={styles.noPrint}>
        <SimulationPlayer title="Play the story" options={track !== "adults" ? [together] : item.adultsOnly ? [alone, together] : [together, alone]} />
        <p className={styles.small}>Your choices aren’t saved or sent. Prefer paper? <a href="#on-paper">Read the whole story</a>.</p>
      </div>
      <TalkAboutIt item={item} />
      <OfficialHelp routes={item.record.content.helpRoutes} />
      <PaperSimulation title={item.title} simulation={item.record} />
    </div>
  </MemberFrame>;
}
