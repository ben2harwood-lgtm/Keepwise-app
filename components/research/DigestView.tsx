import React from "react";
import Link from "next/link";
import { checkedLabel } from "../topics/PlatformEntryPage";
import {
  CERTAINTY, KIND_NAMES, LEGAL_STATUS, SHELVES, benCheckedAll, checkedLine, digestSources, getClaim, reviewFor,
  type Answer, type Digest, type Part, type Source, DRAFT_ANSWER } from "../../lib/research/library";
import trust from "../trust/Trust.module.css";
import styles from "./Research.module.css";
import { OverdueNotice } from "./OverdueNotice";

/** A month-only date ("2026-05") reads as "May 2026". */
export function dateLabel(d: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(d);
  if (m) return `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][Number(m[2]) - 1]} ${m[1]}`;
  return /^\d{4}$/.test(d) ? d : checkedLabel(d);
}

/** The chip for an answer: how sure (for a research finding) or what kind of source (for advice, figures or law). */
export function AnswerChip({ answer }: { answer: Pick<Answer, "certainty" | "kind"> }) {
  const name = answer.certainty ? CERTAINTY[answer.certainty].name : answer.kind ? KIND_NAMES[answer.kind] : "";
  return <span className={trust.chip} data-label={answer.certainty ?? answer.kind}>{name}</span>;
}

/** Where a digest stands: draft or approved, and its review date. */
export function StatusLine({ digest, today }: { digest: Digest; today: string }) {
  const review = reviewFor(digest, today);
  const approval = digest.approval.status === "approved"
    ? benCheckedAll(digest)
      ? <>Ben, KeepWise&rsquo;s founder, checked each registered claim against its source and approved this summary on {checkedLabel(digest.approval.on)}.</>
      : <>Approved for publication by Ben, KeepWise&rsquo;s founder, on {checkedLabel(digest.approval.on)}.</>
    : <>Draft: an AI-drafted summary. Under &ldquo;What the sources say&rdquo;, each registered claim has a source locator and a note about its recorded AI check. Not yet approved by a person.</>;
  const state = review.state === "being-rechecked"
    ? <>Checked {checkedLabel(digest.checkedOn)}; review was due by {checkedLabel(review.reviewBy)}. Being rechecked since {checkedLabel(digest.recheckStarted ?? digest.checkedOn)}. Until we finish, read the sources themselves.</>
    : review.state === "source-changed"
      ? <>Checked {checkedLabel(digest.checkedOn)}; review was due by {checkedLabel(review.reviewBy)}. A source changed on {checkedLabel(review.recheck!.raisedOn)} and we haven&rsquo;t rechecked yet. Read the sources themselves before relying on this.</>
    : review.state === "review-overdue"
      ? <>Checked {checkedLabel(digest.checkedOn)}. Review overdue: this was due for a recheck by {checkedLabel(review.reviewBy)}. Read the sources themselves before relying on it.</>
      : <>Checked {checkedLabel(digest.checkedOn)}. Review due by {checkedLabel(review.reviewBy)} ({review.reason}). If that date has passed, read the sources themselves before relying on this.</>;
  return (
    <p className={`kw-glass ${styles.status}`} role="note">
      {approval} {state}{review.state === "checked" && <OverdueNotice reviewBy={review.reviewBy} />}
    </p>
  );
}

function Cite({ source }: { source: Source }) {
  return <a className={styles.cite} href={`#src-${source.id}`}>{source.publisher.split(" (")[0]}, {dateLabel(source.published)}</a>;
}

/** One checked claim, with where it comes from and how it was checked. */
function ClaimItem({ id }: { id: string }) {
  const hit = getClaim(id);
  if (!hit) return null;
  const { claim, source } = hit;
  return (
    <li className={styles.claim}>
      <p className={trust.prose}>{claim.statement}</p>
      <p className={trust.note}>
        <Cite source={source} />. Who: {claim.population.charAt(0).toLowerCase() + claim.population.slice(1)}. {claim.geography}; {claim.period.charAt(0).toLowerCase() + claim.period.slice(1)}.{" "}
        {claim.denominator ? <>Measured against: {claim.denominator.charAt(0).toLowerCase() + claim.denominator.slice(1)}. </> : null}
        Where in the source: {claim.locator}. {checkedLine(claim)}
      </p>
    </li>
  );
}

