import React from "react";
import Link from "next/link";
import { SiteHeader } from "../SiteHeader";
import { SiteFooter } from "../SiteFooter";
import type { TopicArea } from "../../lib/topics/areas";
import { servedPath } from "../../lib/release";
import { guidesForArea } from "../../lib/guides";
import styles from "./TopicAreaPage.module.css";

/**
 * Public topic area page (brief KW-AG-101, plus the AI-age follow-up). Server component, no client JavaScript.
 * Shows the area's public wording only: never a member guide body from content/**. Anything not built yet
 * carries a "Planned" tag.
 */
export function PlannedTag() {
  return <span className={styles.planned}>Planned</span>;
}

export function TopicAreaPage({ area }: { area: TopicArea }) {
  const urgent = area.slug === "when-something-happens";
  const guides = guidesForArea(area.slug);
  const free = area.free?.filter((page) => servedPath(page.href));
  return (
    <>
      <SiteHeader descriptor={area.name} />
      <main className={styles.page}>
        <section className={`kw-backdrop ${styles.hero}`}>
          <div className="narrow">
            <p className={styles.kicker}>{area.pillar}</p>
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

          <section className={styles.aiAge} aria-labelledby="ai-age-title">
            <h2 id="ai-age-title" className={styles.label}>In the AI age</h2>
            <p>{area.aiAge}</p>
          </section>

          <section aria-labelledby="covers-title">
            <h2 id="covers-title" className={styles.h2}>What this covers</h2>
            <ul className={styles.items}>
              {area.items.map((item) => {
                const href = servedPath(area.links?.[item]);
                return (
                  <li key={item} className={styles.item}>
                    {href ? (
                      <Link className={styles.itemLink} href={href}>{item}</Link>
                    ) : (
                      item
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {guides.length > 0 && (
            <section aria-labelledby="guides-title">
              <h2 id="guides-title" className={styles.h2}>Free guides</h2>
              <ul className={styles.cards}>
                {guides.map((g) => (
                  <li key={g.slug} className={styles.card}>
                    <Link className={styles.cardLink} href={`/guides/${g.slug}`}>{g.title}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {free && free.length > 0 && (
            <section aria-labelledby="free-title">
              <h2 id="free-title" className={styles.h2}>Free now, no account</h2>
              <ul className={styles.cards}>
                {free.map((f) => (
                  <li key={f.href} className={styles.card}>
                    <Link className={styles.cardLink} href={f.href}>{f.label}</Link>
                    <span className={styles.cardNote}>{f.note}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {area.planned && area.planned.length > 0 && (
            <section aria-labelledby="planned-title">
              <h2 id="planned-title" className={styles.h2}>Coming next</h2>
              <ul className={styles.plannedList}>
                {area.planned.map((p) => (
                  <li key={p}>
                    <PlannedTag /> <span>{p}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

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
