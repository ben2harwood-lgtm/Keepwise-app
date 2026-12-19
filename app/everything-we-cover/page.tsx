import { searchMetadata } from "@/lib/search";
import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { brand } from "../../lib/brand";
import { servedPath } from "../../lib/release";
import { getAZEntries, groupByLetter } from "../../lib/topics/a-z";
import styles from "../../components/topics/AZIndex.module.css";

const TITLE = `Everything ${brand.name} covers, A to Z`;
const LEAD = `Every app, device and topic in ${brand.name}, from A to Z.`;

export const metadata: Metadata = { ...searchMetadata("/everything-we-cover"), title: TITLE, description: LEAD };

/** id for a letter's heading: "#" becomes "letter-0-9" so the fragment stays a plain id. */
const anchor = (letter: string) => (letter === "#" ? "letter-0-9" : `letter-${letter.toLowerCase()}`);

/** /everything-we-cover: the A–Z index (brief KW-AG-103). Server page, no client JavaScript. */
export default function EverythingWeCoverPage() {
  const groups = groupByLetter(getAZEntries().filter((entry) => servedPath(entry.href)));
  return (
    <>
      <SiteHeader descriptor="A to Z" />
      <main className={styles.page}>
        <section className={`kw-backdrop ${styles.hero}`}>
          <div className="container">
            <h1 className={styles.title}>{TITLE}</h1>
            <p className={styles.lede}>{LEAD}</p>
            <nav aria-label="Jump to a letter">
              <ul className={styles.letters}>
                {groups.map((g) => (
                  <li key={g.letter}>
                    <a className={styles.letter} href={`#${anchor(g.letter)}`}>{g.letter}</a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </section>

        <div className={`container ${styles.body}`}>
          {groups.map((g) => (
            <section key={g.letter} className={styles.group} aria-labelledby={anchor(g.letter)}>
              <h2 id={anchor(g.letter)} className={styles.h2}>{g.letter}</h2>
              <ul className={styles.list}>
                {g.entries.map((e) => (
                  <li key={e.label} className={styles.entry}>
                    <Link className={styles.link} href={e.href}>{e.label}</Link>
                    <span className={styles.area}>{e.area}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <p className={styles.back}>
            <Link href="/topics">Browse the nine areas</Link>
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
