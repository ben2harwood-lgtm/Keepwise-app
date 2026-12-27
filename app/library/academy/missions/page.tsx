import Link from "next/link";
import React from "react";
import { HelpFirst } from "../../../../components/academy/HelpFirst";
import { PracticeList } from "../../../../components/academy/PracticeList";
import { SomethingReal } from "../../../../components/academy/SomethingReal";
import styles from "../../../../components/academy/academy.module.css";
import { openPractice } from "../../../../lib/academy/practice-library";
import { requireLibraryAccess } from "../../../../lib/guard";
import { MemberFrame } from "../../../../lib/member/ui";

export const metadata = { title: "Academy missions" };

export default async function MissionsPage() {
  await requireLibraryAccess();
  const { missions } = await openPractice();
  return <MemberFrame title="Missions">
    <div className={styles.stack}>
      <p className={styles.lede}>Small jobs to try at home. Some use a screen. Each one ends with something you’ve made or agreed.</p>
      <HelpFirst />
      <PracticeList items={missions} kind="missions" />
      <p className={styles.small} style={{ margin: 0 }}><Link href="/library/academy/practice">See practice stories</Link> · <Link href="/library/academy">Back to the academy</Link></p>
      <SomethingReal />
    </div>
  </MemberFrame>;
}
