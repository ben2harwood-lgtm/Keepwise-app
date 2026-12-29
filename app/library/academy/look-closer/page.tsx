import React from "react";
import { notFound } from "next/navigation";
import { requireLibraryAccess } from "../../../../lib/guard";
import { MemberFrame } from "../../../../lib/member/ui";
import { cardTracks } from "../../../../lib/academy/look-closer";
import { approved } from "../../../../lib/household/copy";
import { HelpFirst } from "../../../../components/academy/HelpFirst";
import { LookCloser } from "../../../../components/academy/LookCloser";
import { SomethingReal } from "../../../../components/academy/SomethingReal";
import styles from "../../../../components/academy/look-closer.module.css";
import academy from "../../../../components/academy/academy.module.css";

export const metadata = { title: "Look closer" };

/**
 * Wave 3, item 10: short "look closer" rounds from the academy's Spot the fakes cards. It sits under the academy so it
 * is switched on and off with it (lib/launch.ts keeps the academy off pending child-facing review), and its framing
 * copy waits for the w3-learn sign-off.
 */
export default async function LookCloserPage() {
  await requireLibraryAccess();
  // Only cards from lessons that are open now reach the browser. With none open there is nothing to play.
  const tracks = cardTracks();
  if (!approved("w3-look-closer") || !tracks.length) notFound();
  return <MemberFrame title="Look closer">
    <div className={academy.stack}>
      <div className={styles.intro}>
        <img src="/images/dashboard/scam.webp" alt="" width={120} height={130} />
        <div className={styles.introText}>
          <p className={academy.lede}>Short practice rounds to play together, three made-up cards at a time.</p>
          <p>The habit is the same every time: slow down, then check where it came from before you tap, pay or reply.</p>
          <p>No practice round can tell you whether a real message is fake. Check it another way, such as the official app or a number you already have.</p>
        </div>
      </div>
      <HelpFirst />
      <LookCloser tracks={tracks} />
      <p className={styles.small}>Every card is made up. Answers stay on this screen and are not saved or sent.</p>
      <SomethingReal />
    </div>
  </MemberFrame>;
}
