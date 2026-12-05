"use client";

import React, { useEffect, useRef, useState } from "react";
import { memberButton, memberInput } from "../../../lib/member/ui";
import type { SimulationAction, SimulationState } from "../../academy/sim/logic/player";
import { makeOpportunityPlayer, opportunities } from "../opportunities";

const recruitment = { url: "https://www.reportfraud.police.uk/recruitment-scams/", consulted: "2026-11-27" };
const muling = { url: "https://www.reportfraud.police.uk/money-muling/", consulted: "2026-11-27" };
const payments = { url: "https://www.takefive-stopfraud.org.uk/protect-yourself/invoice-and-mandate/", consulted: "2026-11-27" };

const opportunityPlayers = opportunities.map(makeOpportunityPlayer);

export default function FirstEarningsLab() {
  const [active, setActive] = useState<{ index: number; state: SimulationState }>();
  const [hold, setHold] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const focus = useRef(false);

  useEffect(() => {
    if (focus.current) heading.current?.focus();
    focus.current = false;
  }, [active]);

  const entry = active && opportunities[active.index];
  const state = active?.state;

  function act(action: SimulationAction) {
    if (!entry || !active) return;
    focus.current = true;
    setActive({ ...active, state: opportunityPlayers[active.index].transition(active.state, action) });
  }

  function leave() {
    focus.current = true;
    setActive(undefined);
    setHold("");
  }

  return <>
    <p>Try the offers together. Look at the proposed work and what the sender asks for next. Each example is fictional.</p>
    <section aria-labelledby="earnings-step">
      <h2 id="earnings-step" tabIndex={-1} ref={heading}
        aria-describedby={state?.stage === "feedback" || state?.stage === "exit" ? "earnings-feedback" : undefined}>{entry?.title ?? "Choose an opportunity"}</h2>
      {!entry && <ul>{opportunities.map(({ id, title }, index) => <li key={id}>
        <button type="button" className="button button-secondary" style={memberButton}
          onClick={() => { focus.current = true; setActive({ index, state: opportunityPlayers[index].start() }); }}>{title}</button>
      </li>)}</ul>}
      {state?.stage === "choices" && <fieldset style={{ minInlineSize: 0 }}>
        <legend>{state.prompt}</legend>
        <ul>{state.choices.map(({ id, text }) => <li key={id}>
          <button type="button" className="button button-secondary" style={memberButton}
            onClick={() => act({ type: "choose", nodeId: state.nodeId, choiceId: id })}>{text}</button>
        </li>)}</ul>
      </fieldset>}
      <div id="earnings-feedback">
        {state?.stage === "feedback" && <p>{state.feedback}</p>}
        {state?.stage === "exit" && <><p>{state.prompt}</p><p>{state.feedback}</p></>}
      </div>
      {state?.stage === "feedback" && <button type="button" className="button" style={memberButton}
        onClick={() => act({ type: "continue", nodeId: state.nodeId, choiceId: state.choiceId })}>Continue</button>}{" "}
      {entry && <button type="button" className="button button-secondary" style={memberButton}
        onClick={leave}>{state?.stage === "exit" ? "Choose another offer" : "Leave this offer"}</button>}
    </section>
    {entry && state?.stage === "exit" && <details>
      <summary>Build a verification plan for this example</summary>
      <dl>
        <dt><strong>Where to check</strong></dt><dd>{entry.route}</dd>
        <dt><strong>What to ask</strong></dt><dd>{entry.ask}</dd>
        <dt><strong>Why to pause</strong></dt><dd>{entry.reasonToPause}</dd>
      </dl>
      <label>What will you do while the answer is missing? <select style={memberInput} value={hold}
        onChange={(event) => setHold(event.target.value)}>
        <option value="">Choose an action</option>
        <option>Leave the offer on hold</option>
        <option>Decline the changed request</option>
        <option>Ask a trusted adult to talk it through</option>
      </select></label>
      {hold && <p role="status">Your rehearsal plan includes this next action. {hold}.</p>}
    </details>}
    <h2>Sources for the examples</h2>
    <ul>
      <li><a href={recruitment.url}>Report Fraud · Recruitment scams</a> · source checked {recruitment.consulted}</li>
      <li><a href={muling.url}>Report Fraud · Money muling</a> · source checked {muling.consulted}</li>
      <li><a href={payments.url}>Take Five · Changes to payment details</a> · source checked {payments.consulted}</li>
    </ul>
  </>;
}
