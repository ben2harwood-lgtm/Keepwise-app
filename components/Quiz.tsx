"use client";

import React, { useEffect, useReducer, useRef } from "react";
import Link from "next/link";
import { flushSync } from "react-dom";
import { forgetOnLeave } from "@/features/library-search/ui/forget";
import { quizQuestions } from "@/lib/quiz-data";
import { initialQuizState, quizReducer, quizSnapshot, type QuizAction, type QuizState } from "@/lib/quiz-result";

/** Answers stay in component memory; no API, analytics, URL or storage writes. */
export function Quiz({ prices }: { prices: string }) {
  const [state, dispatch] = useReducer(quizReducer, undefined, initialQuizState);
  const heading = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(false);
  // Leaving clears the answers, as the page says, so the Back button can't bring them back to somebody else.
  useEffect(() => forgetOnLeave(window, () => flushSync(() => dispatch({ type: "reset" }))), []);
  useEffect(() => {
    if (mounted.current && heading.current) {
      // Keep keyboard focus visible instead of letting default focus scrolling
      // place the heading underneath the sticky site header.
      heading.current.focus({ preventScroll: true });
      heading.current.scrollIntoView({ block: "center", behavior: "instant" });
    }
    mounted.current = true;
  }, [state]);
  return <QuizView prices={prices} state={state} onAction={dispatch} headingRef={heading} />;
}

export function QuizView({ state, onAction, headingRef, prices }: {
  prices: string;
  state: QuizState; onAction: (action: QuizAction) => void;
  headingRef?: React.Ref<HTMLHeadingElement>;
}) {
  const snapshot = state.step === quizQuestions.length ? quizSnapshot(state.answers) : null;
  const question = quizQuestions[state.step];
  const reset = <button type="button" onClick={() => onAction({ type: "reset" })}>Reset check</button>;
  if (state.step === quizQuestions.length && !snapshot) return (
    <div className="card"><h2 ref={headingRef} tabIndex={-1}>Please check your selections</h2>
      <p>A complete set of eight supported choices is needed for a snapshot.</p>{reset}</div>
  );
  return (
    <div className="card" id="quizCard">
      <div className="progress" role="progressbar" aria-label="Question progress"
        aria-valuemin={0} aria-valuemax={8} aria-valuenow={snapshot ? 8 : state.step}>
        <span style={{ width: `${snapshot ? 100 : Math.round(state.step / 8 * 100)}%` }} />
      </div>
      <p className="fine">Free, with no account or purchase. Your answers stay on this page and are cleared when you reset or leave.</p>
      {snapshot ? <>
        <p className="eyebrow">Your snapshot</p>
        <h2 ref={headingRef} tabIndex={-1} className="section-title" style={{ color: snapshot.result.colour }}>{snapshot.result.label}</h2>
        <p>This band comes from the eight choices below. First steps prioritise the settings and conversations you marked for attention; equal priorities follow question order.</p>
        <h3>First steps</h3>
        {snapshot.actions.length ? <ol>{snapshot.actions.map((item) => <li key={item.question}>
          <p><strong>{item.action}</strong></p><p>Because you selected: {item.label}</p>
          <p className="fine">{item.prompt}</p>
        </li>)}</ol> : <p>Keep that door open: thank them for telling you when something goes wrong. Your selections show no additional gaps in these seven practical areas.</p>}
        <h3>Review or edit your answers</h3>
        <ol>{snapshot.selections.map((item) => <li key={item.question}>
          <p>{item.prompt} <strong>{item.label}</strong></p>
          <button type="button" onClick={() => onAction({ type: "edit", question: item.question })}
            aria-label={`Edit question ${item.question + 1}`}>Edit answer</button>
        </li>)}</ol>
        <p>This is educational guidance, not a safeguarding assessment or guarantee of safety. If something is happening now, see the <Link href="/emergency">emergency signpost</Link>.</p>
        <h3>What the paid package adds</h3>
        <p data-kw-buy>{prices} Membership renews automatically unless you cancel. It adds the wider household plan, guides, conversation scripts and printables. Checkout, fulfilment and launch review are still pending; a fully working personal plan is not currently promised here.</p>
        <p role="status">Snapshot email is currently unavailable. We are not collecting email addresses or marketing consent here. You can use these results without email.</p>
        <button type="button" disabled aria-describedby="quiz-email-note">Email unavailable</button>
        <p id="quiz-email-note" className="fine">No email has been sent or queued.</p>
      </> : question ? <>
        <p className="eyebrow">Question {state.step + 1} of {quizQuestions.length}</p>
        <h2 ref={headingRef} tabIndex={-1} className="section-title" id="quiz-question">{question.q}</h2>
        <div className="option-list" role="group" aria-labelledby="quiz-question">
          {question.a.map(([label], index) => <button key={index} type="button" className="option"
            aria-pressed={state.answers[state.step] === index}
            onClick={() => onAction({ type: "choose", question: state.step, index })}>{label}</button>)}
        </div>
        <p className="fine">Choose an answer to continue. You can go back or edit any choice before resetting.</p>
      </> : <p>Please reset to start again.</p>}
      <div style={{ marginTop: 24 }}>
        <button type="button" disabled={state.step === 0} onClick={() => onAction({ type: "back" })}>Back</button>{" "}{reset}
      </div>
    </div>
  );
}
