import { SearchArticle, TOPICS_MODIFIED } from "@/components/SearchArticle";
import { searchMetadata } from "@/lib/search";
import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { brand } from "../../lib/brand";
import { servedPath } from "../../lib/release";
import { AREAS } from "../../lib/topics/areas";
import styles from "../../components/topics/TopicAreaPage.module.css";

const LEAD = "Browse guides and tools for nine areas of family online life.";
const RANGE = "Scams and AI fakes are the sharpest new worry. Apps, games, devices, screen time and privacy matter just as much, so they are all here too.";

export const metadata: Metadata = {
  ...searchMetadata("/topics"),
  title: `Everything ${brand.name} covers`,
  description: LEAD,
};

/** /topics: the nine areas (brief KW-AG-101). */
export default function TopicsPage() {
  return (
    <>
      <SearchArticle path="/topics" headline={`Everything ${brand.name} covers`} dateModified={TOPICS_MODIFIED} />
      <SiteHeader descriptor="Everything we cover" />
      <main className={styles.page}>
        <section className={`kw-backdrop ${styles.hero}`}>
          <div className="container">
            <h1 className={styles.title}>Everything {brand.name} covers</h1>
            <p className={styles.lede}>{LEAD}</p>
            <p className={styles.lede}>{RANGE}</p>
          </div>
        </section>
        <div className={`container ${styles.body}`}>
          <ul className={styles.areas}>
            {AREAS.filter((a) => servedPath(`/topics/${a.slug}`)).map((a) => (
              <li key={a.slug} className={styles.area}>
                <Link className={styles.areaLink} href={`/topics/${a.slug}`}>
                  <span className={styles.areaName}>{a.name}</span>
                  <span className={styles.areaLine}>{a.line}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
