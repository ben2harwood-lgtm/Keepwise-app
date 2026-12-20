import { searchMetadata } from "@/lib/search";
import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { TrustShell } from "../../../components/trust/TrustShell";
import { checkedLabel } from "../../../components/topics/PlatformEntryPage";
import { freshnessSummary } from "../../../lib/trust/freshness";
import { recheckFor } from "../../../lib/trust/rechecks";
import styles from "../../../components/trust/Trust.module.css";

const LEDE = "Every free guide, the date of its last full source check where one is recorded, and when it is next due.";

export const metadata: Metadata = {
  ...searchMetadata("/trust/freshness"),
  title: "When each guide was checked",
  description: LEDE,
};

/** /trust/freshness (KW166 freshness view, Team 10). Worked out when the site is built; overdue guides list first. */
export default function FreshnessPage() {
  const today = new Date().toISOString().slice(0, 10);
  const { total, inWindow, due, unknown, guides } = freshnessSummary(today);
  const rechecking = guides.filter((g) => recheckFor(`/guides/${g.slug}`)).length;
  return (
    <TrustShell current="/trust/freshness" title="When each guide was checked" lede={LEDE}>
      <section className={`kw-glass ${styles.panel}`} aria-labelledby="summary-title">
        <h2 id="summary-title" className={styles.h2}>Today</h2>
        {inWindow === 0 && due === 0 ? (
          <p className={styles.stat}>No guide has a recorded full source check yet. Use the official links to check the steps.</p>
        ) : (
          <p className={styles.stat}>{inWindow} of {total} guides are within their recheck window.</p>
        )}
        <p className={styles.note}>
          {due > 0 && `${due} ${due === 1 ? "is" : "are"} overdue and listed first. Until rechecked, compare each step with the official pages the guide links to. `}
          {unknown > 0 && (inWindow > 0 || due > 0) && `${unknown} ${unknown === 1 ? "is" : "are"} awaiting a first full check. `}
          {rechecking > 0 && `${rechecking} ${rechecking === 1 ? "is" : "are"} being rechecked because an official page it relies on changed. `}
          Worked out on <time dateTime={today}>{checkedLabel(today)}</time>. <Link className={styles.link} href="/trust">How we check</Link>.
        </p>
      </section>
      <section className={styles.section} aria-labelledby="list-title">
        <h2 id="list-title" className={styles.h2}>Every guide</h2>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption className="visually-hidden">Full checks and next review dates, where recorded</caption>
            <thead>
              <tr>
                <th scope="col">Guide</th>
                <th scope="col">Kind</th>
                <th scope="col">Sources checked</th>
                <th scope="col">Recheck due</th>
              </tr>
            </thead>
            <tbody>
              {guides.map((g) => (
                <tr key={g.slug}>
                  <td data-label="Guide"><Link href={`/guides/${g.slug}`}>{g.title}</Link></td>
                  <td data-label="Kind">{g.kind}</td>
                  <td data-label="Sources checked">
                    {g.checkedOn ? <time dateTime={g.checkedOn}>{checkedLabel(g.checkedOn)}</time> : "Full source check not recorded"}
                  </td>
                  <td data-label="Recheck due" className={g.state === "in-window" ? undefined : styles.due}>
                    {g.dueOn ? <time dateTime={g.dueOn}>{checkedLabel(g.dueOn)}</time> : "Awaiting first full check"}
                    {g.state === "due" && " (overdue)"}
                    {(() => {
                      const r = recheckFor(`/guides/${g.slug}`);
                      return r ? <> Being rechecked since <time dateTime={r.raisedOn}>{checkedLabel(r.raisedOn)}</time>: a source changed.</> : null;
                    })()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </TrustShell>
  );
}
