import React from "react";
import Link from "next/link";
import { SiteHeader } from "../SiteHeader";
import { SiteFooter } from "../SiteFooter";
import { HubBand } from "./HubBand";
import styles from "../trust/Trust.module.css";

/** Header and deep-forest band for a big-question digest, matching the research hub. Server component, no client JavaScript. */
export function ResearchShell({ title, lede, crumb, children }: {
  title: string;
  lede: string;
  /** A digest shows the hub home here. */
  crumb?: boolean;
  children: React.ReactNode;
}) {
  return (
    <>
      <SiteHeader descriptor="Research" />
      <main className={styles.page}>
        <HubBand
          eyebrow={crumb ? <><Link href="/research">Research hub</Link><span aria-hidden="true"> / </span><Link href="/trust">Trust centre</Link></> : "Research hub"}
          title={title}
          lede={lede}
        />
        <div className={`narrow ${styles.body}`}>{children}</div>
      </main>
      <SiteFooter />
    </>
  );
}
