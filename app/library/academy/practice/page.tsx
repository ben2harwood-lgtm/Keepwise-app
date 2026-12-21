import Link from "next/link";
import React from "react";
import { PracticeList } from "../../../../components/academy/PracticeList";
import { SomethingReal } from "../../../../components/academy/SomethingReal";
import styles from "../../../../components/academy/academy.module.css";
import { SIMULATIONS } from "../../../../lib/academy/practice-library";
import { requireLibraryAccess } from "../../../../lib/guard";
import { MemberFrame } from "../../../../lib/member/ui";

export const metadata = { title: "Academy practice" };

export default async function PracticePage() {
  await requireLibraryAccess();
  return <MemberFrame title="Practice stories">
    <div className={styles.stack}>
      <p className={styles.lede}>Short made-up stories. Choose what to do, see what happens and try a different way.</p>
      <PracticeList items={SIMULATIONS} base="/library/academy/practice" />
      <p className={styles.small} style={{ margin: 0 }}><Link href="/library/academy/missions">See missions to do at home</Link> · <Link href="/library/academy">Back to the academy</Link></p>
      <SomethingReal />
    </div>
  </MemberFrame>;
}
