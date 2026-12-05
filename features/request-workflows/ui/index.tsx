"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import type { Workflow } from "../../../contracts/workflow";
import { requestWorkflowPreview } from "../preview";
import { viewWorkflow } from "../runner";
import styles from "./workflows.module.css";

type Run = { workflow: Workflow; history: string[] };

export function RequestWorkflowRunner({ workflows }: { workflows: readonly Workflow[] }) {
  const [run, setRun] = useState<Run | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const hasInteracted = useRef(false);
  const headingId = useId();

  useEffect(() => {
    if (hasInteracted.current) heading.current?.focus();
  }, [run]);

  function go(next: Run | null) {
    hasInteracted.current = true;
    setRun(next);
  }

  if (!workflows.length) return <p>No request checks are available.</p>;
  if (!run) {
    return <section className={styles.panel} aria-labelledby={headingId}>
      <h2 id={headingId} ref={heading} tabIndex={-1}>Choose a request</h2>
      <ul className={styles.options}>
        {workflows.map((workflow) => <li key={workflow.id}>
          <button type="button" onClick={() => go({ workflow, history: [] })}>{workflow.title}</button>
        </li>)}
      </ul>
    </section>;
  }

  const { workflow, history } = run;
  const view = viewWorkflow(workflow, history);
  if (!view) {
    return <section className={styles.panel} aria-labelledby={headingId}>
      <h2 id={headingId} ref={heading} tabIndex={-1}>This step is unavailable</h2>
      <button type="button" onClick={() => go(null)}>Choose a request</button>
    </section>;
  }
  const { step, selections } = view;

  return <section className={styles.panel} aria-labelledby={headingId}>
    <p className={styles.context}>{workflow.title}</p>
    {history.length === 0 && <p>{workflow.scope}</p>}
    <h2 id={headingId} ref={heading} tabIndex={-1}>{step.prompt}</h2>
    {step.guidance && <p>{step.guidance}</p>}
    {step.choices.length > 0 && <ul className={styles.options} aria-labelledby={headingId}>
      {step.choices.map((choice) => <li key={choice.id}>
        <button type="button" onClick={() => go({ workflow, history: [...history, choice.id] })}>
          {choice.label}
        </button>
      </li>)}
    </ul>}
    {step.completion && selections.length > 0 && <aside className={styles.summary}>
      <h3>Your choices</h3>
      <ul>{selections.map((selection, index) => <li key={index}>{selection}</li>)}</ul>
    </aside>}
    <div className={styles.actions}>
      {history.length > 0 && <button type="button" onClick={() => go({ workflow, history: history.slice(0, -1) })}>
        Back
      </button>}
      <button type="button" onClick={() => go(null)}>Clear and choose again</button>
    </div>
  </section>;
}

export default function RequestWorkflowsPreview() {
  return <>
    <p>Try the steps with a fictional book club message.</p>
    <RequestWorkflowRunner workflows={[requestWorkflowPreview]} />
  </>;
}
