import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { TrustShell } from "../../../components/trust/TrustShell";
import { checkedLabel } from "../../../components/topics/PlatformEntryPage";
import { CORRECTION_PROMISE_HOURS, getCorrections } from "../../../lib/trust/corrections";
import styles from "../../../components/trust/Trust.module.css";

const LEDE = "Every correction or withdrawal of published KeepWise advice: what changed, why, and when.";

export const metadata: Metadata = {
  title: "Correction log",
  description: LEDE,
};

function Day({ iso }: { iso: string }) {
  return <time dateTime={iso}>{checkedLabel(iso)}</time>;
}

/** /trust/corrections (KW166 public correction log, Team 10). Data: content/corrections/log.json. */
export default function CorrectionsPage() {
  const entries = getCorrections();
  return (
    <TrustShell current="/trust/corrections" title="Correction log" lede={LEDE}>
      <section className={`kw-glass ${styles.panel}`} aria-labelledby="promise-title">
        <h2 id="promise-title" className={styles.h2}>Our promise</h2>
        <div className={styles.prose}>
          <p>
            We fix or withdraw a wrong set-up step within {CORRECTION_PROMISE_HOURS} hours of confirming it. Each
            correction stays on this page for good, and a later fix gets its own entry. Changes made before a page was
            first published are drafts, so they aren&rsquo;t listed.
          </p>
          <p><Link href="/trust">How we check</Link> explains how to tell us about a mistake.</p>
        </div>
      </section>
      <section className={styles.section} aria-labelledby="log-title">
        <h2 id="log-title" className={styles.h2}>Corrections</h2>
        {entries.length === 0 ? (
          <p className={styles.prose}>No published advice has been corrected or withdrawn yet.</p>
        ) : (
          <ol className={styles.questions}>
            {entries.map((c) => (
              <li key={c.id}>
                <article className={`kw-glass ${styles.panel}`} aria-labelledby={`${c.id}-title`}>
                  <h3 id={`${c.id}-title`} className={styles.h3}>
                    {c.action === "withdrawn" ? "Withdrawn" : "Corrected"}: <Link href={c.page}>{c.title}</Link>
                  </h3>
                  <div className={styles.prose}>
                    <p><strong>What changed:</strong> {c.what}</p>
                    <p><strong>Why:</strong> {c.why}</p>
                  </div>
                  <p className={styles.note}>
                    Reported <Day iso={c.reportedOn} />. Confirmed <Day iso={c.confirmedOn} />. Fixed <Day iso={c.fixedOn} />. Reference {c.id}.
                  </p>
                </article>
              </li>
            ))}
          </ol>
        )}
      </section>
    </TrustShell>
  );
}
