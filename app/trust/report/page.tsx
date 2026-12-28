import { searchMetadata } from "@/lib/search";
import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { TrustShell } from "../../../components/trust/TrustShell";
import { checkedLabel } from "../../../components/topics/PlatformEntryPage";
import { salesShown } from "../../../lib/release";
import { getCorrections } from "../../../lib/trust/corrections";
import { freshnessSummary } from "../../../lib/trust/freshness";
import { freshnessListAvailable } from "../../../lib/trust/freshness-page";
import { getLastWatchRun, getRechecks } from "../../../lib/trust/rechecks";
import { getEvidenceCards } from "../../../lib/trust/evidence";
import styles from "../../../components/trust/Trust.module.css";

const LEDE = "Once a year, everything we corrected, what we tested and what outsiders have checked. This first edition covers the time before memberships open.";

export const metadata: Metadata = {
  ...searchMetadata("/trust/report"),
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
  const run = getLastWatchRun();
  const cards = getEvidenceCards();
  const affected = new Set([...rechecks, ...(run?.failures ?? [])].flatMap((entry) => entry.pages));
  const affectedPages = [
    ...fresh.guides.map((g) => ({ href: `/guides/${g.slug}`, title: g.title })),
    ...cards.map((c) => ({ href: `/trust/evidence/${c.slug}`, title: c.advice })),
  ].filter((page) => affected.has(page.href));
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
        {/* With no confirmed full check, "0 of 37" would read as every guide being out of date. */}
        {(fresh.inWindow > 0 || freshnessListAvailable()) && (
          <p className={styles.prose}>
            {fresh.inWindow} of {fresh.total} free guides are within their recheck window.
            {freshnessListAvailable() && <>{" "}<Link href="/trust/freshness">See every guide</Link>.</>}
          </p>
        )}
        <h3 className={styles.h3}>Automated source checks</h3>
        <div className={styles.prose}>
          {run ? (
            <p>
              On <time dateTime={run.on}>{checkedLabel(run.on)}</time>, the check reached {run.total - run.failures.length} of {run.total} listed sources.{" "}
              Compared with earlier copies: {run.compared}. Recorded for the first time: {run.firstRecorded}.{" "}
              Failed checks: {run.failures.length}. Last check to reach every listed source:{" "}
              {run.lastSuccessOn ? <time dateTime={run.lastSuccessOn}>{checkedLabel(run.lastSuccessOn)}</time> : "none recorded"}.
            </p>
          ) : <p>No automated source check is recorded.</p>}
          <p>Open rechecks: {rechecks.length}. An empty list doesn&rsquo;t tell us whether sources have changed.</p>
          {affectedPages.length > 0 && (
            <details>
              <summary>Guides and evidence cards with a failed source check or an open recheck</summary>
              <ul>
                {affectedPages.map(({ href, title }) => (
                  <li key={href}><Link href={href}>{title}</Link></li>
                ))}
              </ul>
            </details>
          )}
        </div>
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
          <Link href="/trust#q-who">Who writes and checks our advice</Link>.
        </p>
      </section>
      <section className={`kw-glass ${styles.panel}`} aria-labelledby="r-complaints">
        <h2 id="r-complaints" className={styles.h2}>Complaints</h2>
        <p className={styles.prose}>
          {!salesShown() && "Memberships haven’t opened yet. "}
          Our yearly report will say how many complaints we received, what they were about and what we changed, including complaints about the free guides.
        </p>
      </section>
      <p className={styles.note}>
        Figures worked out on <time dateTime={today}>{checkedLabel(today)}</time>. Next full edition one year after
        memberships open.
      </p>
    </TrustShell>
  );
}
