import React from "react";
import Link from "next/link";
import { SiteHeader } from "../SiteHeader";
import { SiteFooter } from "../SiteFooter";
import { brand } from "../../lib/brand";
import type { PlatformEntry } from "../../lib/topics/platforms";
import styles from "./PlatformEntryPage.module.css";

/**
 * Public per-platform entry page (brief KW-AG-102). Server component, no client JavaScript.
 * Shows only the guide's title and frontmatter summary; the full guide stays in the member library.
 */

/** "13-14" → "13 to 14". */
export function ageBandLabel(band: string): string {
  return band.replace("-", " to ");
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-06-20" → "20 June 2026" (UK style, no time zone shift). */
export function checkedLabel(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return isoDate;
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}

export function PlatformEntryPage({ entry }: { entry: PlatformEntry }) {
  return (
    <>
      <SiteHeader descriptor={entry.name} />
      <main className={styles.page}>
        <section className={`kw-backdrop ${styles.hero}`}>
          <div className="narrow">
            <h1 className={styles.title}>{entry.title}</h1>
            <p className={styles.lede}>{entry.summary}</p>
            <ul className={styles.meta}>
              {entry.ageBands.length > 0 && <li>Suits ages: {entry.ageBands.map(ageBandLabel).join(", ")}</li>}
              {entry.updatedAt && (
                <li>
                  Last checked: <time dateTime={entry.updatedAt}>{checkedLabel(entry.updatedAt)}</time>
                </li>
              )}
            </ul>
          </div>
        </section>

        <div className={`narrow ${styles.body}`}>
          <div className={`kw-glass ${styles.panel}`}>
            <p className={styles.panelText}>
              The full guide, with each setting step by step, is in the {brand.name} library.
            </p>
            <div className={styles.actions}>
              <Link className="button button-secondary" href="/sample">See a sample plan</Link>
              <Link className="button button-primary" href="/start">Start the free check</Link>
            </div>
          </div>

          <p className={styles.back}>
            <Link href="/topics/apps-games-and-social">All apps and games</Link>
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
