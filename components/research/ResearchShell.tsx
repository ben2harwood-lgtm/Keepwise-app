import React from "react";
import Link from "next/link";
import { SiteHeader } from "../SiteHeader";
import { SiteFooter } from "../SiteFooter";
import styles from "../trust/Trust.module.css";

/** Header and hero for the research library's pages. Server component, no client JavaScript. */
export function ResearchShell({ title, lede, crumb, children }: {
  title: string;
  lede: string;
  /** A digest shows the library home here. */
  crumb?: boolean;
  children: React.ReactNode;
}) {
  return (
    <>
      <SiteHeader descriptor="Research" />
      <main className={styles.page}>
        <section className={`kw-backdrop ${styles.hero}`}>
          <div className="narrow">
            {crumb && (
              <p className={styles.kicker}>
                <Link href="/research">Research library</Link>
                <span aria-hidden="true"> · </span>
                <Link href="/trust">Trust centre</Link>
              </p>
            )}
            <h1 className={styles.title}>{title}</h1>
            <p className={styles.lede}>{lede}</p>
          </div>
        </section>
        <div className={`narrow ${styles.body}`}>{children}</div>
      </main>
      <SiteFooter />
    </>
  );
}
