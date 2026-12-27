import React from "react";
import Link from "next/link";
import { FRESHNESS_PATH, freshnessListAvailable } from "../../lib/trust/freshness-page";
import { SiteHeader } from "../SiteHeader";
import { SiteFooter } from "../SiteFooter";
import styles from "./Trust.module.css";

/** The trust centre's pages, in the order the sub-navigation shows them (Team 10 Trust and sources). */
export const TRUST_PAGES = [
  { href: "/trust", label: "How we check" },
  { href: "/trust/evidence", label: "Why we advise this" },
  { href: "/trust/freshness", label: "When each guide was checked" },
  { href: "/trust/corrections", label: "Correction log" },
  { href: "/trust/people", label: "Who is behind KeepWise" },
  { href: "/trust/report", label: "Transparency report" },
] as const;

/** The sub-navigation as served: the freshness page only once it is shown whole (lib/trust/freshness-page.ts). */
export function trustPages(current?: string) {
  return TRUST_PAGES.filter((p) => p.href !== FRESHNESS_PATH || current === FRESHNESS_PATH || freshnessListAvailable());
}

export type TrustHref = (typeof TRUST_PAGES)[number]["href"];

/** Header, hero and sub-navigation shared by every trust centre page. Server component, no client JavaScript. */
export function TrustShell({ current, title, lede, children, crumb }: {
  current: TrustHref | "/about";
  /** A page below a sub-navigation page (an evidence card) shows its parent here. */
  crumb?: { href: string; label: string };
  title: string;
  lede: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <SiteHeader descriptor="Trust" />
      <main className={styles.page}>
        <section className={`kw-backdrop ${styles.hero}`}>
          <div className="narrow">
            {current !== "/trust" && (
              <p className={styles.kicker}>
                <Link href="/trust">Trust centre</Link>
                {crumb && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <Link href={crumb.href}>{crumb.label}</Link>
                  </>
                )}
              </p>
            )}
            <h1 className={styles.title}>{title}</h1>
            <p className={styles.lede}>{lede}</p>
            <nav className={styles.subnav} aria-label="Trust centre">
              <ul>
                {trustPages(current).map((p) => (
                  <li key={p.href}>
                    <Link href={p.href} aria-current={p.href === current && !crumb ? "page" : undefined}>{p.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </section>
        <div className={`narrow ${styles.body}`}>{children}</div>
      </main>
      <SiteFooter companySurface={current === "/about" ? current : undefined} />
    </>
  );
}
