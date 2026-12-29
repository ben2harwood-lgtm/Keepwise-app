"use client";

import React, { useEffect, useRef, useState } from "react";
import { WatchedDevice } from "../../../components/safety/WatchedDevice";
import { TOOL_SAFETY_LINES } from "../../../lib/safety/tool-lines";
import type { SimulationState } from "../../academy/sim/logic/player";
import { adultNotes, boundaries, exits, helpLeads, makePractice, situations, urgentHelpLink } from "../practice";
import styles from "./companion.module.css";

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
    <WatchedDevice />
    <p>Adult practice with imaginary apps. Decide what the person could do. You can talk it through without describing anyone's relationships or chats.</p>
    <section className={`kw-glass ${styles.notes}`} aria-labelledby="companion-notes">
      <h2 id="companion-notes">Before you start</h2>
      <ul>{adultNotes.map((note) => <li key={note}>{note}</li>)}</ul>
      <h3 id="companion-help">{helpLeads.heading}</h3>
      {/* shared-words.md items 0, 4, 13 and 20, word for word. Emergency wording: Astra, then Ben. */}
      {/* Self-harm help first, so 101 never comes before urgent mental health help (Astra roll-84 Q01 J01-1). */}
      <p><strong>{helpLeads.selfHarm}</strong> {TOOL_SAFETY_LINES.SELF_HARM}</p>
      <p>{TOOL_SAFETY_LINES.POLICE}</p>
      <p>{TOOL_SAFETY_LINES.NI_101}</p>
      <p><strong>{helpLeads.grooming}</strong> {TOOL_SAFETY_LINES.GROOMING_NOW}</p>
      <p><a href="/emergency">{urgentHelpLink}</a></p>
    </section>
    <h2 ref={heading} tabIndex={-1} aria-describedby={state?.stage === "feedback" || state?.stage === "exit"
      ? "companion-feedback" : undefined}>{situation?.label ?? "Choose a story"}</h2>
    {!active && <div className={styles.choices}>{situations.map((example, index) =>
      <button key={example.id} type="button" className={`button button-secondary ${styles.button}`}
        onClick={() => change({ index, state: practicePlayers[index].start() })}>{example.label}</button>)}</div>}
    {active && situation && <section aria-label={situation.label}>
      {state?.stage === "choices" && <fieldset>
        <legend>{state.prompt}</legend>
        <div className={styles.choices}>{state.choices.map(({ id, text }) =>
          <button key={id} type="button" className={`button button-secondary ${styles.button}`} onClick={() =>
            change({ ...active, state: practicePlayers[active.index].transition(state, { type: "choose", nodeId: state.nodeId, choiceId: id }) })
          }>{text}</button>)}</div>
      </fieldset>}
      <div id="companion-feedback">
        {state?.stage === "feedback" && <p>{state.feedback}</p>}
        {state?.stage === "exit" && <p>{state.feedback}</p>}
        {/* shared-words.md item 11, beside the secrecy story's feedback, so "don't delete a worrying chat" (CLM-3557)
            never reads as keeping a sexual image of a child. */}
        {situation.id === "secrecy" && (state?.stage === "feedback" || state?.stage === "exit") &&
          <p><strong>{TOOL_SAFETY_LINES.IMAGE_WARNING}</strong></p>}
      </div>
      <p className={styles.actions}>{state?.stage === "feedback" && <button type="button" className={`button button-primary ${styles.button}`}
        onClick={() => change({ ...active, state: practicePlayers[active.index].transition(state,
          { type: "continue", nodeId: state.nodeId, choiceId: state.choiceId }) })}>Continue</button>}
      <button type="button" className={`button button-secondary ${styles.button}`}
        onClick={() => change(undefined)}>{state?.stage === "exit" ? "Choose another story" : "Leave this story"}</button></p>
    </section>}
    <section className={styles.card} aria-labelledby="companion-card-title">
    <h2 id="companion-card-title">Boundary and exit card</h2>
    <label>Boundary to try <select value={boundary} onChange={(event) => setBoundary(event.target.value)}>
      <option value="">Choose a boundary</option>
      {boundaries.map((choice) => <option key={choice}>{choice}</option>)}
    </select></label>
    <label>What to do when you want to step away <select value={exit} onChange={(event) => setExit(event.target.value)}>
      <option value="">Choose an exit</option>
      {exits.map((choice) => <option key={choice}>{choice}</option>)}
    </select></label>
    <p className={styles.actions}><button type="button" className={`button button-primary ${styles.button}`} aria-expanded={showCard}
      aria-controls="companion-exit-card" onClick={() => setShowCard(!showCard)}>{showCard ? "Hide" : "Show"} card</button>
    <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => {
      setActive(undefined);
      setBoundary("");
      setExit("");
      setShowCard(false);
    }}>Clear choices</button></p>
    <div id="companion-exit-card" className={`kw-glass ${styles.exitCard}`} hidden={!showCard}>
      <ul><li>{boundary || "Boundary still open"}</li><li>{exit || "Exit still open"}</li></ul>
    </div>
    </section>
    <p><a href={source.url} rel="noreferrer">UNICEF policy brief on AI companions</a> · source checked {source.consulted}</p>
  </>;
}
