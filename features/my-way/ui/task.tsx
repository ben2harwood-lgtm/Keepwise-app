"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { sliceReaders } from "../../_shell/generated-state";
import { formatDay } from "../../../lib/first-phone/assemble";
import { todayLocal } from "../../../lib/first-phone/progress";
import { useMember } from "../../../lib/member/browser";
import type { MemberSchema } from "../../../lib/member/types";
import { emptyTask, formats, readSlice, supports } from "../state";
import { firstPhoneReviewDate, formatLabels, reviewTask, supportLabels } from "../task";
import styles from "./task.module.css";

export function MyWayTask({ schema }: { schema: MemberSchema }) {
  const extendedSchema = useMemo(() => ({ ...schema, sliceReaders: { ...sliceReaders, "my-way": readSlice } }), [schema]);
  const { state, ready, message, update } = useMember(extendedSchema);
  const saved = state.version === 2 ? readSlice(state.slices["my-way"]) ?? emptyTask : emptyTask;
  const [offline, setOffline] = useState(false);
  const [share, setShare] = useState(false);
  const [sharing, setSharing] = useState<string[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusStep = useRef(false);
  useEffect(() => {
    const check = () => { setOffline(!window.navigator.onLine); };
    check();
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    return () => {
      window.removeEventListener("online", check);
      window.removeEventListener("offline", check);
    };
  }, []);
  useEffect(() => {
    if (!focusStep.current) return;
    focusStep.current = false;
    heading.current?.focus();
  }, [saved.step, saved.format]);

  function save(change: (current: typeof emptyTask) => typeof emptyTask) {
    update((current) => current.version === 2 ? { ...current, slices: {
      ...current.slices, "my-way": change(readSlice(current.slices["my-way"]) ?? emptyTask),
    } } : current);
  }

  const oneStep = saved.format === "one-step";
  const simple = saved.format !== "full";
  const steps = oneStep ? reviewTask.steps.slice(saved.step, saved.step + 1) : reviewTask.steps;
  const support = (option: typeof supports[number]) => saved.supports.includes(option);
  const shareOptions = [formatLabels[saved.format], ...saved.supports.map((option) => supportLabels[option])];

  return <div className={simple ? `${styles.task} ${styles.simple}` : styles.task}>
    <h2>{reviewTask.title}</h2>
    <p role="status">{offline ? "This browser reports that it is offline. This open page can save choices in this browser. Other pages might need a connection."
      : "This task saves choices in this browser only."}</p>
    <fieldset disabled={!ready}>
      <legend>How would you like to use this task?</legend>
      {formats.map((format) => <label key={format} className={styles.choice}>
        <input type="radio" name="my-way-format" checked={saved.format === format} onChange={() => {
          setSharing([]); setShare(false); save((current) => ({ ...current, format }));
        }} /> {formatLabels[format]}
      </label>)}
    </fieldset>
    <details>
      <summary>Choose extra support</summary>
      <fieldset disabled={!ready}>
        <legend>Show these while I use the task</legend>
        {supports.map((option) => <label key={option} className={styles.choice}>
          <input type="checkbox" checked={support(option)} onChange={(event) => {
            const checked = event.currentTarget.checked;
            setSharing([]);
            setShare(false);
            save((current) => ({ ...current, supports: checked
              ? [...current.supports.filter((value) => value !== option), option]
              : current.supports.filter((value) => value !== option) }));
          }} /> {supportLabels[option]}
        </label>)}
      </fieldset>
    </details>
    {support("example") && <p><strong>Example.</strong> {reviewTask.example}</p>}
    {support("key-words") && <p><strong>Key words.</strong> {reviewTask.keyWords}</p>}
    {support("rehearse") && <p><strong>Practice.</strong> {reviewTask.rehearsal}</p>}
    {support("phrases") && <ul aria-label="Phrases you can use">{reviewTask.phrases.map((phrase) => <li key={phrase}>{phrase}</li>)}</ul>}
    {support("helper") && <p><strong>Optional helper.</strong> {reviewTask.helper}</p>}
    <ol start={oneStep ? saved.step + 1 : 1}>
      {steps.map((step) => <li key={step.title}>
        <h3 ref={oneStep ? heading : undefined} tabIndex={oneStep ? -1 : undefined}>{step.title}</h3>
        <p>{simple ? step.simple : step.detail}</p>
        {"href" in step && <p><a href={step.href}>{step.link}</a></p>}
      </li>)}
    </ol>
    {oneStep && <div className={styles.actions}>
      <button type="button" className="button button-secondary" disabled={!ready || saved.step === 0} onClick={() => {
        focusStep.current = true; save((current) => ({ ...current, step: Math.max(0, current.step - 1) }));
      }}>Back one step</button>
      <button type="button" className={saved.step === reviewTask.steps.length - 1 ? "button button-secondary" : "button button-primary"} disabled={!ready || saved.step === reviewTask.steps.length - 1} onClick={() => {
        focusStep.current = true; save((current) => ({ ...current, step: Math.min(reviewTask.steps.length - 1, current.step + 1) }));
      }}>Next step</button>
    </div>}
    {(!oneStep || saved.step === reviewTask.steps.length - 1) && <div className={styles.actions}>
      <button type="button" className="button button-primary" disabled={!ready} onClick={() => save((current) => ({ ...current, reviewOn: firstPhoneReviewDate(todayLocal()) }))}>
        Save a date in 30 days
      </button>
      <button type="button" className="button button-secondary" disabled={!ready || !saved.reviewOn} onClick={() => save((current) => ({ ...current, reviewOn: null }))}>
        Clear saved date
      </button>
    </div>}
    <p aria-live="polite">{saved.reviewOn && <>Saved recheck <time dateTime={saved.reviewOn}>{formatDay(saved.reviewOn)}</time>.</>} {message}</p>
    <details onToggle={(event) => { if (!event.currentTarget.open) { setShare(false); setSharing([]); } }}>
      <summary>Make a note of the support you chose</summary>
      <fieldset>
        <legend>Choose what to put in the note</legend>
        {shareOptions.map((label) => <label key={label} className={styles.choice}>
          <input type="checkbox" checked={sharing.includes(label)} onChange={(event) => {
            setSharing(event.currentTarget.checked ? [...sharing, label] : sharing.filter((value) => value !== label));
            setShare(false);
          }} /> {label}
        </label>)}
      </fieldset>
      <div className={styles.actions}><button type="button" className="button button-secondary" disabled={!sharing.length} onClick={() => setShare(true)}>Show note to copy</button></div>
      {share && sharing.length > 0 && <p role="status">{sharing.join(". ")}.</p>}
    </details>
  </div>;
}
