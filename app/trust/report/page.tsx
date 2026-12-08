import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { TrustShell } from "../../../components/trust/TrustShell";
import { checkedLabel } from "../../../components/topics/PlatformEntryPage";
import { getCorrections } from "../../../lib/trust/corrections";
import { freshnessSummary } from "../../../lib/trust/freshness";
import { getRechecks } from "../../../lib/trust/rechecks";
import { getEvidenceCards } from "../../../lib/trust/evidence";
import styles from "../../../components/trust/Trust.module.css";

const LEDE = "Once a year, everything we corrected, what we tested and what outsiders have checked. This first edition covers the time before founding memberships open.";

export const metadata: Metadata = {
  title: "Transparency report",
  description: LEDE,
};

/**
 * /trust/report (KW166 yearly transparency report, Team 10). Figures are worked out from the same records as the
 * other trust pages when the site is built. Sections with nothing to report say so plainly.
 */
export default function ReportPage() {
  const today = new Date().toISOString().slice(0, 10);
  const corrections = getCorrections();
  const withdrawn = corrections.filter((c) => c.action === "withdrawn").length;
  const fresh = freshnessSummary(today);
  const rechecks = getRechecks();
  const cards = getEvidenceCards();
  return (
    <TrustShell current="/trust/report" title="Transparency report" lede={LEDE}>
      <section className={`kw-glass ${styles.panel}`} aria-labelledby="r-corrections">
        <h2 id="r-corrections" className={styles.h2}>Corrections</h2>
        <p className={styles.prose}>
          {corrections.length === 0
            ? "No published advice has been corrected or withdrawn."
            : `${corrections.length} ${corrections.length === 1 ? "correction" : "corrections"}, of which ${withdrawn} ${withdrawn === 1 ? "was a withdrawal" : "were withdrawals"}.`}{" "}
          Each one is listed in the <Link href="/trust/corrections">correction log</Link>.
        </p>
      </section>
      <section className={`kw-glass ${styles.panel}`} aria-labelledby="r-fresh">
        <h2 id="r-fresh" className={styles.h2}>How current our guides are</h2>
        <p className={styles.prose}>
          {fresh.inWindow} of {fresh.total} free guides are within their recheck window.{" "}
          {rechecks.length === 0
            ? "No official source has changed in a way that needs a recheck."
            : `${rechecks.length} official ${rechecks.length === 1 ? "source has" : "sources have"} changed and the pages relying on them are being rechecked.`}{" "}
          <Link href="/trust/freshness">See every guide</Link>.
        </p>
      </section>
      <section className={`kw-glass ${styles.panel}`} aria-labelledby="r-evidence">
        <h2 id="r-evidence" className={styles.h2}>The evidence behind our advice</h2>
        <p className={styles.prose}>
          {cards.length} pieces of core advice have a public evidence card saying how strong the evidence is and what is
          still unknown. <Link href="/trust/evidence">Why we advise this</Link>.
        </p>
      </section>
      <section className={`kw-glass ${styles.panel}`} aria-labelledby="r-tests">
        <h2 id="r-tests" className={styles.h2}>Testing and evaluation</h2>
        <p className={styles.prose}>
          No evaluation results have been published yet. When family testing of the course and the tests of the scam
          checker finish, their results go here, including what didn&rsquo;t work.
        </p>
      </section>
      <section className={`kw-glass ${styles.panel}`} aria-labelledby="r-outside">
        <h2 id="r-outside" className={styles.h2}>Outside checks</h2>
        <p className={styles.prose}>
          No outside security test, accessibility audit or specialist review has taken place yet. Each one will be
          listed here with who did it, when, and what they found.
        </p>
      </section>
      <section className={`kw-glass ${styles.panel}`} aria-labelledby="r-complaints">
        <h2 id="r-complaints" className={styles.h2}>Complaints</h2>
        <p className={styles.prose}>
          Founding memberships haven&rsquo;t opened yet, so there is nothing to report. From the first year of
          memberships we will report how many complaints we received, what they were about and what we changed.
        </p>
      </section>
      <p className={styles.note}>
        Figures worked out on <time dateTime={today}>{checkedLabel(today)}</time>. Next full edition one year after
        founding memberships open.
      </p>
    </TrustShell>
  );
}
