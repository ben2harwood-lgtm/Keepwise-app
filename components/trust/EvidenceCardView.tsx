import React from "react";
import Link from "next/link";
import { checkedLabel } from "../topics/PlatformEntryPage";
import { LABELS, type EvidenceCard } from "../../lib/trust/evidence";
import { servedPath } from "../../lib/release";
import { getGuide } from "../../lib/guides";
import { recheckFor } from "../../lib/trust/rechecks";
import styles from "./Trust.module.css";

const PAGE_NAMES: Record<string, string> = {
  "/code-word": "Family code word",
  "/family-pact": "Family AI & Trust Pact",
  "/first-hour": "The first hour after a scam",
  "/course": "Family course: AI, Fakes & What to Trust",
};

/** Human name for a page that gives this advice. */
export function pageName(href: string): string {
  if (href.startsWith("/guides/")) return getGuide(href.slice("/guides/".length))?.title ?? href;
  return PAGE_NAMES[href] ?? href;
}

/** The label chip, with its meaning for screen readers and on hover. */
export function LabelChip({ card }: { card: EvidenceCard }) {
  const l = LABELS[card.label];
  return <span className={styles.chip} data-label={card.label}>{l.name}</span>;
}

/** One evidence card in full (/trust/evidence/[slug]). Server component. */
export function EvidenceCardView({ card }: { card: EvidenceCard }) {
  const l = LABELS[card.label];
  const recheck = recheckFor(`/trust/evidence/${card.slug}`);
  return (
    <>
      {recheck && (
        <p className={`kw-glass ${styles.panel}`} role="note">
          Being rechecked since <time dateTime={recheck.raisedOn}>{checkedLabel(recheck.raisedOn)}</time>: one of the
          sources below has changed. Until we finish, read the source itself.
        </p>
      )}
      <section className={`kw-glass ${styles.panel}`} aria-labelledby="answer-title">
        <h2 id="answer-title" className={styles.h2}>The short answer</h2>
        <p className={styles.prose}>{card.answer}</p>
        <p className={styles.labelLine}>
          <LabelChip card={card} /> <span className={styles.note}>{l.meaning} {card.labelNote}</span>
        </p>
      </section>
      <section className={styles.section} aria-labelledby="studies-title">
        <h2 id="studies-title" className={styles.h2}>What the evidence says</h2>
        <ul className={styles.questions}>
          {card.evidence.map((s) => (
            <li key={s.url + s.title} className={`kw-glass ${styles.panel}`}>
              <h3 className={styles.h3}><a href={s.url} rel="noopener noreferrer" className={styles.link}>{s.title}</a></h3>
              <p className={styles.note}>{s.publisher}, {s.year}</p>
              <p className={styles.prose}>{s.finding}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className={`kw-glass ${styles.panel}`} aria-labelledby="unknown-title">
        <h2 id="unknown-title" className={styles.h2}>What we still don&rsquo;t know</h2>
        <ul className={styles.prose}>
          {card.unknowns.map((u) => <li key={u}>{u}</li>)}
        </ul>
      </section>
      <section className={styles.section} aria-labelledby="used-title">
        <h2 id="used-title" className={styles.h2}>Where KeepWise gives this advice</h2>
        <ul className={styles.prose}>
          {card.usedIn.filter((href) => servedPath(href)).map((href) => (
            <li key={href}><Link href={href}>{pageName(href)}</Link></li>
          ))}
        </ul>
        <p className={styles.note}>
          Sources last checked <time dateTime={card.checkedOn}>{checkedLabel(card.checkedOn)}</time>. This card explains the
          evidence for the advice, not for KeepWise.
        </p>
      </section>
    </>
  );
}
