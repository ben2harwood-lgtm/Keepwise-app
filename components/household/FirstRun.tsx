"use client";
import React, { useRef, useState } from "react";
import { AGE_BANDS, AGE_BAND_LABELS, AI_TOOLS, APPS, APP_LABELS, DEVICES, RELATIONS, RELATIONS_FOR, keys } from "../../lib/household/catalogue";
import { MAX_PEOPLE, personLabel, startMap, toggleIn, type Draft, type HouseholdMap, type Person } from "../../lib/household/state";
import { Chips } from "./parts";
import styles from "./household.module.css";

const QUESTIONS = ["Who’s at home", "What they use", "Their AI tools"] as const;

/** Signature moment: three questions, then the map draws itself. */
export function FirstRun({ today, onDone }: { today: string; onDone: (map: HouseholdMap) => void }) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>({ adults: [], children: [], older: [] });
  const [map, setMap] = useState<HouseholdMap | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const count = 1 + draft.adults.length + draft.children.length + draft.older.length;
  const full = count >= MAX_PEOPLE;

  function go(next: number) {
    if (next === 1) {
      // Keep answers already given for people who are still in the draft.
      const fresh = startMap(draft, today);
      setMap(map ? { ...fresh, people: fresh.people.map((p, i) => map.people[i]?.role === p.role ? { ...p, devices: map.people[i].devices, apps: map.people[i].apps, ai: map.people[i].ai } : p) } : fresh);
    }
    setStep(next);
    requestAnimationFrame(() => heading.current?.focus());
  }
  const setPerson = (id: Person["id"], change: Partial<Person>) =>
    setMap((m) => m && { ...m, people: m.people.map((p) => p.id === id ? { ...p, ...change } : p) });

  return <section className={styles.glass} aria-labelledby="household-question">
    <ol className={styles.stepper} aria-label="Three questions">
      {QUESTIONS.map((q, i) => <li key={q} aria-current={i === step ? "step" : undefined}>{i + 1}. {q}</li>)}
    </ol>

    {step === 0 && <>
      <h2 id="household-question" className={styles.question} ref={heading} tabIndex={-1}>Who’s in your household?</h2>
      <p className={styles.muted}>Include anyone you look out for online, even if they live elsewhere. We never ask for names: people are shown by role and children by age band.</p>
      <fieldset className={styles.fieldset}><legend>Other adults</legend>
        <ListEditor items={draft.adults} options={RELATIONS_FOR.adult} labels={RELATIONS} full={full} noun="adult"
          onChange={(adults) => setDraft({ ...draft, adults })} />
      </fieldset>
      <fieldset className={styles.fieldset}><legend>Children</legend>
        <ListEditor items={draft.children} options={AGE_BANDS} labels={AGE_BAND_LABELS} full={full} noun="child" prefix="Age "
          onChange={(children) => setDraft({ ...draft, children })} />
      </fieldset>
      <fieldset className={styles.fieldset}><legend>Older relatives</legend>
        <ListEditor items={draft.older} options={RELATIONS_FOR.older} labels={RELATIONS} full={full} noun="older relative"
          onChange={(older) => setDraft({ ...draft, older })} />
      </fieldset>
      {full && <p className={styles.small}>A map holds up to {MAX_PEOPLE} people.</p>}
      <div className={styles.actions}><button type="button" className={`button button-primary ${styles.button}`} onClick={() => go(1)}>Next: what they use</button></div>
    </>}

    {step === 1 && map && <>
      <h2 id="household-question" className={styles.question} ref={heading} tabIndex={-1}>What does each person use?</h2>
      <p className={styles.muted}>Tap everything that applies. You can change it any time.</p>
      {map.people.map((person) => <fieldset key={person.id} className={styles.fieldset}>
        <legend>{personLabel(map, person)}{person.ageBand ? `, age ${AGE_BAND_LABELS[person.ageBand]}` : ""}</legend>
        <Chips label="Devices" options={keys(DEVICES)} labels={DEVICES} selected={person.devices}
          onToggle={(d) => setPerson(person.id, { devices: toggleIn(person.devices, d) })} />
        <Chips label="Apps and games" options={keys(APPS)} labels={APP_LABELS} selected={person.apps}
          onToggle={(a) => setPerson(person.id, { apps: toggleIn(person.apps, a) })} />
      </fieldset>)}
      <div className={styles.actions}>
        <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => go(0)}>Back</button>
        <button type="button" className={`button button-primary ${styles.button}`} onClick={() => go(2)}>Next: AI tools</button>
      </div>
    </>}

    {step === 2 && map && <>
      <h2 id="household-question" className={styles.question} ref={heading} tabIndex={-1}>Who uses AI tools?</h2>
      <p className={styles.muted}>Chatbots, assistants and AI built into other apps. If you’re not sure, leave it and ask them later.</p>
      {map.people.map((person) => <fieldset key={person.id} className={styles.fieldset}>
        <legend>{personLabel(map, person)}{person.ageBand ? `, age ${AGE_BAND_LABELS[person.ageBand]}` : ""}</legend>
        <Chips label="AI tools" options={keys(AI_TOOLS)} labels={AI_TOOLS} selected={person.ai}
          onToggle={(t) => setPerson(person.id, { ai: toggleIn(person.ai, t) })} />
      </fieldset>)}
      <div className={styles.actions}>
        <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => setStep(1)}>Back</button>
        <button type="button" className={`button button-primary ${styles.button}`} onClick={() => onDone(map)}>Draw my household map</button>
      </div>
    </>}
  </section>;
}

function ListEditor<T extends string>({ items, options, labels, full, noun, prefix = "", onChange }: {
  items: T[]; options: readonly T[]; labels: Record<T, string>; full: boolean; noun: string; prefix?: string; onChange: (items: T[]) => void;
}) {
  return <>
    {items.map((item, i) => <div key={i} className={styles.row} style={{ marginTop: "var(--kw-space-3)" }}>
      <label className={styles.rowLabel}>{noun === "child" ? `Child ${i + 1}` : `${noun[0].toUpperCase()}${noun.slice(1)} ${i + 1}`}{" "}
        <select className={styles.select} value={item} onChange={(e) => onChange(items.map((x, j) => j === i ? e.target.value as T : x))}>
          {options.map((o) => <option key={o} value={o}>{prefix}{labels[o]}</option>)}
        </select>
      </label>
      <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => onChange(items.filter((_, j) => j !== i))}>Remove</button>
    </div>)}
    <div className={styles.actions} style={{ marginTop: "var(--kw-space-3)" }}>
      <button type="button" className={`button button-secondary ${styles.button}`} disabled={full} onClick={() => onChange([...items, options[0]])}>Add {noun === "child" ? "a child" : `an ${noun}`}</button>
    </div>
  </>;
}