function PartView({ part }: { part: Part }) {
  return (
    <>
      {part.text && <p className={trust.prose}>{part.text}</p>}
      {part.claims && part.claims.length > 0 && <ul className={styles.claims}>{part.claims.map((c) => <ClaimItem key={c} id={c} />)}</ul>}
      {part.links && part.links.length > 0 && (
        <ul className={trust.prose}>{part.links.map((l) => <li key={l.href}><a href={l.href} rel={l.href.startsWith("http") ? "noopener noreferrer" : undefined}>{l.label}</a></li>)}</ul>
      )}
    </>
  );
}

/** One source note, closed by default so the first screen stays short. */
function SourceNote({ source }: { source: Source }) {
  return (
    <li id={`src-${source.id}`} className={`kw-glass ${trust.panel} ${styles.source}`}>
      <details>
        <summary>{source.title}</summary>
        <dl>
          <dt>Who</dt><dd>{source.publisher}</dd>
          <dt>When</dt><dd>{dateLabel(source.published)}{source.updated ? <>, updated {dateLabel(source.updated)}</> : null}</dd>
          <dt>What it is</dt><dd>{KIND_NAMES[source.kind]}</dd>
          <dt>Where</dt><dd>{source.where}</dd>
          <dt>What they did</dt><dd>{source.method}</dd>
          {source.lastSearch && <><dt>Search ended</dt><dd>{source.lastSearch === "not stated" ? "Not stated in the source" : dateLabel(source.lastSearch)}</dd></>}
          {source.appraisal && <>
            <dt>Shared studies</dt><dd>{source.appraisal.overlap}</dd>
            <dt>Quality</dt><dd>{source.appraisal.bias}</dd>
            <dt>Precision</dt><dd>{source.appraisal.precision}</dd>
            <dt>Follow-up</dt><dd>{source.appraisal.followUp}</dd>
          </>}
          {source.nextRelease && <><dt>Next release</dt><dd>{dateLabel(source.nextRelease)}</dd></>}
          <dt>Original</dt><dd><a href={source.url} rel="noopener noreferrer">Read the original</a></dd>
        </dl>
      </details>
    </li>
  );
}

