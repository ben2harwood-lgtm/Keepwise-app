import React from "react";
import styles from "./FreeTools.module.css";

/** The intro's first sentence is the title, and the link to it from the top of the page. */
const titleOf = (intro: string) => intro.slice(0, intro.indexOf(". ") + 1);

/** Wraps an easy-read version: short sentences, one idea a line, large type. */
export function EasyRead({ children, intro, printable = false }: { children: React.ReactNode; intro: string; printable?: boolean }) {
  return (
    <section id="easy-read" className={`${styles.solidPanel} ${styles.panel} ${styles.easyRead} ${printable ? styles.easyReadPrint : styles.screenOnly}`} aria-labelledby="easy-read-title" lang="en-GB">
      <h2 id="easy-read-title" className={styles.panelTitle}>{titleOf(intro)}</h2>
      <div className={styles.panelBody}>
        <p>{intro.slice(titleOf(intro).length).trim()}</p>
        {children}
      </div>
    </section>
  );
}

export function EasyReadLink({ intro }: { intro: string }) {
  return <a href="#easy-read">{titleOf(intro)}</a>;
}
