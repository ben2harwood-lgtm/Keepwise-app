import React from "react";
import { CERTAINTY, isApprovedStudy, type Source } from "../../lib/research/library";
import { LANES, designName, mainClaim, studyAges } from "../../lib/research/hub";
import styles from "./Hub.module.css";

/**
 * The evidence at a glance: each study is a mark placed by year and by how it was done, shaped by how sure its main
 * finding is. The drawing is decorative; the same facts are in a table for screen readers.
 */
export function EvidenceChart({ studies }: { studies: Source[] }) {
  const dated = studies.filter((s) => s.year && isApprovedStudy(s));
  if (dated.length < 2) return null;
  const years = dated.map((s) => s.year!);
  const from = Math.min(...years);
  const to = Math.max(...years, from + 1);
  const x = (y: number) => 2 + ((y - from) / (to - from)) * 96;
  const lanes = LANES.map((l) => ({ ...l, studies: dated.filter((s) => s.design && l.designs.includes(s.design)) })).filter((l) => l.studies.length);
  const ticks = [...new Set([from, Math.round(from + (to - from) / 3), Math.round(from + (2 * (to - from)) / 3), to])].filter((t, i, a) => i === 0 || t - a[i - 1] >= 1);
  const level = (s: Source) => mainClaim(s)?.certainty ?? "none";
  return (
    <figure className={styles.chart}>
      <figcaption>Each mark represents one dated source, placed by year and by type. Its shape shows how sure we can be about what it found.</figcaption>
      <div className={styles.plot} aria-hidden="true">
        {lanes.map((l) => (
          <div key={l.id} className={styles.lane}>
            <span>{l.name}</span>
            <span className={styles.track}>
              {l.studies.map((s, i) => {
                // Studies from the same year stack in a small grid instead of covering each other.
                const k = l.studies.slice(0, i).filter((o) => o.year === s.year).length;
                return (
                  <span key={s.id} className={styles.dot} data-level={level(s)} data-ages={studyAges(s).join(" ")} title={`${s.year}: ${s.headline ?? s.title}`}
                    style={{ left: `calc(${x(s.year!).toFixed(1)}% + ${Math.floor(k / 3) * 16}px)`, top: `${4 + (k % 3) * 13}px` }} />
                );
              })}
            </span>
          </div>
        ))}
        <div className={styles.lane}><span /><span className={styles.axis}>{ticks.map((t) => <span key={t} style={{ left: `${x(t).toFixed(1)}%` }}>{t}</span>)}</span></div>
      </div>
      <ul className={styles.legend} aria-hidden="true">
        {(["strong", "mixed", "limited"] as const).map((k) => <li key={k}><span className={styles.dot} data-level={k} />{CERTAINTY[k].name}</li>)}
        <li><span className={styles.dot} data-level="none" />Not rated</li>
      </ul>
      <div className={styles.srOnly}><table>
        <caption>Sources on this topic by year, type and how sure we can be</caption>
        <thead><tr><th scope="col">Year</th><th scope="col">Type</th><th scope="col">Found</th><th scope="col">How sure</th></tr></thead>
        <tbody>
          {dated.map((s) => (
            <tr key={s.id} data-ages={studyAges(s).join(" ")}><td>{s.year}</td><td>{designName(s)}</td><td>{s.headline ?? s.title}</td><td>{level(s) === "none" ? "Not rated" : CERTAINTY[level(s) as keyof typeof CERTAINTY].name}</td></tr>
          ))}
        </tbody>
      </table></div>
    </figure>
  );
}
