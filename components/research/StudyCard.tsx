import React from "react";
import { checkedLine, figureCaption, isApprovedStudy, UNDATED, type Source } from "../../lib/research/library";
import { AGE_NAMES, designName, figureLabel, figureScale, mainClaim, studyAges } from "../../lib/research/hub";
import { dateLabel } from "./DigestView";
import { Strength } from "./Strength";
import styles from "./Hub.module.css";

/**
 * One study in the hub's fixed format: what kind of study, what it found, the key number, how sure we can be, who
 * it's about, and its limits with the original. Every study fills the same slots in the same order (a slot with no
 * data is left out, never padded). Server component.
 */
/** What the reviewer actually read, in words that don't imply a person did it. */
const READ: Record<NonNullable<Source["verified"]>["read"], string> = {
  "abstract": "The AI reviewer read the abstract only.",
  "full-text": "The AI reviewer checked the figures in the full report.",
  "summary-page": "The AI reviewer read the summary page only.",
};

export function StudyCard({ source, headingLevel = 3 }: { source: Source; headingLevel?: 2 | 3 }) {
  if (!isApprovedStudy(source)) return null;
  const H = `h${headingLevel}` as "h2" | "h3";
  const main = mainClaim(source);
  const key = source.claims.find((c) => c.id === source.keyClaim && c.figure);
  const scale = key?.figure ? figureScale(key.figure) : null;
  const ages = studyAges(source);
  const others = source.claims.filter((c) => c.id !== main?.id && c.certainty);
  return (
    <article id={`study-${source.id}`} className={styles.card} data-ages={ages.join(" ")} data-design={source.design} aria-labelledby={`study-${source.id}-h`}>
      <p className={styles.tags}>
        {designName(source) && <span className={styles.design}>{designName(source)}</span>}
        {source.year && <span className={styles.tag}>{source.year}</span>}
        {(source.ages ?? []).map((a) => <span key={a} className={styles.tag}>{AGE_NAMES[a]}</span>)}
      </p>

      <H id={`study-${source.id}-h`} className={styles.cardTitle}>{source.headline ?? source.title}</H>

      {key?.figure && (
        <div className={styles.keyNumber}>
          <p className={styles.keyValue} aria-hidden="true">{figureLabel(key.figure)}</p>
          <div className={styles.keyText}>
            <p className={styles.keyOf}>{figureCaption(key)}</p>
            <p>{key.statement}</p>
            {scale !== null && (
              <span className={styles.scale} aria-hidden="true">
                <span className={styles.scaleFill} style={{ width: `${scale}%` }} />
              </span>
            )}
          </div>
        </div>
      )}

      {source.links && source.links.length > 0 && (
        <ul className={styles.sureList}>
          {source.links.map((l) => <li key={l.url}><a href={l.url} rel="noopener noreferrer">{l.label}</a></li>)}
        </ul>
      )}

      {/* With a certainty rating but no big number, the finding itself would otherwise never show. */}
      {main?.certainty && !key?.figure && <p className={styles.finding}>{main.statement}</p>}

      {main?.certainty && (
        <div className={styles.sure}>
          <p className={styles.slotLabel}>How sure we can be</p>
          <ul className={styles.sureList}>
            <li className={styles.sureItem}>
              <Strength certainty={main.certainty} />
              <span>{main.certaintyWhy}</span>
            </li>
            {others.map((c) => (
              <li key={c.id} className={styles.sureItem}>
                <Strength certainty={c.certainty} />
                <span>{c.statement}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!main?.certainty && main && !key && <p className={styles.finding}>{main.statement}</p>}

      <dl className={styles.who}>
        {source.sample && <div><dt>People</dt><dd>{source.sample.n.toLocaleString("en-GB")} {source.sample.unit}</dd></div>}
        {(source.country ?? source.where) && <div><dt>Where</dt><dd>{source.country ?? source.where}</dd></div>}
        {source.published === UNDATED
          ? source.verified && <div><dt>Checked</dt><dd>{dateLabel(source.verified.on)}</dd></div>
          : <div><dt>Published</dt><dd>{dateLabel(source.published)}</dd></div>}
        {source.updated && <div><dt>Updated</dt><dd>{dateLabel(source.updated)}</dd></div>}
        <div><dt>In</dt><dd>{source.venue ?? source.publisher}</dd></div>
      </dl>

      <details className={styles.limits}>
        <summary>Limits and the original</summary>
        {source.caveats && source.caveats.length > 0 && <ul>{source.caveats.map((c) => <li key={c}>{c}</li>)}</ul>}
        <p className={styles.cite}>
          {source.authors ? `${source.authors}. ` : ""}{source.title}. {source.venue ?? source.publisher}.{" "}
          <a href={source.url} rel="noopener noreferrer">Read the original</a>
        </p>
        {main && <p className={styles.cite}>{checkedLine(main)}{source.verified ? ` ${READ[source.verified.read]}` : ""}</p>}
      </details>
    </article>
  );
}
