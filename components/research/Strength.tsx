import React from "react";
import { CERTAINTY, KIND_NAMES, type Certainty, type SourceKind } from "../../lib/research/library";
import styles from "./Hub.module.css";

const BARS: Record<Certainty, number> = { strong: 3, mixed: 2, limited: 1 };

/**
 * How sure we can be, drawn as three bars plus the label's name, so it never rests on colour alone.
 * Advice, statistics and law aren't rated for strength: they show what kind of source they are instead.
 */
export function Strength({ certainty, kind, onDark }: { certainty?: Certainty; kind?: SourceKind; onDark?: boolean }) {
  if (!certainty) {
    return kind ? <span className={styles.kind} data-on-dark={onDark || undefined}>{KIND_NAMES[kind]}</span> : null;
  }
  const n = BARS[certainty];
  return (
    <span className={styles.strength} data-level={certainty} data-on-dark={onDark || undefined}>
      <span className={styles.bars} aria-hidden="true">
        {[1, 2, 3].map((i) => <span key={i} className={styles.bar} data-on={i <= n || undefined} />)}
      </span>
      <span className={styles.strengthName}>{CERTAINTY[certainty].name}</span>
    </span>
  );
}
