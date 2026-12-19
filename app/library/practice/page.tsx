import React from "react";
import { requireLibraryAccess } from "../../../lib/guard";
import { getConversations } from "../../../lib/member/content";
import { MemberFrame } from "../../../lib/member/ui";
import styles from "../activities.module.css";
export const metadata = { title: "Fictional conversation practice" };
export default async function PracticePage() {
  await requireLibraryAccess();
  const conversations = getConversations();
  return <MemberFrame title="Fictional conversation practice">
    <p className={styles.lede}>For adults to explore possible openings and replies. These are invented situations, with no grades or scoring. Prepared 12 November 2026.</p>
    <div className={`card-grid ${styles.grid}`}>{conversations.map((item) => <article className={`card ${styles.tile}`} key={item.id}>
      <p className="eyebrow">{item.topic}</p><h2><a href={`/library/practice/${item.id}`}>{item.title}</a></h2><p>{item.situation}</p>
    </article>)}</div></MemberFrame>;
}
