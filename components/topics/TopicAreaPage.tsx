import React from "react";
import Link from "next/link";
import { SiteHeader } from "../SiteHeader";
import { SiteFooter } from "../SiteFooter";
import type { TopicArea } from "../../lib/topics/areas";
import styles from "./TopicAreaPage.module.css";

/**
 * Public topic area page (brief KW-AG-101). Server component, no client JavaScript.
 * Shows the area's fixed public wording only: never a member guide body from content/**.
 */
export function TopicAreaPage({ area }: { area: TopicArea }) {
  const urgent = area.slug === "when-something-happens";
  return (
    <>
      <SiteHeader descriptor={area.name} />
      <main className={styles.page}>
        <section className={`kw-backdrop ${styles.hero}`}>
          <div className="narrow">
            <h1 className={styles.title}>{area.name}</h1>
            <p className={styles.lede}>{area.line}</p>
          </div>
        </section>

        <div className={`narrow ${styles.body}`}>
          {urgent && (
            <p className={styles.urgent}>
              <Link href="/emergency">If something is happening right now</Link>
            </p>
          )}

          <section aria-labelledby="covers-title">
            <h2 id="covers-title" className={styles.h2}>What this covers</h2>
            <ul className={styles.items}>
              {area.items.map((item) => (
                <li key={item} className={styles.item}>{item}</li>
              ))}
            </ul>
          </section>

          <div className={`kw-glass ${styles.panel}`}>
            <Link className="button button-secondary" href="/sample">See a sample plan</Link>
            <Link className="button button-primary" href="/start">Start the free check</Link>
          </div>

          <p className={styles.back}>
            <Link href="/topics">All nine areas</Link>
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
