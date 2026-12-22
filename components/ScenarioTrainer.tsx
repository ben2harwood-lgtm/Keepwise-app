"use client";

import React, { useEffect, useId, useReducer, useRef, type Ref } from "react";
import { printPage } from "../lib/files/output";

/** Generic mechanism only. Supplied content must have its own release clearance. */
export interface TrainerChoice {
  readonly id: string;
  readonly text: string;
  readonly feedback: string;
  readonly routeOut?: boolean;
}

export interface TrainerScenario {
  readonly id: string;
  readonly title: string;
  readonly setup: string;
  readonly prompt: string;
  readonly choices: readonly TrainerChoice[];
  readonly habit: string;
  readonly routeOut: string;
}

type ActiveExercise = { scenarioId: string; contentKey: string };
export type ScenarioTrainerState =
  | { stage: "intro" }
  | { stage: "stopped" }
  | ({ stage: "choices" } & ActiveExercise)
  | ({ stage: "feedback" | "route-out"; choiceId: string } & ActiveExercise);

export type ScenarioTrainerAction =
  | { type: "start"; scenarioId: string }
  | { type: "choose"; choiceId: string }
  | { type: "retry" }
  | { type: "stop" }
  | { type: "reset" };

export const initialScenarioTrainerState: ScenarioTrainerState = { stage: "intro" };

function uniqueById<T extends { readonly id: string }>(items: readonly T[], id: string): T | undefined {
  const matches = items.filter((item) => item.id === id);
  return matches.length === 1 ? matches[0] : undefined;
}

function hasDistinctChoices(scenario: TrainerScenario): boolean {
  return scenario.choices.length > 0 && new Set(scenario.choices.map((choice) => choice.id)).size === scenario.choices.length;
}

/** Bind the selection to its actual wording, even if a parent reuses an ID. */
function contentKey(scenario: TrainerScenario): string {
  return JSON.stringify([
    scenario.id, scenario.title, scenario.setup, scenario.prompt,
    scenario.choices.map((choice) => [choice.id, choice.text, choice.feedback, !!choice.routeOut]),
    scenario.habit, scenario.routeOut,
  ]);
}

function currentState(
  scenarios: readonly TrainerScenario[],
  state: ScenarioTrainerState,
): ScenarioTrainerState {
  if (state.stage === "intro" || state.stage === "stopped") return state;
  const scenario = uniqueById(scenarios, state.scenarioId);
  if (!scenario || contentKey(scenario) !== state.contentKey) {
    return state.stage === "route-out" ? { stage: "stopped" } : initialScenarioTrainerState;
  }
  if (state.stage === "choices") return state;
  const choice = uniqueById(scenario.choices, state.choiceId);
  if (!choice) return initialScenarioTrainerState;
  const stage = choice.routeOut ? "route-out" : "feedback";
  return state.stage === stage ? state : { ...state, stage };
}

/** Bounded, in-memory transitions shared by the UI and branch tests. */
export function transitionScenarioTrainer(
  scenarios: readonly TrainerScenario[],
  previous: ScenarioTrainerState,
  action: ScenarioTrainerAction,
): ScenarioTrainerState {
  if (action.type === "stop") return { stage: "stopped" };
  if (action.type === "reset") return initialScenarioTrainerState;
  const state = currentState(scenarios, previous);
  // A route-out or stop cannot silently continue through an old click handler.
  if (state.stage === "route-out" || state.stage === "stopped") return state;
  if (action.type === "start" && state.stage === "intro") {
    const scenario = uniqueById(scenarios, action.scenarioId);
    if (!scenario || !hasDistinctChoices(scenario)) return state;
    return { stage: "choices", scenarioId: scenario.id, contentKey: contentKey(scenario) };
  }
  if (action.type === "choose" && state.stage === "choices") {
    const scenario = uniqueById(scenarios, state.scenarioId)!;
    const choice = uniqueById(scenario.choices, action.choiceId);
    if (!choice) return state;
    return { ...state, stage: choice.routeOut ? "route-out" : "feedback", choiceId: choice.id };
  }
  if (action.type === "retry" && state.stage === "feedback") {
    return { stage: "choices", scenarioId: state.scenarioId, contentKey: state.contentKey };
  }
  return state;
}

export interface ScenarioTrainerProps {
  readonly scenarios: readonly TrainerScenario[];
  readonly footer?: string;
}

interface ScenarioTrainerViewProps extends ScenarioTrainerProps {
  readonly state: ScenarioTrainerState;
  readonly onAction: (action: ScenarioTrainerAction) => void;
  readonly headingId: string;
  readonly headingRef?: Ref<HTMLHeadingElement>;
  readonly onPrint?: () => void;
}

