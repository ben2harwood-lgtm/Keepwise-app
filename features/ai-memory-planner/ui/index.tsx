"use client";

import React, { useState } from "react";
import { memberButton, memberInput } from "../../../lib/member/ui";
import styles from "./planner.module.css";
import { makePlan, stages, surfaces, updateReview, type Review, type Stage } from "../plan";

export default function AIMemoryPlanner() {
  const [review, setReview] = useState<Review>({});
  const [showPlan, setShowPlan] = useState(false);

  return <>
    <p>Use an imaginary adult ChatGPT web account. Choose what the adult can say about each task. Plan and workspace options vary. You can leave any item unknown.</p>
    <p>This preview reads no chats, files or account settings. Seeing a change in a settings screen tells you about that screen. What the model retains remains unknown.</p>
    <div className={styles.surfaces}>{surfaces.map(({ id, title, task, observation, limit, source }) => <details key={id} className={`kw-glass ${styles.surface}`}>
      <summary>{title}</summary>
      <p>{task}</p>
      <p>{limit}</p>
      <p id={`${id}-example`}>Example observation. {observation}</p>
      <label>
        Evidence for {title[0].toLowerCase() + title.slice(1)}
        <select style={memberInput} value={review[id] ?? "unexamined"} aria-describedby={`${id}-example`}
          onChange={(event) => setReview(updateReview(review, id, event.currentTarget.value as Stage))}>
          {stages.map(([stage, label]) => <option key={stage} value={stage}>{label}</option>)}
        </select>
      </label>
      <p><a href={source.url}>OpenAI Help Center · {title}</a> · source checked {source.consulted}</p>
    </details>)}</div>
    <p className={styles.actions}><button type="button" className="button button-primary" style={memberButton}
      aria-expanded={showPlan} aria-controls="memory-review-plan" onClick={() => setShowPlan(!showPlan)}>
      {showPlan ? "Hide" : "Show"} review plan
    </button>
    <button type="button" className="button button-secondary" style={memberButton}
      onClick={() => { setReview({}); setShowPlan(false); }}>Clear choices</button></p>
    <section hidden={!showPlan} className={`kw-glass ${styles.plan}`} id="memory-review-plan" aria-labelledby="memory-review-title">
      <h2 id="memory-review-title">Fictional review plan</h2>
      <dl>{makePlan(review).map(({ id, title, label, observation }) => <React.Fragment key={id}>
        <dt><strong>{title}</strong></dt><dd>{label}{observation && <>. {observation}</>}</dd>
      </React.Fragment>)}</dl>
    </section>
  </>;
}
