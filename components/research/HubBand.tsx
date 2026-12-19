import React from "react";
import styles from "./Hub.module.css";

/** The research hub's deep-forest band: eyebrow, serif title, lede and anything below (stats, chips). */
export function HubBand({ eyebrow, title, lede, children }: { eyebrow: React.ReactNode; title: string; lede: string; children?: React.ReactNode }) {
  return (
    <section className={styles.band}>
      <div className={`container ${styles.bandInner}`}>
        <p className={styles.eyebrow}>{eyebrow}</p>
        <h1 className={styles.bandTitle}>{title}</h1>
        <p className={styles.bandLede}>{lede}</p>
        {children}
      </div>
    </section>
  );
}
