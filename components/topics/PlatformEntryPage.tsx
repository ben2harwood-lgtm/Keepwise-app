import { SearchArticle } from "@/components/SearchArticle";
import React from "react";
import Link from "next/link";
import { SiteHeader } from "../SiteHeader";
import { SiteFooter } from "../SiteFooter";
import { isFreeSiteOnly, servedPath } from "../../lib/release";
import { Tag } from "../marketing/Sections";
import { areaFor, type PlatformEntry } from "../../lib/topics/platforms";
import { guideForPlatform } from "../../lib/guides";
import { FreshnessMark } from "../guides/FreshnessMark";
import { GuideLabels, ReaderAges, checkedLabel } from "../guides/GuideLabels";
import { CatalogueNote } from "./TopicAreaPage";
import styles from "./PlatformEntryPage.module.css";

export { ageBandLabel, checkedLabel } from "../guides/GuideLabels";

/**
 * Public per-platform entry page (brief KW-AG-102). Server component, no client JavaScript.
 * Shows only the member guide's title and frontmatter summary, plus its area's AI-age line, the free public guide for this platform (content/guides, Team 8) and availability notes. The full member guide stays in the library.
 */
export function PlatformEntryPage({ entry, showFreshness }: { entry: PlatformEntry; showFreshness?: boolean }) {
  const area = areaFor(entry);
  const freeOnly = isFreeSiteOnly();
  const isApps = area.slug === "apps-games-and-social";
  const guide = guideForPlatform(entry.slug);
  const guideHref = guide && servedPath(`/guides/${guide.slug}`);
  return (
    <>
      <SearchArticle path={`/apps/${entry.slug}`} headline={entry.title} dateModified={entry.updatedAt}
        parent={{ path: `/topics/${area.slug}`, name: area.name }} />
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
              <ReaderAges bands={entry.ageBands} platform={entry.slug} />
              {showFreshness && !guideHref && <li><FreshnessMark page={`/apps/${entry.slug}`} /></li>}
              {!showFreshness && entry.updatedAt && (
                <li>
                  Entry updated <time dateTime={entry.updatedAt}>{checkedLabel(entry.updatedAt)}</time>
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
              <GuideLabels guide={guide} freshness={showFreshness && (
                <FreshnessMark guide={guide} page={`/apps/${entry.slug}`} />
              )} />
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
