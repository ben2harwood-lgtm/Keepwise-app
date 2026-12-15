"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { readAnswers, setAnswers } from "../lib/first-phone/browser";
import React, { useEffect, useReducer, useRef, useState } from "react";
import {
  AGE_BANDS,
  AGE_BAND_LABELS,
  APP_IDS,
  APP_LABELS,
  CHILD_PHONES,
  CHILD_PHONE_LABELS,
  MAX_ANSWERS_FILE_CHARS,
  NO_APPS_LABEL,
  PARENT_PHONES,
  PARENT_PHONE_LABELS,
  parseAnswersFile,
  parseChoices,
  type AgeBand,
  type AppId,
  type ChildPhone,
  type FirstPhoneChoices,
  type ParentPhone,
} from "../lib/first-phone/choices";

/**
 * The four first-phone questions (KW-A2), one screen each. The answers are kept on this device only
 * and are never sent anywhere: this file makes no request of any kind.
 */

export const DEVICE_ONLY_LINE = "Your answers stay on this device. We never receive them.";
export const CHARGING_PROMPT = "Choose a charging spot together outside the bedrooms. What time will everyone put their phones there tonight?";
export const BAD_FILE_MESSAGE = "That file is not a first-phone answers file. Nothing was loaded.";

export async function readAnswersFile(file: File) {
  if (file.size > MAX_ANSWERS_FILE_CHARS) return null;
  try {
    return parseAnswersFile(await file.text());
  } catch {
    return null;
  }
}

function LoadAnswers({ onLoad }: { onLoad: (file: File) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="fp-more" onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>Load my answers from a file</summary>
      {open && (
        <label>
          Choose your first-phone answers file
          <input type="file" accept="application/json,.json" onChange={event => {
            const file = event.target.files?.[0];
            if (file) onLoad(file);
            event.target.value = "";
          }} />
        </label>
      )}
    </details>
  );
}

export const QUESTIONS = [
  "How old is the child who is getting the phone?",
  "Which phone will your child have?",
  "Which phone do you use yourself?",
  "Which of these will your child use?",
] as const;

export interface QuestionsState {
  step: number;
  restored?: boolean;
  ageBand: AgeBand | null;
  childPhone: ChildPhone | null;
  parentPhone: ParentPhone | null;
  apps: AppId[];
  noApps: boolean;
}

export type QuestionsAction =
  | { type: "age"; value: AgeBand }
  | { type: "child"; value: ChildPhone }
  | { type: "parent"; value: ParentPhone }
  | { type: "toggle-app"; id: AppId }
  | { type: "no-apps" }
  | { type: "back" }
  | { type: "restore"; choices: FirstPhoneChoices };

export const initialQuestionsState: QuestionsState = {
  step: 0, ageBand: null, childPhone: null, parentPhone: null, apps: [], noApps: false,
};

export function questionsReducer(state: QuestionsState, action: QuestionsAction): QuestionsState {
  switch (action.type) {
    case "age":
      return { ...state, ageBand: action.value, step: 1 };
    case "child":
      return { ...state, childPhone: action.value, step: 2 };
    case "parent":
      return { ...state, parentPhone: action.value, step: 3 };
    case "toggle-app":
      return {
        ...state,
        noApps: false,
        apps: state.apps.includes(action.id)
          ? state.apps.filter((id) => id !== action.id)
          : [...state.apps, action.id],
      };
    case "no-apps":
      return { ...state, apps: [], noApps: !state.noApps };
    case "back":
      return { ...state, step: Math.max(0, state.step - 1) };
    case "restore":
      return {
        step: 0,
        restored: true,
        ageBand: action.choices.ageBand,
        childPhone: action.choices.childPhone,
        parentPhone: action.choices.parentPhone,
        apps: action.choices.apps,
        noApps: action.choices.apps.length === 0,
      };
  }
}

/** The four choices once every question has an answer, checked by the same rules as the plan. */
export function choicesFrom(state: QuestionsState): FirstPhoneChoices | null {
  if (state.apps.length === 0 && !state.noApps) return null;
  return parseChoices({
    ageBand: state.ageBand,
    childPhone: state.childPhone,
    parentPhone: state.parentPhone,
    apps: state.apps,
  });
}

