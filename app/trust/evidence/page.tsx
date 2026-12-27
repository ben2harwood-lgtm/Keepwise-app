import { searchMetadata } from "@/lib/search";
import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { TrustShell } from "../../../components/trust/TrustShell";
import { LabelChip } from "../../../components/trust/EvidenceCardView";
import { getEvidenceCards, LABELS, type EvidenceLabel } from "../../../lib/trust/evidence";
import styles from "../../../components/trust/Trust.module.css";

const LEDE = "The research and official guidance behind KeepWise's main advice, how strong it is, and what the research we found leaves open.";

export const metadata: Metadata = {
  ...searchMetadata("/trust/evidence"),
  title: "Why we advise this",
  description: LEDE,
};

/** /trust/evidence (KW164 library of evidence cards, Team 10). Data: content/evidence/*.json. */
export default function EvidenceLibrary() {
  const cards = getEvidenceCards();
  return (
    <TrustShell current="/trust/evidence" title="Why we advise this" lede={LEDE}>
      <ul className={styles.cards}>
        {cards.map((c) => (
          <li key={c.slug} className={`kw-glass ${styles.card}`}>
            <Link className={styles.cardLink} href={`/trust/evidence/${c.slug}`}>{c.advice}</Link>
            <span><LabelChip card={c} /></span>
          </li>
        ))}
      </ul>
      <section className={`kw-glass ${styles.panel}`} aria-labelledby="labels-title">
        <h2 id="labels-title" className={styles.h2}>What the labels mean</h2>
        <dl className={styles.legend}>
          {(Object.keys(LABELS) as EvidenceLabel[]).map((k) => (
            <React.Fragment key={k}>
              <dt className={styles.h3}>{LABELS[k].name}</dt>
              <dd>{LABELS[k].meaning}</dd>
            </React.Fragment>
          ))}
        </dl>
        <p className={styles.note}>
          Every card carries one label. The cards explain the evidence for the advice, never for KeepWise itself.
        </p>
      </section>
    </TrustShell>
  );
}
