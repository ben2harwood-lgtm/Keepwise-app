import { SearchArticle } from "@/components/SearchArticle";
import { searchMetadata } from "@/lib/search";
import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { GuideDetails } from "../../components/guides/GuideLabels";
import { getGuides, type Guide } from "../../lib/guides";
import { servedPath } from "../../lib/release";
import styles from "../../components/guides/GuidePage.module.css";

const LEAD = "Step-by-step help for a new phone, a worrying text or AI at home. Free, with no account.";

export const metadata: Metadata = {
  ...searchMetadata("/guides"),
  title: "Free guides for families",
  description: LEAD,
};

const GROUPS: { kind: string; heading: string }[] = [
  { kind: "Scam guide", heading: "A text or message you're not sure about" },
  { kind: "Setup guide", heading: "Setting up phones, apps and games" },
  { kind: "AI guide", heading: "AI at home" },
  { kind: "Family guide", heading: "Family habits, and when something goes wrong" },
];

function Cards({ guides }: { guides: Guide[] }) {
  return (
    <ul className={styles.cards}>
      {guides.map((g) => (
        <li key={g.slug} className={`kw-glass ${styles.card}`}>
          <Link className={styles.cardLink} href={`/guides/${g.slug}`}>{g.title}</Link>
          <span className={styles.cardNote}>{g.summary}</span>
          <details>
            <summary aria-label={`Guide details and sources for ${g.title}`}>Guide details and sources</summary>
            <GuideDetails guide={g} />
          </details>
        </li>
      ))}
    </ul>
  );
}

/** /guides: every free guide, grouped by what brought the visitor here (Team 8). */
export default function GuidesIndex() {
  const guides = getGuides().filter((guide) => servedPath(`/guides/${guide.slug}`));
  const known = new Set(GROUPS.map((g) => g.kind));
  const other = guides.filter((g) => !known.has(g.kind));
  return (
    <>
      <SearchArticle path="/guides" headline="Free guides for families" dateModified="2026-12-15" />
      <SiteHeader descriptor="Free guides" />
      <main className={styles.page}>
        <section className={`kw-backdrop ${styles.hero}`}>
          <div className="narrow">
            <h1 className={styles.title}>Free guides for families</h1>
            <p className={styles.lede}>{LEAD}</p>
          </div>
        </section>
        <div className={`narrow ${styles.body}`}>
          <div className={styles.groups}>
            {GROUPS.map(({ kind, heading }) => {
              const list = guides.filter((g) => g.kind === kind);
              if (list.length === 0) return null;
              const id = `group-${kind.split(" ")[0].toLowerCase()}`;
              return (
                <section key={kind} aria-labelledby={id}>
                  <h2 id={id} className={styles.h2}>{heading}</h2>
                  <Cards guides={list} />
                </section>
              );
            })}
            {other.length > 0 && (
              <section aria-labelledby="group-more">
                <h2 id="group-more" className={styles.h2}>More guides</h2>
                <Cards guides={other} />
              </section>
            )}
          </div>
          <p className={styles.back}>
            Something has already happened? Go to <Link href="/first-hour">the first hour after a scam</Link> or
            the <Link href="/emergency">emergency signpost</Link>.
          </p>
          <p className={styles.back}>
            You don't need an account to read the guides. <Link href="/privacy#children">What happens to your information, for children</Link>.
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
