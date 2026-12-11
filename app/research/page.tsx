import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ResearchShell } from "../../components/research/ResearchShell";
import { AnswerChip } from "../../components/research/DigestView";
import { checkedLabel } from "../../components/topics/PlatformEntryPage";
import { CERTAINTY, G2_CLEARED, KIND_NAMES, LEGAL_STATUS, SHELVES, getChanges, getDigests, getSources, reviewFor, type Certainty, type LegalStatus, type SourceKind } from "../../lib/research/library";
import { CORRECTION_PROMISE_HOURS } from "../../lib/trust/corrections";
import { legal } from "../../lib/legal";
import trust from "../../components/trust/Trust.module.css";
import styles from "../../components/research/Research.module.css";

const LEDE = "What selected studies, official advice and statistics say about family life online, in plain English: what was found, who it applies to, and how sure anyone can be.";

export const metadata: Metadata = {
  title: "Research library",
  description: LEDE,
};

const REVIEW_WORDS = { checked: "Checked", "review-overdue": "Review overdue", "being-rechecked": "Being rechecked" } as const;

/** /research: the research library home (docs/research/DESIGN.md). Data: content/research/. */
export default function ResearchLibrary() {
  const today = new Date().toISOString().slice(0, 10);
  const digests = getDigests();
  const drafts = digests.filter((d) => d.approval.status !== "approved").length;
  const email = legal.supportEmail !== "to be confirmed" ? legal.supportEmail : null;
  return (
    <ResearchShell title="Research library" lede={LEDE}>
      {drafts > 0 && (
        <p className={`kw-glass ${styles.status}`} role="note">
          Draft library. Summaries marked draft were drafted with AI and read against the sources by a second AI model, and
          haven&rsquo;t yet been approved by a person.
        </p>
      )}

      <ul className={styles.shelfList}>
        {SHELVES.map((shelf) => {
          const onShelf = digests.filter((d) => d.shelf === shelf.id);
          if ("held" in shelf && shelf.held) {
            return (
              <li key={shelf.id} className={trust.section}>
                <h2 className={trust.h2}>{shelf.name}</h2>
                <p className={trust.note}>
                  Coming after our safeguarding review. Until then our public pages cover {G2_CLEARED.join(", ").toLowerCase()} only;
                  if something has already happened, use the <Link href="/emergency">emergency signpost</Link>.
                </p>
              </li>
            );
          }
          if (onShelf.length === 0) return null;
          return (
            <li key={shelf.id} className={trust.section}>
              <h2 className={trust.h2}>{shelf.name}</h2>
              <ul className={trust.cards}>
                {onShelf.map((d) => {
                  const review = reviewFor(d, today);
                  return (
                    <li key={d.slug} className={`kw-glass ${trust.card}`}>
                      <Link className={trust.cardLink} href={`/research/${d.slug}`}>{d.question}</Link>
                      <span className={trust.labelLine}>{d.answers.map((a) => <AnswerChip key={a.heading} answer={a} />)}</span>
                      <span className={trust.note}>
                        {d.approval.status === "approved" ? "Approved" : "Draft"} · {REVIEW_WORDS[review.state]}{" "}
                        <time dateTime={d.checkedOn}>{checkedLabel(d.checkedOn)}</time>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>

      <section className={`kw-glass ${trust.panel}`} aria-labelledby="how-title">
        <h2 id="how-title" className={trust.h2}>How we choose and check</h2>
        <div className={trust.prose}>
          <p>
            We summarise selected studies, official advice and statistics about family life online. Each summary explains
            what the source found, who it applies to and what remains uncertain, with a link to the original and the date we
            checked it.
          </p>
          <p>
            We look first for reviews that bring many studies together, then official UK advice and national statistics.
            Single studies, industry figures and charity reports fill gaps, and we say which is which. We include research
            that doesn&rsquo;t support our own advice.
          </p>
          <p>
            We use AI to draft summaries and a second AI model to read each figure and finding against the original and flag
            possible errors. A second model can miss a mistake the first one made, so we show who checked each item. A
            summary says it was approved by Ben, KeepWise&rsquo;s founder, only once he has approved it, and says he checked
            the sources only when he has.
          </p>
          <p>
            Each summary has a review date: a set number of days after we last checked it, or sooner when we know a new
            release, vote or start date is coming. Our source watcher looks at every source each week and flags changes.
          </p>
        </div>
      </section>

      <section className={trust.section} aria-labelledby="labels-title">
        <h2 id="labels-title" className={trust.h2}>What the labels mean</h2>
        <div className={`kw-glass ${trust.panel}`}>
          <h3 className={trust.h3}>How sure we can be (research findings only)</h3>
          <dl className={trust.legend}>
            {(Object.keys(CERTAINTY) as Certainty[]).map((k) => (
              <React.Fragment key={k}><dt className={trust.h3}>{CERTAINTY[k].name}</dt><dd>{CERTAINTY[k].meaning}</dd></React.Fragment>
            ))}
          </dl>
          <p className={trust.note}>
            A small effect can be well established, and a large one can be very uncertain. We always say why we chose a label.
          </p>
        </div>
        <div className={`kw-glass ${trust.panel}`}>
          <h3 className={trust.h3}>What kind of source it is</h3>
          <p className={trust.note}>
            Advice, statistics and law aren&rsquo;t rated for strength. We say what they are instead: {(Object.keys(KIND_NAMES) as SourceKind[]).map((k) => KIND_NAMES[k].toLowerCase()).join(", ")}.
            A survey can measure how common something is without showing what causes it.
          </p>
          <h3 className={trust.h3}>Where a rule stands</h3>
          <p className={trust.note}>{(Object.keys(LEGAL_STATUS) as LegalStatus[]).map((k) => LEGAL_STATUS[k]).join(" → ")}.</p>
        </div>
      </section>

      <section className={`kw-glass ${trust.panel}`} aria-labelledby="wrong-title">
        <h2 id="wrong-title" className={trust.h2}>Spotted a mistake?</h2>
        <div className={trust.prose}>
          <p>
            {email ? <>Email <a href={`mailto:${email}`}>{email}</a></> : <>Tell us through the contact details on our <Link href="/privacy">privacy page</Link></>}{" "}
            with the page and what you saw. While we check a reported figure, its summary shows that it&rsquo;s being rechecked.
            If it&rsquo;s wrong, we fix or withdraw it within {CORRECTION_PROMISE_HOURS} hours of confirming the mistake, and
            record what changed in the <Link href="/trust/corrections">correction log</Link>.
          </p>
        </div>
      </section>

      <section className={trust.section} aria-labelledby="changes-title">
        <h2 id="changes-title" className={trust.h2}>What changed</h2>
        <ul className={trust.prose}>
          {getChanges().map((c) => <li key={c.date + c.text}><time dateTime={c.date}>{checkedLabel(c.date)}</time>: {c.text}</li>)}
        </ul>
        <p className={trust.note}>{getSources().length} sources in the library. Worked out on <time dateTime={today}>{checkedLabel(today)}</time>.</p>
      </section>
    </ResearchShell>
  );
}
