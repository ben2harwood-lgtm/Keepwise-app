import React from "react";
import { requireLibraryAccess } from "../../../lib/guard";
import { getTools } from "../../../lib/member/content";
import { MemberFrame } from "../../../lib/member/ui";
import styles from "../activities.module.css";
export const metadata = { title: "Household tools" };
export default async function ToolsPage() {
  await requireLibraryAccess();
  // The three without fields only lead to other pages (see [slug]/page.tsx), so they aren't listed.
  const tools = getTools().filter((tool) => tool.fields);
  return <MemberFrame title="Household tools">
    <p className={styles.lede}>Make a practical sheet using fixed choices.</p>
    <article className={`kw-glass ${styles.spotlight}`}><h2><a href="/library/tools/family-worries">What is worrying your family?</a></h2><p>Start with sleep, homework, games, privacy or something that has happened. Choose one practical next step.</p></article>
    <div className={`card-grid ${styles.grid}`}>{tools.map((tool) => <article className={`card ${styles.tile}`} key={tool.id}>
      <h2><a href={`/library/tools/${tool.id}`}>{tool.title}</a></h2><p>{tool.summary}</p>
    </article>)}</div></MemberFrame>;
}
