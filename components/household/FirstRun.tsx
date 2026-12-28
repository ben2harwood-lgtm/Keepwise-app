"use client";
import React, { useRef, useState } from "react";
import { AGE_BANDS, AGE_BAND_LABELS, AI_TOOLS, APP_LABELS, DEVICES, keys, type DeviceId } from "../../lib/household/catalogue";
import { firstMap, firstSuggestion, toggleIn, type FirstConcern, type FirstPerson, type HouseholdMap } from "../../lib/household/state";
import { servedPath } from "../../lib/release";
import { rememberConcern } from "../../lib/household/today";
import { Chips } from "./parts";
import type { Saving } from "../../lib/member/saving";
import styles from "./household.module.css";

const QUESTIONS = ["Person", "Concern", "Devices"] as const;
const CONCERNS = { scams: "Scam calls and messages", apps: "Apps and games", ai: "AI tools" } as const;
type Answers = { devices: DeviceId[]; confirmed: ReturnType<typeof firstSuggestion> };
const empty: Answers = { devices: [], confirmed: null };

export function FirstRun({ today, onDone }: { today: string; onDone: (map: HouseholdMap) => Saving | void }) {
  const [step, setStep] = useState(0);
  const [who, setWho] = useState<FirstPerson>("you");
  const [concern, setConcern] = useState<FirstConcern>("scams");
  const [answers, setAnswers] = useState(empty);
  const heading = useRef<HTMLHeadingElement>(null);

  function go(next: number) {
    setStep(next);
    requestAnimationFrame(() => heading.current?.focus());
  }
  function choosePerson(person: FirstPerson) {
    if (person !== who) setAnswers(empty);
    setWho(person);
    go(1);
  }
  function chooseConcern(next: FirstConcern) {
    if (next !== concern) setAnswers({ ...answers, confirmed: null });
    setConcern(next);
    go(2);
  }

  return <section className={styles.glass} aria-labelledby="household-question">
    <ol className={styles.stepper} aria-label="Three questions">
      {QUESTIONS.map((q, i) => <li key={q} aria-current={i === step ? "step" : undefined}>{i + 1}. {q}</li>)}
    </ol>
    <h2 id="household-question" className={styles.question} ref={heading} tabIndex={-1}>
      {step === 0 ? "Who would you like to start with?" : step === 1 ? "What concerns you most?"
        : who === "you" ? "Which devices do you use?" : "Which devices do they use?"}
    </h2>
    {step === 0 && <>
      <p className={styles.muted}>Start with one person. You’re always on the map and you can add another person later. No names needed.</p>
      <div className={styles.chips}>
        <button type="button" className={styles.chip} onClick={() => choosePerson("you")}>Myself</button>
        {AGE_BANDS.map((band) => <button key={band} type="button" className={styles.chip} onClick={() => choosePerson(band)}>
          Child aged {band === "5-10" ? "5 to 10" : AGE_BAND_LABELS[band]}
        </button>)}
        <button type="button" className={styles.chip} onClick={() => choosePerson("adult")}>Another adult</button>
        <button type="button" className={styles.chip} onClick={() => choosePerson("older")}>An older relative</button>
      </div>
    </>}
    {step === 1 && <>
      <p className={styles.muted}>Pick one to get started. We won’t save the concern.</p>
      <div className={styles.chips}>
        {keys(CONCERNS).map((key) => <button key={key} type="button" className={styles.chip} onClick={() => chooseConcern(key)}>{CONCERNS[key]}</button>)}
      </div>
    </>}
    {step === 2 && <FirstRunDevices who={who} concern={concern} answers={answers} onChange={setAnswers} />}
    {step > 0 && <div className={styles.actions}>
      <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => go(step - 1)}>Back</button>
      {step === 2 && <button type="button" className={`button button-primary ${styles.button}`}
        onClick={() => {
          const map = firstMap(who, answers.devices, answers.confirmed, today);
          // The concern leads the first step in this tab only. It is never saved (lib/household/today.ts), and only
          // remembered once the map is saved, so a failed save leaves nothing behind for another map (Astra B05 J05-21).
          const saving = onDone(map);
          rememberConcern(saving === false ? null : concern, map.people.at(-1)!.id, map);
          // Still waiting its turn: remembered before the map shows, and forgotten if the save fails.
          if (saving instanceof Promise) void saving.then((saved) => { if (!saved) rememberConcern(null); });
        }}>Draw my household map</button>}
    </div>}
  </section>;
}

export function FirstRunDevices({ who, concern, answers, onChange }: {
  who: FirstPerson; concern: FirstConcern; answers: Answers; onChange: (next: Answers) => void;
}) {
  const { devices, confirmed } = answers;
  const track = who === "5-10" && servedPath("/library/academy/8-10");
  const suggestion = firstSuggestion(who, concern, devices);
  const choices: DeviceId[] = who === "older" ? ["landline", "basic-phone", "iphone", "android-phone"]
    : who === "5-10" ? ["ipad", "android-tablet", "switch", "school-device"]
    : ["iphone", "android-phone", "ipad", "android-tablet"];

  return <>
    <p className={styles.muted}>Choose any that apply or skip this step. You can edit everything and add other devices on the map.</p>
    <Chips label="Devices" options={choices} labels={DEVICES} selected={devices} onToggle={(device) => {
      const next = toggleIn(devices, device);
      onChange({ devices: next, confirmed: confirmed === firstSuggestion(who, concern, next) ? confirmed : null });
    }} />
    {suggestion && <Chips label={who === "you" ? "Only add this if you use it" : "Only add this if they use it"}
      options={[suggestion]} labels={{ ...APP_LABELS, ...AI_TOOLS }} selected={confirmed ? [confirmed] : []}
      onToggle={() => onChange({ devices, confirmed: confirmed ? null : suggestion })} />}
    {concern === "scams" && <p>Start by choosing who to call before acting on an urgent message.</p>}
    {who === "5-10" && <p>For ages 5 to 10, explore together. {track && <>If your child is 8 to 10, we recommend the{" "}
      <a href={track} target="_blank" rel="noopener noreferrer">Academy track for ages 8 to 10 (opens in a new tab)</a>.</>}</p>}
  </>;
}
