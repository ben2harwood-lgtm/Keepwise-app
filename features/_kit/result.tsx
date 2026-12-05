import React, { useId, type ReactNode } from "react";
import type { CapabilityManifest } from "../../contracts/capability";
import styles from "./result.module.css";

type EvidenceMode = CapabilityManifest["mode"];
type NamedEvidence = Extract<EvidenceMode, "observed-test" | "integrated-setting">;

const evidenceLabels = {
  guide: "Guide read",
  "self-reported": "Marked complete by you",
  "observed-test": "Observed by",
  "integrated-setting": "Setting reported by",
} satisfies Record<EvidenceMode, string>;

/** Display copy derived from feature evidence. The name identifies the specific test or provider. */
export type ResultObservation = { id: string; text: string } & (
  | { mode: Exclude<EvidenceMode, NamedEvidence> }
  | { mode: NamedEvidence; name: string }
);

type PanelProps = {
  /** Pass an ID when the tool needs to move focus to the heading after a user action. */
  headingId?: string;
  headingLevel?: 2 | 3 | 4;
  /** Use native links or buttons with action-specific labels. */
  actions?: ReactNode;
};

type ResultCardProps = PanelProps & {
  title: string;
  examined: string;
  observations: readonly ResultObservation[];
  unknown: string;
  next: ReactNode;
  repeat?: ReactNode;
  undo?: ReactNode;
};

function ResultPanel({ title, headingId, headingLevel = 2, actions, children }: PanelProps & {
  title: string;
  children: ReactNode;
}) {
  const generatedId = useId();
  const id = headingId ?? generatedId;
  const Heading = `h${headingLevel}` as const;
  return (
    <section aria-labelledby={id} className={styles.panel}>
      <Heading id={id} tabIndex={-1} className={styles.title}>{title}</Heading>
      {children}
      {actions && <div className={styles.actions}>{actions}</div>}
    </section>
  );
}

export function ResultCard({ title, examined, observations, unknown, next, repeat, undo, ...panel }: ResultCardProps) {
  return (
    <ResultPanel title={title} {...panel}>
      <dl className={styles.details}>
        <div>
          <dt>What was examined</dt>
          <dd>{examined}</dd>
        </div>
        <div>
          <dt>What was observed</dt>
          <dd>
            {observations.length === 0 ? "No observation was recorded." : (
              <ul role="list" className={styles.observations}>
                {observations.map((item) => (
                  <li key={item.id}>
                    <strong>{evidenceLabels[item.mode]}{"name" in item && ` ${item.name}`}</strong>
                    <p>{item.text}</p>
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </div>
        <div>
          <dt>What remains unknown</dt>
          <dd>{unknown}</dd>
        </div>
        <div>
          <dt>What to do next</dt>
          <dd>{next}</dd>
        </div>
        {repeat && <div><dt>How to repeat</dt><dd>{repeat}</dd></div>}
        {undo && <div><dt>How to undo</dt><dd>{undo}</dd></div>}
      </dl>
    </ResultPanel>
  );
}

const stateCopy = {
  empty: {
    title: "No result yet",
    detail: "Nothing has been examined yet.",
    next: "Start when you're ready.",
  },
  denied: {
    title: "Access denied",
    detail: "This tool couldn't access what it needs. There's no result to show.",
    next: "Check the access instructions for this tool or go back.",
  },
  stale: {
    title: "Result out of date",
    detail: "Things may have changed since the last check. The current state is unknown.",
    next: "Run a new check when you're ready.",
  },
  unsupported: {
    title: "This set-up isn't supported",
    detail: "This tool couldn't examine this set-up. There's no result to show.",
    next: "Check which set-ups the tool supports or go back.",
  },
  offline: {
    title: "You're offline",
    detail: "This step needs a connection. There's no new result to show.",
    next: "Reconnect, then try again.",
  },
} as const;

export type ResultStateKind = keyof typeof stateCopy;

export function ResultState({ kind, next, ...panel }: PanelProps & { kind: ResultStateKind; next?: ReactNode }) {
  const copy = stateCopy[kind];
  return (
    <ResultPanel title={copy.title} {...panel}>
      <p className={styles.stateDetail}>{copy.detail}</p>
      <dl className={styles.details}>
        <div><dt>What to do next</dt><dd>{next ?? copy.next}</dd></div>
      </dl>
    </ResultPanel>
  );
}
