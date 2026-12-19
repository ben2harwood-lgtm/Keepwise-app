import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ResearchShell } from "../../components/research/ResearchShell";
import { AnswerChip } from "../../components/research/DigestView";
import { checkedLabel } from "../../components/topics/PlatformEntryPage";
import { OverdueNotice } from "../../components/research/OverdueNotice";
import { CERTAINTY, G2_CLEARED, KIND_NAMES, LEGAL_STATUS, SHELVES, getChanges, getDigests, getSources, reviewFor, type Certainty, type LegalStatus, type SourceKind } from "../../lib/research/library";
import { legal } from "../../lib/legal";
import trust from "../../components/trust/Trust.module.css";
import styles from "../../components/research/Research.module.css";

const LEDE = "What selected studies, official advice and statistics say about family life online, in plain English: what was found, who it applies to, and how sure anyone can be.";

export const metadata: Metadata = {
  title: "Research library",
  description: LEDE,
};

const REVIEW_WORDS = { checked: "Checked", "review-overdue": "Review overdue", "source-changed": "Source changed", "being-rechecked": "Being rechecked" } as const;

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
          Draft library. These are AI-drafted summaries that haven&rsquo;t yet been approved by a person.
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
                        {d.approval.status === "approved" ? "Approved" : "Draft"} ·{" "}
                        {review.state === "checked" ? <>Checked <time dateTime={d.checkedOn}>{checkedLabel(d.checkedOn)}</time>, review due by <time dateTime={review.reviewBy}>{checkedLabel(review.reviewBy)}</time><OverdueNotice reviewBy={review.reviewBy} short /></> : <>{REVIEW_WORDS[review.state]}. Checked <time dateTime={d.checkedOn}>{checkedLabel(d.checkedOn)}</time>, review due by <time dateTime={review.reviewBy}>{checkedLabel(review.reviewBy)}</time></>}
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
            We summarise selected studies, official advice, statistics and law about family life online. Each summary
            explains what the source found, who it applies to and what remains uncertain, with a link to the original.
          </p>
          <p>
            We pick sources to fit the question. For what a rule says, we go to the rule itself. For how common something
            is, we use the best survey or official figures. For whether something works, we look for trials and reviews of
            several studies. We say what kind of source each one is, and we include research that doesn&rsquo;t support our
            own advice.
          </p>
          <p>
            These are AI-drafted summaries. Under &ldquo;What the sources say&rdquo;, each registered claim has a source
            locator and a note about its recorded AI check. A second AI model can miss a mistake the first one made. Ben, KeepWise&rsquo;s
            founder, has not yet approved these drafts; a summary will say when he has.
          </p>
          <p>
            Each summary shows the date we checked it and the date its review is due: a set number of days later, or sooner
            when we know a new release, consultation deadline or legal step is coming. If the due date has passed, read the
            sources themselves before relying on the summary.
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
            with the page and what you saw. Once we start checking, the summary says it&rsquo;s being rechecked. If it&rsquo;s
            wrong, we correct or withdraw it and record what changed in the <Link href="/trust/corrections">correction log</Link>.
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
