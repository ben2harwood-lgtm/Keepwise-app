import React from "react";
import Link from "next/link";
import { SiteHeader } from "../SiteHeader";
import { SiteFooter } from "../SiteFooter";
import { Mdx } from "../Mdx";
import { ageBandLabel, checkedLabel } from "../topics/PlatformEntryPage";
import { RecheckReminder } from "../notices/RecheckReminder";
import { guideArea, type Guide } from "../../lib/guides";
import { WhyWeAdvise } from "../trust/WhyWeAdvise";
import styles from "./GuidePage.module.css";

/**
 * A public guide, /guides/[slug] (Team 8). Server component, no client JavaScript. Calm product copy: the guide body,
 * the date it was last checked, and the official pages it was checked against.
 */
export function GuidePage({ guide }: { guide: Guide }) {
  const area = guideArea(guide);
  return (
    <>
      <SiteHeader descriptor={guide.kind} />
      <main className={styles.page}>
        <section className={`kw-backdrop ${styles.hero}`}>
          <div className="narrow">
            <p className={styles.kicker}>
              <Link href="/guides">Free guides</Link>
              {area && (
                <>
                  <span aria-hidden="true"> · </span>
                  <Link href={`/topics/${area.slug}`}>{area.name}</Link>
                </>
              )}
            </p>
            <h1 className={styles.title}>{guide.title}</h1>
            <p className={styles.lede}>{guide.summary}</p>
            <ul className={styles.meta}>
              <li>{guide.kind}</li>
              {guide.updatedAt && (
                <li>
                  Last checked: <time dateTime={guide.updatedAt}>{checkedLabel(guide.updatedAt)}</time>
                </li>
              )}
              {guide.ageBands.length > 0 && <li>Ages {guide.ageBands.map(ageBandLabel).join(", ")}</li>}
            </ul>
          </div>
        </section>

        <div className={`narrow ${styles.body}`}>
          <article className={styles.article}>
            <Mdx source={guide.body} />
          </article>

          {guide.sourceLinks.length > 0 && (
            <section className={`kw-glass ${styles.sources}`} aria-labelledby="sources-title">
              <h2 id="sources-title" className={styles.h2}>Checked against</h2>
              <ul className={styles.sourceList}>
                {guide.sourceLinks.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} rel="noopener noreferrer">{s.title}</a>
                  </li>
                ))}
              </ul>
              <p className={styles.note}>
                Menus and services change. If what you see differs, the official page is the one to follow.
              </p>
            </section>
          )}

          <div className={`kw-glass ${styles.sources}`}>
            <RecheckReminder title={guide.title} path={`/guides/${guide.slug}`} />
          </div>

          <WhyWeAdvise
            page={`/guides/${guide.slug}`}
            className={`kw-glass ${styles.sources}`}
            headingClassName={styles.h2}
            listClassName={styles.sourceList}
          />

          <p className={styles.back}>
            <Link href="/guides">All free guides</Link>
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
