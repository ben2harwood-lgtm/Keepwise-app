"use client";

import React, { useEffect, useRef, useState } from "react";
import { memberButton } from "../../../lib/member/ui";
import type { SimulationState } from "../../academy/sim/logic/player";
import { illustrationVersion, settingsPractice } from "../logic/practice";

export default function SettingsPracticeScreen() {
  const [state, setState] = useState<SimulationState | null>(() => settingsPractice.ok ? settingsPractice.start() : null);
  const [plainText, setPlainText] = useState(false);
  const moveFocus = useRef(false);
  const choicesHeading = useRef<HTMLHeadingElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const choices = state?.stage === "choices" ? state : null;
  const result = state?.stage === "exit" ? state : null;

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    (result ? resultHeading : choicesHeading).current?.focus();
  }, [result]);

  function tryChoice(choiceId: string) {
    if (!settingsPractice.ok || !choices) return;
    const action = { nodeId: choices.nodeId, choiceId };
    const choice = settingsPractice.transition(choices, { type: "choose", ...action });
    moveFocus.current = true;
    setState(settingsPractice.transition(choice, { type: "continue", ...action }));
  }

  return <section aria-label="Fictional purchase approval setting">
    <p><strong>Simulation.</strong> A practice choice cannot change a setting on a real device.</p>
    <p><label style={{ display: "inline-flex", alignItems: "center", minHeight: 44, gap: "0.5rem" }}><input type="checkbox" checked={plainText} onChange={(event) => setPlainText(event.currentTarget.checked)} /> Show the steps in plain text</label></p>
    {plainText ? <ol>
      <li>Choose whether a pretend purchase should need approval.</li>
      <li>Read what happens when the fictional family member tries to buy the add-on.</li>
      <li>Try the other setting and compare what changes.</li>
    </ol> : <figure>
      <p><strong>Practice shop</strong>, then <strong>Approval setting</strong>, then <strong>Purchase outcome</strong>.</p>
      <figcaption>Practice illustration, version {illustrationVersion}</figcaption>
    </figure>}
    <div hidden={result !== null}>
      <h2 tabIndex={-1} ref={choicesHeading}>Choose a practice setting</h2>
      {choices ? <>
        <p>{choices.prompt}</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          {choices.choices.map((choice) => <button type="button" className="button button-secondary" style={memberButton} key={choice.id} onClick={() => tryChoice(choice.id)}>
            {choice.text}
          </button>)}
        </div>
      </> : !result && <p>This practice is unavailable.</p>}
    </div>
    <section aria-labelledby="kw129-result" hidden={!result}>
      <h2 id="kw129-result" ref={resultHeading} tabIndex={-1}>Pretend result</h2>
      {result && <>
        <p><strong>{result.prompt}</strong></p>
        <p>{result.feedback}</p>
        <button type="button" className="button button-secondary" style={memberButton} onClick={() => {
          if (!settingsPractice.ok) return;
          moveFocus.current = true;
          setState(settingsPractice.start());
        }}>Try the other practice setting</button>
      </>}
    </section>
    <p>For a real Android device, check <a href="https://support.google.com/googleplay/answer/15775086?co=GENIE.Platform%3DAndroid&hl=en-GB" rel="noreferrer">Google Play’s official purchase approval instructions</a>.
      {" "}Last checked <time dateTime="2026-11-27">27 November 2026</time>.</p>
  </section>;
}
