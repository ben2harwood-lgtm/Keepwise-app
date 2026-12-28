"use client";

import { useRouter } from "next/navigation";
import { answersNow, changeAnswers, clearedSince, markShown, setTabAnswers } from "../lib/first-phone/browser";
import { inTurn } from "../lib/first-phone/lock";
import { onLeaving, onStoredChange } from "../lib/first-phone/stored-change";
import React, { useEffect, useReducer, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { OFFLINE_QUESTIONS } from "./OfflineNote";
import {
  AGE_BANDS,
  PLAN_AGE_HINT,
  PLAN_AGE_LABELS,
  APP_IDS,
  APP_LABELS,
  CHILD_PHONES,
  CHILD_PHONE_LABELS,
  NO_APPS_LABEL,
  MAX_ANSWERS_FILE_CHARS,
  PARENT_PHONES,
  PARENT_PHONE_LABELS,
  STORAGE_KEY,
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

export const QUESTIONS = [
  "How old is the child who is getting the phone?",
  "Which phone will your child have?",
  "Which phone do you use yourself?",
  "Which of these will your child use?",
] as const;

export interface QuestionsState {
  step: number;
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
  | { type: "restore"; choices: FirstPhoneChoices }
  | { type: "forget" };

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
        ageBand: action.choices.ageBand,
        childPhone: action.choices.childPhone,
        parentPhone: action.choices.parentPhone,
        apps: action.choices.apps,
        noApps: action.choices.apps.length === 0,
      };
    case "forget":
      return initialQuestionsState;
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

function Option({ label, selected, disabled, onClick }: { label: string; selected: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className={`fp-option${selected ? " is-selected" : ""}`}
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function LoadAnswers({ onLoad, disabled }: { onLoad: (file: File) => void; disabled: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  return <div className="fp-small-actions">
    <button type="button" className="button button-secondary" disabled={disabled} onClick={() => input.current?.click()}>Load my answers</button>
    <input ref={input} type="file" accept="application/json,.json" hidden aria-hidden="true" tabIndex={-1} onChange={(event) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) onLoad(file);
    }} />
  </div>;
}

export function FirstPhoneQuestionsView({
  state,
  onAction,
  onFinish,
  problem,
  tabNote,
  onLoad,
  opening = false,
}: {
  state: QuestionsState;
  onAction: (action: QuestionsAction) => void;
  onFinish: (choices: FirstPhoneChoices, press?: { detail: number }) => void;
  problem?: string | null;
  /** Server-made: said before the first answer, while answers last only as long as this tab (keep-switch.ts). */
  tabNote?: React.ReactNode;
  /** Opens the plan from a downloaded answers file. */
  onLoad?: (file: File) => void;
  /** The plan is on its way, made from the answers as they are, so none can be changed. */
  opening?: boolean;
}) {
  const { step } = state;
  const choices = choicesFrom(state);
  return (
    <div className="fp-questions">
      <p className="fp-progress">Question {step + 1} of {QUESTIONS.length}</p>
      <h2 className="fp-question" id="fp-question" tabIndex={-1}>
        {QUESTIONS[step]}
      </h2>
      {step === 0 && <p className="fp-hint">{PLAN_AGE_HINT}</p>}
      {step === 3 && <p className="fp-hint">Tap every one that applies.</p>}

      {step === 0 && (
        <div className="fp-options" role="group" aria-labelledby="fp-question">
          {AGE_BANDS.map((band) => (
            <Option
              key={band}
              label={PLAN_AGE_LABELS[band]}
              selected={state.ageBand === band}
              disabled={opening}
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
              disabled={opening}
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
              disabled={opening}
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
              disabled={opening}
              onClick={() => onAction({ type: "toggle-app", id })}
            />
          ))}
          <Option label={NO_APPS_LABEL} selected={state.noApps} disabled={opening} onClick={() => onAction({ type: "no-apps" })} />
        </div>
      )}

      <div className="fp-nav">
        <button
          type="button"
          className="button button-secondary"
          disabled={step === 0 || opening}
          onClick={() => onAction({ type: "back" })}
        >
          Back
        </button>
        {step === 3 && (
          <button
            type="button"
            className="button button-primary"
            disabled={!choices || opening}
            onClick={(event) => choices && onFinish(choices, event)}
          >
            See my plan
          </button>
        )}
      </div>
      {problem && <p className="fp-problem" role="alert">{problem}</p>}
      <p className="fine">{DEVICE_ONLY_LINE}</p>
      {tabNote}
      {step === 0 && onLoad && <LoadAnswers onLoad={onLoad} disabled={opening} />}
    </div>
  );
}

export const BAD_FILE_MESSAGE = "That file is not a first-phone answers file. Nothing was loaded.";
/** The browser couldn't read the file, so nothing is known about what is in it. The page gives its own words once approved. */
export const UNREAD_FILE_MESSAGE = "Nothing was loaded.";
/** The answers in a file the parent chose, or why there are none. */
export async function answersInFile(file: File): Promise<FirstPhoneChoices | "not-answers" | "unread"> {
  if (file.size > MAX_ANSWERS_FILE_CHARS) return "not-answers";
  try { return parseAnswersFile(await file.text()) ?? "not-answers"; } catch { return "unread"; }
}
export const STORAGE_PROBLEM =
  "This browser could not change saved answers. Check the site data in your browser settings.";

/**
 * How long after the screen changes a press is ignored. The next question's answers appear where the last ones were,
 * so the second press of a quick double press would otherwise answer the next question too.
 */
export const SETTLE_MS = 500;
const MOVES: ReadonlySet<QuestionsAction["type"]> = new Set(["age", "child", "parent", "back"]);

export function FirstPhoneQuestions({ tabNote, unreadFile, cleared }: {
  tabNote?: React.ReactNode;
  unreadFile?: string | null;
  /** Said when "See my plan" was pressed on answers that another tab has cleared. Null until approved. */
  cleared?: string | null;
} = {}) {
  const [state, dispatch] = useReducer(questionsReducer, initialQuestionsState);
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  // From when the plan starts to open until this page goes. If the plan can't come, the browser leaves for its address.
  const [opening, setOpening] = useState(false);
  const lastStep = useRef(0);
  // A timer, not the clock: a page clock held still (or set back) must never block answering.
  const settling = useRef(false);
  function act(action: QuestionsAction) {
    if (settling.current) return;
    // Answering by hand replaces a file that is still being read.
    loading.current++;
    if (MOVES.has(action.type)) {
      settling.current = true;
      window.setTimeout(() => { settling.current = false; }, SETTLE_MS);
    }
    dispatch(action);
    setProblem(null);
  }

  // The kept answers this parent began from. Only those may be replaced at the end.
  const started = useRef<string | null>(null);
  // Whether these questions were filled in from answers this browser held.
  const filled = useRef(false);
  // The newest file chosen. An older one, or one still being read when the parent goes on without it, is dropped.
  const loading = useRef(0);
  // Set while this page is put aside by the browser: its answers have gone, and it starts again when it comes back.
  const left = useRef(false);

  function forget() {
    loading.current++;
    filled.current = false;
    started.current = null;
    dispatch({ type: "forget" });
    setProblem(null);
    setOpening(false);
  }

  /** Starts from the answers already kept on this device, if there are any. */
  function fill() {
    // Storage that can't be read does not prevent making a temporary plan.
    const now = answersNow();
    started.current = now.started;
    filled.current = now.choices !== null;
    if (now.choices) dispatch({ type: "restore", choices: now.choices });
    if (now.started !== null) markShown(now.started);
  }

  useEffect(() => {
    // A page brought back by Back or Forward starts afresh, as after a reload. Drawn at once, because the browser may set
    // the page aside straight after this (Astra roll-29 Q03 J01-2).
    const stop = onLeaving(() => { left.current = true; flushSync(forget); });
    return () => { stop(); loading.current++; };
  }, []);

  useEffect(() => {
    fill();
    return onStoredChange(() => {
      if (left.current) {
        left.current = false;
        return fill();
      }
      // Cleared since in another tab, even if other answers were saved after that: they go from here too.
      const { choices, problem } = answersNow();
      if (!filled.current || (!clearedSince(started.current) && (choices || problem))) return;
      forget();
      fill();
    }, [STORAGE_KEY]);
  }, []);

  // Move focus to the new question when the screen changes.
  useEffect(() => {
    if (lastStep.current === state.step) return;
    lastStep.current = state.step;
    document.getElementById("fp-question")?.focus();
  }, [state.step]);

  async function finish(choices: FirstPhoneChoices) {
    loading.current++;
    // What these answers were made from, as it was when the parent pressed.
    const from = started.current;
    try {
      const saved = await inTurn((alone) => changeAnswers(choices, from, alone));
      if (saved === "gone") {
        forget();
        fill();
        setProblem(cleared ?? null);
        return;
      }
      // Pressed again, after being offline or going back, these are the answers it began from.
      started.current = saved.started;
      filled.current = true;
    } catch {
      // The answers are still available in memory when storage is blocked.
    }
    openPlan();
  }

  function openPlan() {
    // /plan needs a connection to open; offline, stay here rather than land on the browser's error page.
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setProblem(OFFLINE_QUESTIONS);
      return;
    }
    setProblem(null);
    setOpening(true);
    router.push("/plan");
  }

  async function load(file: File) {
    const mine = ++loading.current;
    const loaded = await answersInFile(file);
    if (mine !== loading.current) return;
    if (loaded === "unread") return setProblem(unreadFile || UNREAD_FILE_MESSAGE);
    if (loaded === "not-answers") return setProblem(BAD_FILE_MESSAGE);
    // Something saved here can't be read. The file's answers still open in this tab, and the plan page says so.
    try { setTabAnswers(loaded); } catch { /* Held in this tab all the same. */ }
    // The questions show the same answers, in case the plan can't open yet.
    filled.current = true;
    dispatch({ type: "restore", choices: loaded });
    openPlan();
  }

  // Only the second press of a double press on the last answer is dropped (it lands on See my plan as the screen
  // changes). A separate press, however soon, opens the plan.
  return <FirstPhoneQuestionsView state={state} onAction={act}
    onFinish={(choices, press) => { if (!(settling.current && (press?.detail ?? 1) > 1)) void finish(choices); }} problem={problem}
    opening={opening} tabNote={tabNote} onLoad={(file) => { void load(file); }} />;
}