/** A big-question digest in full (/research/[slug]). Server component. */
export function DigestView({ digest, today }: { digest: Digest; today: string }) {
  const sources = digestSources(digest);
  const byId = new Map(sources.map((s) => [s.id, s]));
  const shelf = SHELVES.find((s) => s.id === digest.shelf);
  return (
    <>
      <StatusLine digest={digest} today={today} />
      <section className={`kw-glass ${trust.panel}`} aria-labelledby="short-title">
        <h2 id="short-title" className={trust.h2}>The short answer</h2>
        <p className={trust.note}>Applies to: {digest.appliesTo}</p>
        <ul className={styles.answers}>
          {digest.answers.map((a) => (
            <li key={a.heading} className={trust.section}>
              <h3 className={trust.h3}>{a.heading}</h3>
              {digest.approval.status !== "approved" && <p className={trust.note}><strong>{DRAFT_ANSWER}</strong></p>}
              <p className={trust.prose}>{a.text}</p>
              <p className={trust.labelLine}>
                <AnswerChip answer={a} />{" "}
                <span className={trust.note}>{a.certainty ? `${CERTAINTY[a.certainty].meaning} ` : ""}{a.why}</span>
              </p>
            </li>
          ))}
        </ul>
        <h3 className={trust.h3}>The biggest unknown</h3>
        <p className={trust.prose}>{digest.uncertainty}</p>
        <h3 className={trust.h3}>What it means for your family</h3>
        <p className={trust.prose}>{digest.implication}</p>
      </section>

      {digest.legal && digest.legal.length > 0 && (
        <section className={trust.section} aria-labelledby="law-title">
          <h2 id="law-title" className={trust.h2}>Where each rule stands</h2>
          <div className={trust.tableWrap}>
            <table className={trust.table}>
              <thead><tr><th scope="col">Rule</th><th scope="col">Status</th><th scope="col">Date</th><th scope="col">Who it applies to</th><th scope="col">Where</th></tr></thead>
              <tbody>
                {digest.legal.map((l) => (
                  <tr key={l.measure}>
                    <td data-label="Rule"><a href={`#src-${l.sourceId}`}>{l.measure}</a></td>
                    <td data-label="Status" className={trust.due}>{LEGAL_STATUS[l.status]}</td>
                    <td data-label="Date">{l.dateMeaning} {dateLabel(l.date)}</td>
                    <td data-label="Who it applies to">{l.affects}</td>
                    <td data-label="Where">{l.territory}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={trust.note}>Status as at {checkedLabel(digest.checkedOn)}. We aim to recheck at each step listed under dates we&rsquo;re watching.</p>
        </section>
      )}

      <section className={trust.section} aria-labelledby="evidence-title">
        <h2 id="evidence-title" className={trust.h2}>What the sources say</h2>
        {digest.evidence.map((p, i) => <div key={i} className={`kw-glass ${trust.panel}`}><PartView part={p} /></div>)}
      </section>

      {digest.differ && (
        <section className={`kw-glass ${trust.panel}`} aria-labelledby="differ-title">
          <h2 id="differ-title" className={trust.h2}>Where findings differ</h2>
          <PartView part={digest.differ} />
        </section>
      )}

      {digest.official && (
        <section className={`kw-glass ${trust.panel}`} aria-labelledby="official-title">
          <h2 id="official-title" className={trust.h2}>What official advice says</h2>
          <PartView part={digest.official} />
        </section>
      )}

      <section className={`kw-glass ${trust.panel} ${styles.ours}`} aria-labelledby="ours-title">
        <h2 id="ours-title" className={trust.h2}>What we&rsquo;d do</h2>
        <p className={trust.note}>This is KeepWise&rsquo;s view, not a finding from the sources.</p>
        <p className={trust.prose}>{digest.wedDo.text}</p>
        <p className={trust.prose}>Why: {digest.wedDo.why}</p>
        {digest.changeMind && <><h3 className={trust.h3}>What would change our mind</h3><p className={trust.prose}>{digest.changeMind}</p></>}
        {digest.links.length > 0 && (
          <ul className={trust.prose}>{digest.links.map((l) => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}</ul>
        )}
      </section>

      {(digest.events.length > 0 || (digest.watchEvents ?? []).length > 0) && (
        <section className={trust.section} aria-labelledby="dates-title">
          <h2 id="dates-title" className={trust.h2}>Dates we&rsquo;re watching</h2>
          <ul className={trust.prose}>
            {digest.events.map((e) => <li key={e.date + e.what}><time dateTime={e.date}>{checkedLabel(e.date)}</time>: {e.what}</li>)}
            {(digest.watchEvents ?? []).map((w) => <li key={w}>{w} (date not yet known)</li>)}
          </ul>
        </section>
      )}

      <section className={trust.section} aria-labelledby="sources-title">
        <h2 id="sources-title" className={trust.h2}>Sources</h2>
        <ul className={trust.questions}>{[...byId.values()].map((s) => <SourceNote key={s.id} source={s} />)}</ul>
        <p className={trust.note}>
          Shelf: {shelf?.name}. Figures are given with who was counted and when, as recorded in our claim register. A figure
          from one source can&rsquo;t be added to or compared with a figure from another unless we say so.
        </p>
      </section>
    </>
  );
}
