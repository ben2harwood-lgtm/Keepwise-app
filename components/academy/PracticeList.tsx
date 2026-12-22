import Link from "next/link";
import React from "react";
import { byTopic, itemPath, type Item } from "../../lib/academy/practice-library";
import styles from "./academy.module.css";

/** The practice and mission indexes: one group for each topic. */
export function PracticeList({ items, kind }: { items: readonly Item<unknown>[]; kind: "practice" | "missions" }) {
  const topics = byTopic(items);
  return <>
    <nav aria-label="Topics" className={styles.noPrint}>
      <ul className={styles.topics}>{topics.map(({ id, name }) => <li key={id}><a href={`#${id}`}>{name}</a></li>)}</ul>
    </nav>
    {topics.map(({ id, name, items: found }) => <section key={id} id={id} tabIndex={-1} className={styles.topic} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className={styles.h2}>{name}</h2>
      <ul className={styles.grid}>{found.map((item) => <li key={item.id}>
        <article className={`${styles.glass} ${styles.card}`}>
          <span className={styles.tag}>{item.who}</span>
          <h3 className={styles.h3}><Link prefetch={false} className={styles.cardLink} href={itemPath(kind, item.home, item.slug)}>{item.title}</Link></h3>
          <p className={styles.muted} style={{ margin: 0 }}>{item.summary}</p>
        </article>
      </li>)}</ul>
    </section>)}
  </>;
}