function Option({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className={`fp-option${selected ? " is-selected" : ""}`}
      aria-pressed={selected}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

export function FirstPhoneQuestionsView({
  state,
  onAction,
  onFinish,
  onLoad,
  problem,
}: {
  state: QuestionsState;
  onAction: (action: QuestionsAction) => void;
  onFinish: (choices: FirstPhoneChoices) => void;
  onLoad?: (file: File) => void;
  problem?: string | null;
}) {
  const { step } = state;
  const choices = choicesFrom(state);
  return (
    <div className="fp-questions">
      <p className="fp-progress">Question {step + 1} of {QUESTIONS.length}</p>
      <h2 className="fp-question" id="fp-question" tabIndex={-1}>
        {QUESTIONS[step]}
      </h2>
      {step === 0 && state.restored && <p><Link href="/plan">Return to my previous plan</Link></p>}
      {step === 0 && !state.restored && onLoad && <LoadAnswers onLoad={onLoad} />}
      {step === 0 && problem && <p className="fp-problem" role="alert">{problem}</p>}
      {step === 3 && <p className="fp-hint">Tap every one that applies.</p>}

      {step === 0 && (
        <div className="fp-options" role="group" aria-labelledby="fp-question">
          {AGE_BANDS.map((band) => (
            <Option
              key={band}
              label={AGE_BAND_LABELS[band]}
              selected={state.ageBand === band}
              onClick={() => onAction({ type: "age", value: band })}
            />
          ))}
        </div>
      )}

      {step === 1 && (
        <div className="fp-options" role="group" aria-labelledby="fp-question">
          {CHILD_PHONES.map((phone) => (
            <Option
              key={phone}
              label={CHILD_PHONE_LABELS[phone]}
              selected={state.childPhone === phone}
              onClick={() => onAction({ type: "child", value: phone })}
            />
          ))}
        </div>
      )}

      {step === 2 && (
        <div className="fp-options" role="group" aria-labelledby="fp-question">
          {PARENT_PHONES.map((phone) => (
            <Option
              key={phone}
              label={PARENT_PHONE_LABELS[phone]}
              selected={state.parentPhone === phone}
              onClick={() => onAction({ type: "parent", value: phone })}
            />
          ))}
        </div>
      )}

      {step === 3 && (
        <div className="fp-options fp-options--apps" role="group" aria-labelledby="fp-question">
          {APP_IDS.map((id) => (
            <Option
              key={id}
              label={APP_LABELS[id]}
              selected={state.apps.includes(id)}
              onClick={() => onAction({ type: "toggle-app", id })}
            />
          ))}
          <Option label={NO_APPS_LABEL} selected={state.noApps} onClick={() => onAction({ type: "no-apps" })} />
        </div>
      )}

      {step < 3 && (
        <details key={step} className="fp-more">
          <summary>Not sure yet?</summary>
          <p>
            {step === 0
              ? "Check the age band with the child’s parent or carer before choosing."
              : "Check the model on the box or receipt with the maker. If neither option fits, leave the question open."}
          </p>
          <p>While you check, try this together. {CHARGING_PROMPT}</p>
          <a href="#fp-question">Back to the question</a>
        </details>
      )}
      <div className="fp-nav">
        <button
          type="button"
          className="button button-secondary"
          disabled={step === 0}
          onClick={() => onAction({ type: "back" })}
        >
          Back
        </button>
        {step === 3 && (
          <button
            type="button"
            className="button button-primary"
            disabled={!choices}
            onClick={() => choices && onFinish(choices)}
          >
            See my plan
          </button>
        )}
      </div>
      <p className="fine">{DEVICE_ONLY_LINE}</p>
    </div>
  );
}

export const STORAGE_PROBLEM =
  "This browser could not change saved answers. Check the site data in your browser settings.";

export function FirstPhoneQuestions() {
  const [state, dispatch] = useReducer(questionsReducer, initialQuestionsState);
  const [problem, setProblem] = useState<string | null>(null);
  const router = useRouter();
  const lastStep = useRef(0);

  // Start from the answers already kept on this device, if there are any.
  useEffect(() => {
    try {
      const saved = readAnswers();
      if (saved) dispatch({ type: "restore", choices: saved });
    } catch {
      // Blocked storage does not prevent making a temporary plan.
    }
  }, []);

  // Move focus to the new question when the screen changes.
  useEffect(() => {
    if (lastStep.current === state.step) return;
    lastStep.current = state.step;
    document.getElementById("fp-question")?.focus();
  }, [state.step]);

  function finish(choices: FirstPhoneChoices) {
    try {
      setAnswers(choices);
    } catch {
      // The answers are still available in memory when storage is blocked.
    }
    router.push("/plan");
  }

  async function load(file: File) {
    const choices = await readAnswersFile(file);
    if (choices) finish(choices);
    else setProblem(BAD_FILE_MESSAGE);
  }

  return <FirstPhoneQuestionsView state={state} onAction={dispatch} onFinish={finish} onLoad={load} problem={problem} />;
}
