"use client";

import Link from "next/link";
import React, { useState } from "react";
import { todayLocal } from "../../../lib/first-phone/progress";
import { appSaveClick } from "../../../lib/files/output";
import {
  authorityGap, canRehearse, CARDS, DEATH_AND_INCAPACITY_SCENARIOS_ENABLED, GOV_UK, NOT_AUTHORITY, packText, SCENARIOS, scenarioIds,
  type Card, type Scenario,
} from "../pack";
import styles from "./pack.module.css";

const cardIds = Object.keys(CARDS) as Card[];
const BUTTON = "button button-secondary";

export default function ContinuityPackScreen() {
  const [scenario, setScenario] = useState<Scenario>("away");
  const [selected, setSelected] = useState<Card[]>([]);
  const [consenting, setConsenting] = useState(false);
  const [drill, setDrill] = useState<Card | null>(null);
  const [answer, setAnswer] = useState<"correct" | "retry" | null>(null);
  const [output, setOutput] = useState<{ day: string; text: string } | null>(null);
  const canStart = canRehearse(scenario, consenting, selected, drill);
  const card = canStart ? CARDS[drill] : null;
  const gap = authorityGap(scenario, consenting, selected);

  function clearResult() {
    setAnswer(null);
    setOutput(null);
  }

  return <div className={styles.pack}>
    <p>Use the cards with the <Link prefetch={false} href="/library/tools/caregiver-sheet">Caregiver and Two-Home Sheet</Link> or try the{" "}
      <Link prefetch={false} href="/library/practice/caregiver-grandparent">caregiver conversation</Link>. KeepWise does not save your choices. Your browser may restore them if you go back.
    </p>
    <p>{NOT_AUTHORITY} <a href={GOV_UK.attorney.url} rel="noreferrer">{GOV_UK.attorney.label}</a></p>
    {scenarioIds.length > 1
      ? <label className={styles.field}>Fictional situation
        <select value={scenario} onChange={(event) => {
          setScenario(event.currentTarget.value as Scenario);
          setConsenting(false);
          setDrill(null);
          clearResult();
        }}>
          {scenarioIds.map((id) => <option key={id} value={id}>{SCENARIOS[id]}</option>)}
        </select>
      </label>
      : <p>{"Fictional situation: the usual organiser is away for a while, and another adult covers one everyday task."}</p>}
    <fieldset className={styles.group}>
      <legend>Choose tasks for the handover cards</legend>
      {cardIds.map((id) => <label key={id}>
        <input type="checkbox" checked={selected.includes(id)} onChange={(event) => {
          const checked = event.currentTarget.checked;
          setSelected((current) => checked ? [...current, id] : current.filter((item) => item !== id));
          if (!checked && drill === id) setDrill(null);
          clearResult();
        }} />
        <span>{CARDS[id].label}</span>
      </label>)}
    </fieldset>
    {selected.length > 0 && <ul aria-label="Selected handover cards" className={styles.cards}>
      {selected.map((id) => <li key={id}><strong>{CARDS[id].label}</strong>
        <p>{CARDS[id].ready} {CARDS[id].action} If the example copy is missing, pause and leave the task open.</p>
      </li>)}
    </ul>}
    {scenario === "away" && selected.length > 0 && <>
      <label>
        <input type="checkbox" checked={consenting} onChange={(event) => {
          setConsenting(event.currentTarget.checked);
          clearResult();
        }} />
        <span>The other adult agrees to try one example task</span>
      </label>
      {consenting && <label className={styles.field}>Which card will the other adult use?
        <select value={drill ?? ""} onChange={(event) => {
          setDrill((event.currentTarget.value || null) as Card | null);
          clearResult();
        }}>
          <option value="">Choose a selected card</option>
          {selected.map((id) => <option key={id} value={id}>{CARDS[id].label}</option>)}
        </select>
      </label>}
    </>}
    {gap && <p>{gap}</p>}
    {DEATH_AND_INCAPACITY_SCENARIOS_ENABLED && scenario === "death" && <p><a href={GOV_UK.death.url} rel="noreferrer">{GOV_UK.death.label}</a></p>}
    {card && <fieldset className={styles.group}>
      <legend>Try the task while the organiser is away</legend>
      <p>{card.action}</p>
      <details><summary>Open the example copy</summary><p>{card.sample}</p></details>
      <p>Choose what the other adult found.</p>
      <div className={styles.actions}>
        {[card.other, card.answer].map((choice) => <button key={choice} type="button" className={BUTTON}
          onClick={() => { setAnswer(choice === card.answer ? "correct" : "retry"); setOutput(null); }}>
          {choice}
        </button>)}
      </div>
      <p role="status">{answer === "correct" ? "Marked complete by you in the fictional drill."
        : answer === "retry" ? "Look at the example copy and try again." : ""}</p>
    </fieldset>}
    {selected.length > 0 && <>
      <p>{"The pack is made in this browser as a text file. Nothing is sent to KeepWise."}</p>
      <p><button type="button" className={BUTTON}
        onClick={() => {
          const day = todayLocal();
          setOutput({ day, text: packText(day, scenario, selected, consenting, drill, answer === "correct") });
        }}>Prepare dated handover pack</button></p>
    </>}
    {output && <p role="status">Pack prepared on <time dateTime={output.day}>{output.day}</time>.{" "}
      <a download={`continuity-pack-${output.day}.txt`} data-kw-save
        onClick={(event) => void appSaveClick(event, `continuity-pack-${output.day}.txt`, "text/plain")} href={`data:text/plain;charset=utf-8,${encodeURIComponent(output.text)}`}>
        Download handover pack
      </a>
    </p>}
  </div>;
}