/** Stateless view also permits isolated rendering without a customer route. */
export function ScenarioTrainerView({
  scenarios, footer, state: previous, onAction, headingId, headingRef, onPrint,
}: ScenarioTrainerViewProps) {
  const state = currentState(scenarios, previous);
  const scenario = "scenarioId" in state ? uniqueById(scenarios, state.scenarioId) : undefined;
  const choice = scenario && "choiceId" in state ? uniqueById(scenario.choices, state.choiceId) : undefined;
  const title = state.stage === "stopped" ? "Exercise stopped" : scenario?.title ?? "Choose an exercise";

  return (
    <section className="scenario-trainer" aria-labelledby={headingId}>
      <style>{`
        .scenario-trainer__print { display: none; }
        @media print {
          .scenario-trainer__screen { display: none !important; }
          .scenario-trainer__print { display: block !important; }
          .scenario-trainer__print li { break-inside: avoid; margin-bottom: 1rem; }
        }
      `}</style>
      <div className="scenario-trainer__screen no-print">
        <h2 id={headingId} tabIndex={-1} ref={headingRef}>{title}</h2>
        <p><a href="/emergency">Free official help and emergency routes</a></p>

        {state.stage === "intro" ? (
          <>
            <p>Choose an exercise to work through together. You can stop at any point.</p>
            {previous !== state ? <p role="status">The exercise has changed. Choose it again to start with the current wording.</p> : null}
            {scenarios.length === 0 ? <p>No exercises are available.</p> : (
              <ul style={{ paddingLeft: 20 }}>
                {scenarios.map((item, index) => (
                  <li key={`${item.id}-${index}`} style={{ marginBottom: 12 }}>
                    <button
                      className="button button-secondary"
                      type="button"
                      disabled={!hasDistinctChoices(item) || !uniqueById(scenarios, item.id)}
                      onClick={() => onAction({ type: "start", scenarioId: item.id })}
                    >{item.title}</button>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : null}

        {state.stage === "stopped" ? (
          <p>You can leave this exercise here or start again when you want to return.</p>
        ) : null}

        {scenario && state.stage === "choices" ? (
          <>
            <p>{scenario.setup}</p>
            <fieldset>
              <legend>{scenario.prompt}</legend>
              <ul style={{ paddingLeft: 20 }}>
                {scenario.choices.map((item, index) => (
                  <li key={`${item.id}-${index}`} style={{ margin: "12px 0" }}>
                    <button
                      className="button button-secondary"
                      style={{ textAlign: "left", whiteSpace: "normal" }}
                      type="button"
                      disabled={!uniqueById(scenario.choices, item.id)}
                      onClick={() => onAction({ type: "choose", choiceId: item.id })}
                    >{item.text}</button>
                  </li>
                ))}
              </ul>
            </fieldset>
          </>
        ) : null}

        {scenario && choice ? (
          <div aria-live="polite" aria-atomic="true">
            <p><strong>Your choice:</strong> {choice.text}</p>
            <h3>{state.stage === "route-out" ? "Stop the exercise and use the help route" : "Consider this"}</h3>
            <p>{choice.feedback}</p>
            <p><strong>Habit to take away:</strong> {scenario.habit}</p>
            <p><strong>Help route:</strong> {scenario.routeOut}</p>
            <p><a href="/emergency">Open the free official-help routes</a></p>
            {state.stage === "feedback" ? (
              <button className="button button-secondary" type="button" onClick={() => onAction({ type: "retry" })}>
                Try another choice
              </button>
            ) : null}
          </div>
        ) : null}

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 24 }}>
          {state.stage !== "stopped" ? (
            <button className="button button-secondary" type="button" onClick={() => onAction({ type: "stop" })}>
              Stop exercise
            </button>
          ) : null}
          {state.stage !== "intro" ? (
            <button className="button button-secondary" type="button" onClick={() => onAction({ type: "reset" })}>
              {state.stage === "feedback" ? "Choose another exercise" : "Start again"}
            </button>
          ) : null}
          {scenario && onPrint ? (
            <button className="button button-secondary" type="button" data-kw-print onClick={onPrint}>
              Print exercise and feedback
            </button>
          ) : null}
        </div>
      </div>

      {scenario ? (
        <article className="scenario-trainer__print" aria-label="Printable exercise and feedback">
          <h2>{scenario.title}</h2>
          <p>{scenario.setup}</p>
          <h3>{scenario.prompt}</h3>
          <ol>{scenario.choices.map((item, index) => (
            <li key={`${item.id}-${index}`}>
              <p>{item.text}</p>
              <p><strong>Feedback:</strong> {item.feedback}</p>
              {item.routeOut ? <p><strong>Stop the exercise and use the help route below.</strong></p> : null}
            </li>
          ))}</ol>
          <p><strong>Habit to take away:</strong> {scenario.habit}</p>
          <p><strong>Help route:</strong> {scenario.routeOut}</p>
          <p><a href="/emergency">Free official help and emergency routes (online)</a></p>
        </article>
      ) : null}
      {footer ? <p className="fine">{footer}</p> : null}
    </section>
  );
}

export function ScenarioTrainer(props: ScenarioTrainerProps) {
  const [state, dispatch] = useReducer(
    (previous: ScenarioTrainerState, action: ScenarioTrainerAction) =>
      transitionScenarioTrainer(props.scenarios, previous, action),
    initialScenarioTrainerState,
  );
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(false);
  useEffect(() => {
    if (mounted.current) headingRef.current?.focus();
    mounted.current = true;
  }, [state]);

  return <ScenarioTrainerView
    {...props}
    state={state}
    onAction={dispatch}
    headingId={headingId}
    headingRef={headingRef}
    onPrint={() => void printPage()}
  />;
}
