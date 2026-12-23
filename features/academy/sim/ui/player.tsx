"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Simulation } from "../../../../contracts/simulation";
import { memberButton } from "../../../../lib/member/ui";
import type { SimulationAction, SimulationState } from "../logic/player";
import { prepareSimulation } from "./records";

export type SimulationOption = { label: string; simulation: Simulation; together: boolean };
type Session = { optionIndex: number; state: SimulationState; tried: boolean };

const exitTitles = {
  completed: "End of exercise",
  inconclusive: "The decision can wait",
  "stop-and-seek-help": "Stop the exercise",
} as const;

export function SimulationPlayer({ options }: { options: readonly SimulationOption[] }) {
  const prepared = useMemo(() => options.map(({ simulation }) => prepareSimulation(simulation)), [options]);
  const [session, setSession] = useState<Session>();
  const [usedRestricted, setUsedRestricted] = useState<readonly string[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusHeading = useRef(false);
  const headingId = useId();

  useEffect(() => {
    if (!focusHeading.current) return;
    focusHeading.current = false;
    heading.current?.focus();
  }, [session]);

  function change(next?: Session) {
    focusHeading.current = true;
    setSession(next);
  }

  function start(optionIndex: number) {
    const entry = prepared[optionIndex];
    if (!entry || usedRestricted.includes(identity(entry.simulation))) return;
    change({ optionIndex, state: entry.player.start(), tried: false });
  }

  const current = session ? prepared[session.optionIndex] : null;
  if (!session || !current) return <section aria-labelledby={headingId}>
    <h2 id={headingId} ref={heading} tabIndex={-1}>Choose how to practise</h2>
    <p>Use the pretend story. You can pause or leave at any point.</p>
    <ul style={{ display: "grid", gap: "0.5rem", paddingLeft: "1.25rem" }}>
      {options.map(({ label, together }, index) => {
        const entry = prepared[index];
        const alreadyTried = entry && usedRestricted.includes(identity(entry.simulation));
        return <li key={label}>
          <button type="button" className="button button-secondary" style={memberButton}
            disabled={!entry || Boolean(alreadyTried)} onClick={() => start(index)}>
            {together ? "Discuss together" : "Practise on your own"} · {label}
          </button>
          {!entry && <span> This version is unavailable.</span>}
          {alreadyTried && <span> Choose a different version.</span>}
        </li>;
      })}
    </ul>
  </section>;

  const { state } = session;
  const { simulation, player } = current;
  const { label, together } = options[session.optionIndex];
  const title = state.stage === "choices" ? "Choose what happens next" : state.stage === "feedback" ? "Consider this"
    : state.stage === "paused" ? "Exercise paused" : state.stage === "stopped" ? "Exercise stopped" : exitTitles[state.outcome];
  const playing = state.stage === "choices" || state.stage === "feedback";
  const ended = state.stage === "exit" || state.stage === "stopped";
  const retryAllowed = simulation.replay === "allowed" || !session.tried;

  function act(action: SimulationAction) {
    if (!session || !current) return;
    const next = player.transition(session.state, action);
    if (next === session.state) return;
    if (action.type === "choose" && simulation.replay !== "allowed" && !session.tried) {
      const key = identity(simulation);
      setUsedRestricted((previous) => [...previous, key]);
    }
    change({ ...session, state: next, tried: session.tried || action.type === "choose" });
  }

  return <section lang={simulation.content.locale} aria-labelledby={headingId}>
    <h2>{simulation.content.title}</h2>
    <p>{together ? "Discuss together" : "On your own"} · {label} · UK English</p>
    {simulation.notice && <p>{simulation.notice}</p>}
    <h3 id={headingId} ref={heading} tabIndex={-1}
      aria-describedby={state.stage === "feedback" || state.stage === "exit" ? `${headingId}-feedback` : undefined}>{title}</h3>

    {state.stage === "choices" && <>
      {state.feedback && <p>{state.feedback}</p>}
      {together && <p id={`${headingId}-discussion`}>Take turns saying what you’d like to know. Then agree on one choice to try in the story.</p>}
      <fieldset style={{ minInlineSize: 0 }} aria-describedby={together ? `${headingId}-discussion` : undefined}>
        <legend>{state.prompt}</legend>
        <ul style={{ display: "grid", gap: "0.75rem", paddingLeft: "1.25rem" }}>
          {state.choices.map(({ id, text }) => <li key={id}>
            <button type="button" className="button button-secondary" style={{ ...memberButton, textAlign: "left" }}
              onClick={() => act({ type: "choose", nodeId: state.nodeId, choiceId: id })}>{text}</button>
          </li>)}
        </ul>
      </fieldset>
    </>}

    {state.stage === "feedback" && <p id={`${headingId}-feedback`}>{state.feedback}</p>}
    {state.stage === "paused" && <p role="status">Keep this page open to pick up where you paused.</p>}
    {state.stage === "stopped" && <p>Your current choice has been cleared.</p>}
    {state.stage === "exit" && <>
      <div id={`${headingId}-feedback`}><p>{state.prompt}</p><p>{state.feedback}</p></div>
      {state.outcome === "stop-and-seek-help" ? <p><a href="/emergency">Open the free official help routes</a></p>
        : together && <p>Take turns naming one thing that helped the club decide.</p>}
    </>}

    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "1rem" }}>
      {state.stage === "feedback" && <>
        <button type="button" className="button" style={memberButton}
          onClick={() => act({ type: "continue", nodeId: state.nodeId, choiceId: state.choiceId })}>Continue</button>
        {state.canRetry && retryAllowed && <button type="button" className="button button-secondary" style={memberButton}
          onClick={() => act({ type: "retry", nodeId: state.nodeId, choiceId: state.choiceId })}>Try another choice</button>}
      </>}
      {playing && <button type="button" className="button button-secondary" style={memberButton}
        onClick={() => act({ type: "pause" })}>Pause exercise</button>}
      {state.stage === "paused" && <button type="button" className="button" style={memberButton}
        onClick={() => act({ type: "resume" })}>Resume exercise</button>}
      {!ended && <button type="button" className="button button-secondary" style={memberButton}
        onClick={() => act({ type: "stop" })}>Stop exercise</button>}
      {ended && retryAllowed && <button type="button" className="button button-secondary" style={memberButton}
        onClick={() => start(session.optionIndex)}>Start again</button>}
      {ended && <button type="button" className="button button-secondary" style={memberButton}
        onClick={() => change()}>Exit exercise</button>}
    </div>
  </section>;
}

function identity(simulation: Simulation) {
  const { id, version, locale, variant } = simulation.content;
  return `${id}:${version}:${locale}:${variant}`;
}
