"use client";

import Link from "next/link";
import React, { useState } from "react";
import { todayLocal } from "../../../lib/first-phone/progress";
import { memberButton, memberInput } from "../../../lib/member/ui";
import { authorityGap, canRehearse, CARDS, packText, SCENARIOS, type Card, type Scenario } from "../pack";
import { appSaveClick } from "../../../lib/files/output";

const cardIds = Object.keys(CARDS) as Card[];
const scenarioIds = Object.keys(SCENARIOS) as Scenario[];

export default function ContinuityPackScreen() {
  const [scenario, setScenario] = useState<Scenario>("away");
  const [selected, setSelected] = useState<Card[]>([]);
  const [consenting, setConsenting] = useState(false);
  const [drill, setDrill] = useState<Card | null>(null);
  const [answer, setAnswer] = useState<"correct" | "retry" | null>(null);
  const [output, setOutput] = useState<{ day: string; text: string } | null>(null);
  const canStart = canRehearse(scenario, consenting, selected, drill);
  const card = canStart ? CARDS[drill] : null;

  function clearResult() {
    setAnswer(null);
    setOutput(null);
  }

  return <>
    <p>Use the cards with the <Link prefetch={false} href="/library/tools/caregiver-sheet">Caregiver and Two-Home Sheet</Link> or try the{" "}
      <Link prefetch={false} href="/library/practice/caregiver-grandparent">existing caregiver conversation</Link>. This preview keeps choices for the current page visit.
    </p>
    <p><label>Fictional situation<br /><select style={memberInput} value={scenario} onChange={(event) => {
      setScenario(event.currentTarget.value as Scenario);
      setConsenting(false);
      setDrill(null);
      clearResult();
    }}>
      {scenarioIds.map((id) => <option key={id} value={id}>{SCENARIOS[id]}</option>)}
    </select></label></p>
    <fieldset style={{ minWidth: 0 }}>
      <legend>Choose tasks for the handover cards</legend>
      {cardIds.map((id) => <p key={id}><label>
        <input type="checkbox" checked={selected.includes(id)} onChange={(event) => {
          const checked = event.currentTarget.checked;
          setSelected((current) => checked ? [...current, id] : current.filter((item) => item !== id));
          if (!checked && drill === id) setDrill(null);
          clearResult();
        }} />{" "}{CARDS[id].label}
      </label></p>)}
    </fieldset>
    {selected.length > 0 && <ul aria-label="Selected handover cards">
      {selected.map((id) => <li key={id}><strong>{CARDS[id].label}</strong>
        <p>{CARDS[id].ready} {CARDS[id].action} If the example copy is missing, pause and leave the task open.</p>
      </li>)}
    </ul>}
    {scenario === "away" && selected.length > 0 && <>
      <p><label><input type="checkbox" checked={consenting} onChange={(event) => {
        setConsenting(event.currentTarget.checked);
        clearResult();
      }} />{" "}The other adult agrees to try one example task</label></p>
      {consenting && <p><label>Which card will the other adult use?<br />
        <select style={memberInput} value={drill ?? ""} onChange={(event) => {
          setDrill((event.currentTarget.value || null) as Card | null);
          clearResult();
        }}>
          <option value="">Choose a selected card</option>
          {selected.map((id) => <option key={id} value={id}>{CARDS[id].label}</option>)}
        </select>
      </label></p>}
    </>}
    <p>{authorityGap(scenario, consenting)}</p>
    {card && <fieldset style={{ minWidth: 0 }}>
      <legend>Try the task while the organiser is away</legend>
      <p>{card.action}</p>
      <details><summary>Open the example copy</summary><p>{card.sample}</p></details>
      <p>Choose what the other adult found.</p>
      {[card.other, card.answer].map((choice) => <button key={choice} type="button"
        className="button button-secondary" style={{ ...memberButton, margin: "0.25rem" }}
        onClick={() => { setAnswer(choice === card.answer ? "correct" : "retry"); setOutput(null); }}>
        {choice}
      </button>)}
      <p role="status">{answer === "correct" ? "Marked complete by you in the fictional drill."
        : answer === "retry" ? "Look at the example copy and try again." : ""}</p>
    </fieldset>}
    {selected.length > 0 && <p><button type="button" className="button button-secondary" style={memberButton}
      onClick={() => {
        const day = todayLocal();
        setOutput({ day, text: packText(day, scenario, selected, consenting, drill, answer === "correct") });
      }}>Prepare dated handover pack</button></p>}
    {output && <p role="status">Pack prepared on <time>{output.day}</time>.{" "}
      <a download={`continuity-pack-${output.day}.txt`} data-kw-save
        onClick={(event) => void appSaveClick(event, `continuity-pack-${output.day}.txt`, "text/plain")} href={`data:text/plain;charset=utf-8,${encodeURIComponent(output.text)}`}>
        Download handover pack
      </a>
    </p>}
  </>;
}
