"use client";

import React, { useId, useState } from "react";
import { memberButton, memberInput } from "../../../lib/member/ui";
import { ResultCard } from "../../_kit/result";
import { reviewGroups, reviews, reviewSources, sourcesConsulted } from "../guidance";
import { addReview, findReview, markReviewTask, planItems, taskStatuses, type PrivacyPlan } from "../plan";
import styles from "./privacy.module.css";
import { printPage } from "../../../lib/files/output";

export default function PrivacyReviewScreen() {
  const inputId = useId();
  const [active, setActive] = useState("");
  const [plan, setPlan] = useState<PrivacyPlan>({});
  const review = findReview(active);
  const items = planItems(plan);
  const complete = items.filter((item) => item.status === "complete");
  const remaining = items.filter((item) => item.status !== "complete");

  function choose(value: string) {
    const selection = findReview(value);
    setActive(selection?.id ?? "");
    if (selection) setPlan((current) => addReview(current, selection.id));
  }

  return <>
    <p><strong>Draft adult practice · fictional choices only.</strong> Rehearse a review of your own account, your own public exposure or a device you own and manage. Do not inspect another person, trace an identity from a face, scan, contact a provider or change a real setting during this practice. No credentials are needed.</p>
    <p>Version and availability may be unknown. If the model, version, account or region differs, a permission is denied, or you are offline, leave the step as unavailable or unknown. Official pages need a connection; this checklist cannot check them or your settings. A manual tick records your choice, not a changed setting or a successful removal. Removal is not guaranteed.</p>
    <div className={styles.selection + " no-print"}>
      <p>Try the checklist with a fictional setup. Choose only options here. Keep account names, places and device details out of the checklist.</p>
      <label htmlFor={inputId}>Choose a review</label>
      <select id={inputId} value={active} style={memberInput} onChange={(event) => choose(event.target.value)}>
        <option value="">Choose an account, page or device</option>
        {Object.entries(reviewGroups).map(([category, label]) => <optgroup key={category} label={label}>
          {reviews.filter((item) => item.group === category).map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}
        </optgroup>)}
      </select>
    </div>
    {review && <section className={styles.guide + " no-print"} aria-labelledby={inputId + "-guide"}>
      <h2 id={inputId + "-guide"}>{review.title}</h2>
      <p><strong>Applies to</strong> {review.applies}</p>
      <p>{review.limits}</p>
      {review.tasks.map((task) => {
        const input = `${inputId}-${task.id}`;
        return <div className={styles.task} key={task.id}>
          <label htmlFor={input}>{task.title}</label>
          <p id={input + "-details"}>{task.instruction}</p>
          <select id={input} aria-describedby={input + "-details"} style={memberInput}
            value={plan[review.id]?.[task.id] ?? "pending"}
            onChange={(event) => {
              const value = event.target.value;
              setPlan((current) => markReviewTask(current, review.id, task.id, value));
            }}>
            {taskStatuses.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>;
      })}
      <p><strong>Official sources</strong> · consulted <time dateTime={sourcesConsulted}>27 November 2026</time></p>
      <p>This is the recorded consultation date, not a provider update date, a device test or content approval. The current version and availability have not been checked by this practice.</p>
      <ul className={styles.sources}>
        {review.sources.map((id) => {
          const source = reviewSources[id];
          return <li key={id}><a href={source.href} target="_blank" rel="noreferrer">{source.title} (opens a new tab)</a></li>;
        })}
      </ul>
    </section>}
    {!review && !items.length && <p className="no-print">For the existing guides, see the <a href="/library/playbooks/privacy-footprint">digital footprint guide</a> and the <a href="/library/playbooks/room-by-room">room-by-room setup guide</a>.</p>}
    {items.length > 0 && <ResultCard
      title="Your review plan"
      examined="The checklist choices made on this page."
      observations={complete.map((item) => ({ id: item.id, mode: "self-reported", text: `${item.title} · ${item.reviewTitle}` }))}
      unknown="The underlying settings, provider access and outcomes are unknown to this tool. Removal is not guaranteed. For removal requests, check the original page and the search result separately."
      next={remaining.length ? <ul className={styles.remaining}>
        {remaining.map((item) => <li key={item.id}>
          <span>{item.title} · {item.reviewTitle}</span>
          <small>{item.status === "unknown" ? "Unavailable or unknown" : "To review"}</small>
        </li>)}
      </ul> : "Keep your review plan if you want a reminder."}
      repeat="Review again after changing a device, account or app version."
      actions={<div className={styles.actions + " no-print"}>
        <button type="button" className="button button-primary" style={memberButton} data-kw-print onClick={() => void printPage()}>
          Print or save as PDF
        </button>
        <button type="button" className="button button-secondary" style={memberButton} onClick={() => {
          setActive("");
          setPlan({});
          document.getElementById(inputId)?.focus();
        }}>
          Clear this review
        </button>
      </div>}
    />}
  </>;
}
