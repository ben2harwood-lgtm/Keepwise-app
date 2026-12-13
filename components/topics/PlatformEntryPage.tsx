import React from "react";
import Link from "next/link";
import { SiteHeader } from "../SiteHeader";
import { SiteFooter } from "../SiteFooter";
import { isFreeSiteOnly, servedPath } from "../../lib/release";
import { Tag } from "../marketing/Sections";
import { areaFor, type PlatformEntry } from "../../lib/topics/platforms";
import { guideForPlatform } from "../../lib/guides";
import { CatalogueNote } from "./TopicAreaPage";
import styles from "./PlatformEntryPage.module.css";

/**
 * Public per-platform entry page (brief KW-AG-102). Server component, no client JavaScript.
 * Shows only the member guide's title and frontmatter summary, plus its area's AI-age line, the free public guide for this platform (content/guides, Team 8) and availability notes. The full member guide stays in the library.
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
  const area = areaFor(entry);
  const freeOnly = isFreeSiteOnly();
  const isApps = area.slug === "apps-games-and-social";
  const guide = guideForPlatform(entry.slug);
  const guideHref = guide && servedPath(`/guides/${guide.slug}`);
  return (
    <>
      <SiteHeader descriptor={entry.name} />
      <main className={styles.page}>
        <section className={`kw-backdrop ${styles.hero}`}>
          <div className="narrow">
            <p className={styles.kicker}>
              <Link href={`/topics/${area.slug}`}>{area.name}</Link>
            </p>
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
          <section className={styles.aiAge} aria-labelledby="ai-age-title">
            <h2 id="ai-age-title" className={styles.label}>In the AI age</h2>
            <p>{area.aiAge}</p>
          </section>

          {guide && guideHref && (
            <section className={`kw-glass ${styles.panel}`} aria-labelledby="free-guide-title">
              <h2 id="free-guide-title" className={styles.label}>Free guide, no account</h2>
              <p className={styles.panelText}>
                <Link href={guideHref}>{guide.title}<Tag f={{ status: "now" }} /></Link>
              </p>
              <p className={styles.panelText}>{guide.summary}</p>
            </section>
          )}

          <div className={`kw-glass ${styles.panel}`}>
            {!freeOnly && (
              <p className={styles.panelText}>
                <CatalogueNote memberPath={`/library/platforms/${entry.slug}`} label={`Step-by-step guide to ${entry.name} settings`} />
              </p>
            )}
            <div className={styles.actions}>
              <Link className="button button-secondary" href="/sample">See a sample plan</Link>
              <Link className="button button-primary" href="/start">Start the free check</Link>
            </div>
          </div>

          {!freeOnly && (
            <section aria-labelledby="household-title">
              <h2 id="household-title" className={styles.h2}>Your household map</h2>
              <p className={styles.plannedLine}>
                <CatalogueNote memberPath="/library/household" label="A place to record who uses which apps and devices" />
              </p>
            </section>
          )}

          <p className={styles.back}>
            <Link href={`/topics/${area.slug}`}>{isApps ? "All apps and games" : `More in ${area.name}`}</Link>
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
