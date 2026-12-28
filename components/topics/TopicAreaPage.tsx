import { SearchArticle, TOPICS_MODIFIED } from "@/components/SearchArticle";
import React from "react";
import Link from "next/link";
import { SiteHeader } from "../SiteHeader";
import { Tag } from "../marketing/Sections";
import { showStatus } from "../marketing/product";
import { SiteFooter } from "../SiteFooter";
import { urgentLine } from "../../lib/safety/line-fixes";
import type { TopicArea } from "../../lib/topics/areas";
import { isFreeSiteOnly, servedPath } from "../../lib/release";
import { guidesForArea } from "../../lib/guides";
import { WatchedDevice } from "../safety/WatchedDevice";
import { helpPagesHeld } from "../../lib/safety/help-pages-held";
import { OnlineHarmsHelp } from "../safety/OnlineHarmsHelp";
import styles from "./TopicAreaPage.module.css";

/**
 * Public topic area page (brief KW-AG-101, plus the AI-age follow-up). Server component, no client JavaScript.
 * Shows the area's public wording only: never a member guide body from content/**. Anything not built yet
 * carries a "Planned" tag.
 */
export function CatalogueNote({ memberPath, label }: { memberPath?: string; label: string }) {
  return (
    <>
      {showStatus() && (
        <span className={styles.planned}>{servedPath(memberPath) ? "With membership" : "Planned"}</span>
      )}{" "}
      <span>{label}</span>
    </>
  );
}

export function TopicAreaPage({ area }: { area: TopicArea }) {
  const urgent = area.slug === "when-something-happens";
  const guides = guidesForArea(area.slug).filter((guide) => servedPath(`/guides/${guide.slug}`));
  const free = area.free?.filter((page) => servedPath(page.href));
  const planned = showStatus() ? [
    ...(area.free ?? []).filter((page) => !servedPath(page.href)).map((page) => page.label),
    ...(area.planned ?? []),
  ] : [];
  return (
    <>
      <SearchArticle path={`/topics/${area.slug}`} headline={area.name} dateModified={TOPICS_MODIFIED}
        parent={{ path: "/topics", name: "Topics" }} />
      <SiteHeader descriptor={area.name} />
      <main className={styles.page}>
        <section className={`kw-backdrop ${styles.hero}`}>
          <div className="narrow">
            <p className={styles.kicker}>{area.pillar}</p>
            <h1 className={styles.title}>{area.name}</h1>
            <p className={styles.lede}>{area.line}</p>
            {area.slug === "online-harms" && (helpPagesHeld() ? <WatchedDevice /> : <OnlineHarmsHelp />)}
          </div>
        </section>

        <div className={`narrow ${styles.body}`}>
          {urgent && (
            <p className={styles.urgent}>
              {urgentLine()}{" "}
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
                    <Link className={styles.cardLink} href={`/guides/${g.slug}`}>{g.title}{" "}<Tag f={{ status: "now" }} /></Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {free && free.length > 0 && (
            <section aria-labelledby="free-title">
              <h2 id="free-title" className={styles.h2}>Free tools and activities</h2>
              <ul className={styles.cards}>
                {free.map((f) => (
                  <li key={f.href} className={styles.card}>
                    <Link className={styles.cardLink} href={f.href}>{f.label}{" "}<Tag f={{ status: "now" }} /></Link>
                    <span className={styles.cardNote}>{f.note}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {!isFreeSiteOnly() && (area.member || planned.length > 0) && (
            <section aria-labelledby="more-title">
              <h2 id="more-title" className={styles.h2}>More in this area</h2>
              <ul className={styles.plannedList}>
                {area.member && (
                  <li><CatalogueNote memberPath={area.member.href} label={area.member.label} /></li>
                )}
                {planned.map((label) => (
                  <li key={label}><CatalogueNote label={label} /></li>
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
