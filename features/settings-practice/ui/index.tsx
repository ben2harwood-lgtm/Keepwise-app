"use client";

import React, { useEffect, useRef, useState } from "react";
import { memberButton } from "../../../lib/member/ui";
import type { SimulationState } from "../../academy/sim/logic/player";
import { settingsPractice } from "../logic/practice";
import styles from "./practice.module.css";

export default function SettingsPracticeScreen() {
  const [state, setState] = useState<SimulationState | null>(() => settingsPractice.ok ? settingsPractice.start() : null);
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
    <p><strong>An adult runs this, alone or with a young person.</strong> A practice choice cannot change a setting on a real device.</p>
    <h2>How the practice works</h2>
    <ol>
      <li>Choose what should happen when a pretend purchase is made.</li>
      <li>Read what happens when the fictional family member tries to buy the add-on.</li>
      <li>Start again and try a different choice to compare.</li>
    </ol>
    <div hidden={result !== null}>
      <h2 tabIndex={-1} ref={choicesHeading}>Choose what to do</h2>
      {choices ? <>
        <p>{choices.prompt}</p>
        <div className={styles.choices}>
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
        }}>Start again</button>
      </>}
    </section>
    <p>For a real Android device, check <a href="https://support.google.com/googleplay/answer/15775086?co=GENIE.Platform%3DAndroid&hl=en-GB" rel="noreferrer">Google Play’s official purchase approval instructions</a>.
      {" "}Last checked <time dateTime="2026-11-27">27 November 2026</time>.</p>
  </section>;
}
