"use client";

import React, { useEffect, useRef, useState } from "react";
import { memberButton, memberInput } from "../../../lib/member/ui";
import type { SimulationState } from "../../academy/sim/logic/player";
import { boundaries, exits, makePractice, situations } from "../practice";

const source = { url: "https://www.unicef.org/media/181131/file/UNICEF-When-AI-becomes-friend-policy-brief-2026.pdf", consulted: "2026-11-27" };

const practicePlayers = situations.map(makePractice);

export default function AICompanionBoundaries() {
  const [active, setActive] = useState<{ index: number; state: SimulationState }>();
  const [boundary, setBoundary] = useState("");
  const [exit, setExit] = useState("");
  const [showCard, setShowCard] = useState(false);

  const heading = useRef<HTMLHeadingElement>(null);
  const focus = useRef(false);

  useEffect(() => {
    if (focus.current) heading.current?.focus();
    focus.current = false;
  }, [active]);

  function change(next?: typeof active) {
    focus.current = true;
    setActive(next);
  }

  const situation = active && situations[active.index];
  const state = active?.state;
  return <>
    <p>Adult practice with imaginary apps. Decide what the person could do. You can talk it through without describing anyone's relationships or chats.</p>
    <h2 ref={heading} tabIndex={-1} aria-describedby={state?.stage === "feedback" || state?.stage === "exit"
      ? "companion-feedback" : undefined}>{situation?.label ?? "Choose a story"}</h2>
    {!active && <ul>{situations.map((example, index) => <li key={example.id}>
      <button type="button" className="button button-secondary" style={memberButton}
        onClick={() => change({ index, state: practicePlayers[index].start() })}>{example.label}</button>
    </li>)}</ul>}
    {active && situation && <section aria-label={situation.label}>
      {state?.stage === "choices" && <fieldset style={{ minInlineSize: 0 }}>
        <legend>{state.prompt}</legend>
        <ul>{state.choices.map(({ id, text }) => <li key={id}>
          <button type="button" className="button button-secondary" style={memberButton} onClick={() =>
            change({ ...active, state: practicePlayers[active.index].transition(state, { type: "choose", nodeId: state.nodeId, choiceId: id }) })
          }>{text}</button>
        </li>)}</ul>
      </fieldset>}
      <div id="companion-feedback">
        {state?.stage === "feedback" && <p>{state.feedback}</p>}
        {state?.stage === "exit" && <p>{state.feedback}</p>}
      </div>
      {state?.stage === "feedback" && <button type="button" className="button" style={memberButton}
        onClick={() => change({ ...active, state: practicePlayers[active.index].transition(state,
          { type: "continue", nodeId: state.nodeId, choiceId: state.choiceId }) })}>Continue</button>}{" "}
      <button type="button" className="button button-secondary" style={memberButton}
        onClick={() => change(undefined)}>{state?.stage === "exit" ? "Choose another story" : "Leave this story"}</button>
    </section>}
    <h2>Boundary and exit card</h2>
    <label>Boundary to try <select style={memberInput} value={boundary} onChange={(event) => setBoundary(event.target.value)}>
      <option value="">Choose a boundary</option>
      {boundaries.map((choice) => <option key={choice}>{choice}</option>)}
    </select></label>
    <label>What to do when you want to step away <select style={memberInput} value={exit} onChange={(event) => setExit(event.target.value)}>
      <option value="">Choose an exit</option>
      {exits.map((choice) => <option key={choice}>{choice}</option>)}
    </select></label>
    <p><button type="button" className="button" style={memberButton} aria-expanded={showCard}
      aria-controls="companion-exit-card" onClick={() => setShowCard(!showCard)}>{showCard ? "Hide" : "Show"} card</button>{" "}
    <button type="button" className="button button-secondary" style={memberButton} onClick={() => {
      setActive(undefined);
      setBoundary("");
      setExit("");
      setShowCard(false);
    }}>Clear choices</button></p>
    <div id="companion-exit-card" hidden={!showCard}>
      <ul><li>{boundary || "Boundary still open"}</li><li>{exit || "Exit still open"}</li></ul>
    </div>
    <p><a href={source.url}>UNICEF policy brief on AI companions</a> · source checked {source.consulted}</p>
  </>;
}
