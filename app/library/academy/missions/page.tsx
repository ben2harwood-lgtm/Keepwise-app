import Link from "next/link";
import React from "react";
import { PracticeList } from "../../../../components/academy/PracticeList";
import { SomethingReal } from "../../../../components/academy/SomethingReal";
import styles from "../../../../components/academy/academy.module.css";
import { MISSIONS } from "../../../../lib/academy/practice-library";
import { requireLibraryAccess } from "../../../../lib/guard";
import { MemberFrame } from "../../../../lib/member/ui";

export const metadata = { title: "Academy missions" };

export default async function MissionsPage() {
  await requireLibraryAccess();
  return <MemberFrame title="Missions">
    <div className={styles.stack}>
      <p className={styles.lede}>Small jobs to do away from the screen. Each one ends with something you’ve made or agreed.</p>
      <PracticeList items={MISSIONS} base="/library/academy/missions" />
      <p className={styles.small} style={{ margin: 0 }}><Link href="/library/academy/practice">See practice stories</Link> · <Link href="/library/academy">Back to the academy</Link></p>
      <SomethingReal />
    </div>
  </MemberFrame>;
}
