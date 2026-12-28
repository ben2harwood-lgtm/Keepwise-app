"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Simulation } from "../../../../contracts/simulation";
import styles from "../../../../components/academy/academy.module.css";
import type { SimulationAction, SimulationState } from "../logic/player";
import { prepareSimulation } from "./records";
import { Ending, Prompt } from "./text";
import { Numbers } from "../../../../components/safety/Dial";

export type SimulationOption = { label: string; simulation: Simulation; together: boolean };
type Session = { optionIndex: number; state: SimulationState; tried: boolean };

const exitTitles = {
  completed: "The end of this story",
  inconclusive: "The story stops here",
  "stop-and-seek-help": "Time to stop and get help",
} as const;

const main = `button button-primary ${styles.button}`;
const quiet = `button button-secondary ${styles.button} ${styles.quiet}`;

/** Plays one text story. Choices stay in memory and go when the page closes. `title` replaces the content's own title. */
export function SimulationPlayer({ options, title: heading2 }: { options: readonly SimulationOption[]; title?: string }) {
  const prepared = useMemo(() => options.map(({ simulation }) => prepareSimulation(simulation)), [options]);
  const [session, setSession] = useState<Session>();
  const [usedRestricted, setUsedRestricted] = useState<readonly string[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusHeading = useRef(false);
  const headingId = useId();

  useEffect(() => {
    if (!focusHeading.current) return;
    focusHeading.current = false;
    heading.current?.focus({ preventScroll: true });
    // Show the scene from its heading down, not a heading at the foot of a small phone.
    heading.current?.scrollIntoView?.({ block: "start", behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [session]);

  function change(next?: Session) {
    focusHeading.current = true;
    setSession(next);
  }

  /** Some stories ask for a different version before a second go. That only holds while there is one left to try. */
  function blocked(simulation: Simulation) {
    return usedRestricted.includes(identity(simulation))
      && prepared.some((entry) => entry && !usedRestricted.includes(identity(entry.simulation)));
  }

  function start(optionIndex: number) {
    const entry = prepared[optionIndex];
    if (!entry || blocked(entry.simulation)) return;
    change({ optionIndex, state: entry.player.start(), tried: false });
  }

  const current = session ? prepared[session.optionIndex] : null;
  if (!session || !current) return <section className={styles.glass} aria-labelledby={headingId}>
    <h2 id={headingId} ref={heading} tabIndex={-1} className={styles.h2}>{heading2 ?? "Choose how to practise"}</h2>
    <p>The story is made up. You can pause or stop at any point.</p>
    {options[0]?.simulation.notice && <p><Numbers>{options[0].simulation.notice}</Numbers></p>}
    <ul className={styles.choices}>
      {options.map(({ label, together }, index) => {
        const entry = prepared[index];
        const alreadyTried = entry && blocked(entry.simulation);
        return <li key={`${label}-${together}`}>
          <button type="button" className={index === 0 ? main : quiet}
            disabled={!entry || Boolean(alreadyTried)} onClick={() => start(index)}>
            {together ? "Discuss together" : "Practise on your own"}{label && ` · ${label}`}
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
  const title = state.stage === "choices" ? "What would you do?" : state.stage === "feedback" ? "Think about this"
    : state.stage === "paused" ? "Paused" : state.stage === "stopped" ? "You stopped the story" : exitTitles[state.outcome];
  const playing = state.stage === "choices" || state.stage === "feedback";
  const ended = state.stage === "exit" || state.stage === "stopped";
  const retryAllowed = !blocked(simulation);
  const picked = state.stage === "feedback"
    && simulation.nodes.find(({ id }) => id === state.nodeId)?.choices.find(({ id }) => id === state.choiceId)?.text;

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

  return <section className={styles.glass} lang={simulation.content.locale} aria-labelledby={headingId}>
    <h2 className={styles.h2}>{heading2 ?? simulation.content.title}</h2>
    <p className={styles.small}>{together ? "Discuss together" : "On your own"}{label && ` · ${label}`}</p>
    <h3 id={headingId} ref={heading} tabIndex={-1} className={`${styles.h3} ${styles.playHeading}`}
      aria-describedby={state.stage === "paused" || state.stage === "stopped" ? undefined : `${headingId}-text`}>{title}</h3>

    {state.stage === "choices" && <>
      {state.feedback && <p><Numbers>{state.feedback}</Numbers></p>}
      <Prompt id={`${headingId}-text`} prompt={state.prompt} />
      {together && <p className={styles.small}>Take turns to say what you’d like to know. Then pick one to try. Nobody has to answer.</p>}
      <ul className={styles.choices} aria-label="Your choices">
        {state.choices.map(({ id, text }) => <li key={id}>
          <button type="button" className={`${quiet} ${styles.choice}`}
            onClick={() => act({ type: "choose", nodeId: state.nodeId, choiceId: id })}>{text}</button>
        </li>)}
      </ul>
    </>}

    {state.stage === "feedback" && <div id={`${headingId}-text`} className={styles.prompt}>
      {picked && <p className={styles.small}>You chose: {picked}</p>}
      <p className={styles.message}><Numbers>{state.feedback}</Numbers></p>
    </div>}
    {state.stage === "paused" && <p>Keep this page open to pick up where you paused.</p>}
    {state.stage === "stopped" && <p>Your choices have been cleared.</p>}
    {state.stage === "exit" && <>
      <Ending id={`${headingId}-text`} prompt={state.prompt} feedback={state.feedback} />
      {state.outcome === "stop-and-seek-help" ? <p><a href="/emergency">Open the free official help routes</a></p>
        : together && <p>If you like, name one thing that helped you decide.</p>}
    </>}

    <div className={`${styles.row} ${styles.playControls}`}>
      {state.stage === "feedback" && <>
        <button type="button" className={main}
          onClick={() => act({ type: "continue", nodeId: state.nodeId, choiceId: state.choiceId })}>Continue</button>
        {state.canRetry && retryAllowed && <button type="button" className={quiet}
          onClick={() => act({ type: "retry", nodeId: state.nodeId, choiceId: state.choiceId })}>Try another choice</button>}
      </>}
      {state.stage === "paused" && <button type="button" className={main} onClick={() => act({ type: "resume" })}>Carry on</button>}
      {playing && <button type="button" className={quiet} onClick={() => act({ type: "pause" })}>Pause</button>}
      {!ended && <button type="button" className={quiet} onClick={() => act({ type: "stop" })}>Stop</button>}
      {ended && retryAllowed && <button type="button" className={main}
        onClick={() => start(session.optionIndex)}>Start again</button>}
      {ended && <button type="button" className={quiet} onClick={() => change()}>Leave the story</button>}
    </div>
  </section>;
}

function identity(simulation: Simulation) {
  const { id, version, locale, variant } = simulation.content;
  return `${id}:${version}:${locale}:${variant}`;
}
