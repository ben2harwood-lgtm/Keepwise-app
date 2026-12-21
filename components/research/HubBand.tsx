import React from "react";
import styles from "./Hub.module.css";

/** The research hub's deep-forest band: eyebrow, serif title, lede, an optional panel beside them, then anything below. */
export function HubBand({ eyebrow, title, lede, aside, children }: {
  eyebrow: React.ReactNode;
  title: string;
  lede: string;
  aside?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className={`${styles.band} kw-deep--under-header`}>
      <div className={`container ${styles.bandInner}`}>
        <div className={aside ? styles.bandSplit : undefined}>
          <div className={styles.bandText}>
            <p className={styles.eyebrow}>{eyebrow}</p>
            <h1 className={styles.bandTitle}>{title}</h1>
            <p className={styles.bandLede}>{lede}</p>
          </div>
          {aside}
        </div>
        {children}
      </div>
    </section>
  );
}
