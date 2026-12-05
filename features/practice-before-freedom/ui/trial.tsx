"use client";

import React, { useEffect, useRef, useState } from "react";
import { validDay } from "../../../contracts/primitives";
import { formatDay } from "../../../lib/first-phone/assemble";
import { todayLocal } from "../../../lib/first-phone/progress";
import { memberButton, memberInput } from "../../../lib/member/ui";
import { adultCommitment, reviewChoices, supports, type Activity } from "./trial-options";

type TrialActivity = Activity & { label: string };
type Step = "prepare" | "rehearse" | "review";
type Review = (typeof reviewChoices)[number];

const headings: Record<Step, string> = {
  prepare: "Prepare a fictional trial",
  rehearse: "Rehearse two problems",
  review: "Review your fictional trial",
};

export function Trial({ activities }: { activities: TrialActivity[] }) {
  const [step, setStep] = useState<Step>("prepare");
  const [activityId, setActivity] = useState("");
  const [limitIndex, setLimit] = useState("");
  const [supportId, setSupport] = useState("");
  const [date, setDate] = useState("");
  const [commitment, setCommitment] = useState(false);
  const [rehearsed, setRehearsed] = useState([false, false]);
  const [review, setReview] = useState<Review | null>(null);
  const [dateError, setDateError] = useState("");
  const [showOutline, setShowOutline] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const dateInput = useRef<HTMLInputElement>(null);
  const focusHeading = useRef(false);
  const activity = activities.find(({ id }) => id === activityId);
  const limit = activity?.limits.find((_, index) => String(index) === limitIndex);
  const support = supports.find(({ id }) => id === supportId);

  function goTo(next: Step) {
    focusHeading.current = true;
    setStep(next);
  }

  useEffect(() => {
    if (focusHeading.current) {
      heading.current?.focus();
      focusHeading.current = false;
    }
  }, [step]);

  function prepare(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validDay(date) || date < todayLocal()) {
      setDateError("Choose a review date from today onwards.");
      dateInput.current?.focus();
      return;
    }
    if (activity && limit && support && commitment) {
      setReview(null);
      goTo("rehearse");
    }
  }

  function editPlan() {
    setRehearsed([false, false]);
    setReview(null);
    goTo("prepare");
  }

  return <div className="no-print">
    <p>Age, a provider’s eligibility rules and readiness are separate questions. An adult can use this exercise to discuss readiness. Use the provider’s own current rules for any real account.</p>
    <p>Choices stay in the open page. Reload to clear them.</p>
    <p><label><input type="checkbox" checked={showOutline} onChange={(event) => setShowOutline(event.currentTarget.checked)} /> Show the whole plan outline</label></p>
    {showOutline && <ol>{Object.values(headings).map((label) => <li key={label}>{label}</li>)}</ol>}
    <section aria-labelledby="h11-trial-step">
      <h2 id="h11-trial-step" ref={heading} tabIndex={-1}>{headings[step]}</h2>
      {step === "prepare" && <>
        {review?.id === "revise" && <p>{review.next}</p>}
        <form onSubmit={prepare}>
          <p>
            <label htmlFor="h11-activity">Responsibility to practise</label>
            <select required id="h11-activity" style={memberInput} value={activityId} onChange={(event) => {
              setActivity(event.currentTarget.value);
              setLimit("");
            }}>
              <option value="">Choose a responsibility</option>
              {activities.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </p>
          {activity && <p>
            <label htmlFor="h11-trial-limit">Trial limit</label>
            <select required id="h11-trial-limit" style={memberInput} value={limitIndex} onChange={(event) => setLimit(event.currentTarget.value)}>
              <option value="">Choose a limit</option>
              {activity.limits.map((item, index) => <option key={item} value={index}>{item}</option>)}
            </select>
          </p>}
          <p>
            <label htmlFor="h11-trial-support">How should the adult help?</label>
            <select required id="h11-trial-support" style={memberInput} value={supportId} onChange={(event) => setSupport(event.currentTarget.value)}>
              <option value="">Choose a way to help</option>
              {supports.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </p>
          <p>
            <label htmlFor="h11-review-date">Review date</label>
            <input required ref={dateInput} id="h11-review-date" style={memberInput} type="date" value={date}
              aria-invalid={Boolean(dateError)} aria-describedby={dateError ? "h11-date-error" : undefined}
              onChange={(event) => { setDate(event.currentTarget.value); setDateError(""); }} />
          </p>
          {dateError && <p id="h11-date-error" role="alert">{dateError}</p>}
          <p>{adultCommitment}</p>
          <p><label><input type="checkbox" required checked={commitment} onChange={(event) => setCommitment(event.currentTarget.checked)} /> Include this adult commitment in the example</label></p>
          <button className="button button-primary" style={memberButton}>Continue to rehearsal</button>
        </form>
      </>}
      {step === "rehearse" && activity && support && <>
        <p>{support.instruction}</p>
        {activity.problems.map(({ situation, next }, index) => <fieldset key={situation} style={{ minWidth: 0, margin: "1rem 0" }}>
          <legend style={{ maxWidth: "100%" }}>{situation}</legend>
          <details open={support.id === "example" ? true : undefined}><summary>Practice response</summary><p>{next}</p></details>
          <p><label><input type="checkbox" checked={rehearsed[index]} onChange={(event) => {
            const checked = event.currentTarget.checked;
            setRehearsed((current) => current.map((value, position) => position === index ? checked : value));
          }} /> I rehearsed this problem</label></p>
          {rehearsed[index] && <p>Marked complete by you</p>}
        </fieldset>)}
        <p>Once you’ve rehearsed both problems, decide whether to try the fictional plan. You can also keep practising or change the plan.</p>
        <p><button type="button" className="button button-primary" style={memberButton} disabled={!rehearsed.every(Boolean)}
          onClick={() => goTo("review")}>Choose to try this plan</button></p>
        <p><button type="button" className="button button-secondary" style={memberButton} onClick={editPlan}>Change the plan</button></p>
      </>}
      {step === "review" && activity && limit && support && <TrialReview activity={activity.label} limit={limit} support={support.label}
        date={date} review={review} onReview={(choice) => {
          if (choice.id === "revise") {
            editPlan();
            setReview(choice);
          } else {
            setReview(choice);
          }
        }} onReset={editPlan} onReconsider={() => setReview(null)} />}
    </section>
    <p><a href="/library/x/independence-ladder">Back to the Independence Ladder</a> · <a href="/library/practice/independence-review">Open the existing practice conversation</a></p>
    <p><a href="https://www.nspcc.org.uk/keeping-children-safe/online-safety/children-phones-online-safety/">NSPCC guidance on readiness and check-ins</a> · Consulted 27 November 2026</p>
  </div>;
}

function TrialReview({ activity, limit, support, date, review, onReview, onReset, onReconsider }: {
  activity: string; limit: string; support: string; date: string; review: Review | null;
  onReview: (review: Review) => void; onReset: () => void; onReconsider: () => void;
}) {
  const result = useRef<HTMLParagraphElement>(null);
  const firstChoice = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef(false);

  useEffect(() => {
    if (review) result.current?.focus();
    else if (moveFocus.current) firstChoice.current?.focus();
    moveFocus.current = false;
  }, [review]);

  return <>
    <dl>
      <dt>Responsibility</dt><dd>{activity}</dd>
      <dt>Limit</dt><dd>{limit}</dd>
      <dt>Support</dt><dd>{support}</dd>
      <dt>Review date</dt><dd><time dateTime={date}>{formatDay(date)}</time></dd>
      <dt>Adult commitment</dt><dd>{adultCommitment}</dd>
    </dl>
    {review ? <>
      <p ref={result} tabIndex={-1}><strong>Your choice</strong> {review.label}. {review.next}</p>
      <p>{review.id === "end"
        ? <button type="button" className="button button-secondary" style={memberButton} onClick={onReset}>Prepare a new trial from this example</button>
        : <button type="button" className="button button-secondary" style={memberButton} onClick={() => { moveFocus.current = true; onReconsider(); }}>Review the trial again</button>}</p>
    </> : <>
      <p>Talk about what felt manageable and what support would help. You can review early, including when either person wants to stop.</p>
      {reviewChoices.map((choice, index) => <p key={choice.id}><button ref={index === 0 ? firstChoice : undefined}
        type="button" className="button button-secondary" style={memberButton}
        onClick={() => onReview(choice)}>{choice.label}</button></p>)}
    </>}
  </>;
}
