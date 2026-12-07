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
  // Stable identities for each draft person, so answers follow the person, not their position. "You" is 0.
  const [uids, setUids] = useState<Record<keyof Draft, number[]>>({ adults: [], children: [], older: [] });
  const nextUid = useRef(1);
  const [answers, setAnswers] = useState<Record<number, Pick<Person, "devices" | "apps" | "ai">>>({});
  const [map, setMap] = useState<HouseholdMap | null>(null);
  const order = [0, ...uids.adults, ...uids.children, ...uids.older];
  const heading = useRef<HTMLHeadingElement>(null);
  const count = 1 + draft.adults.length + draft.children.length + draft.older.length;
  const full = count >= MAX_PEOPLE;

  function go(next: number) {
    if (next === 1) {
      // Keep answers already given for people who are still in the draft, matched by identity.
      const fresh = startMap(draft, today);
      setMap({ ...fresh, people: fresh.people.map((p, i) => ({ ...p, ...answers[order[i]] })) });
    }
    setStep(next);
    requestAnimationFrame(() => heading.current?.focus());
  }
  const setPerson = (id: Person["id"], change: Pick<Partial<Person>, "devices" | "apps" | "ai">) => {
    if (!map) return;
    const index = map.people.findIndex((p) => p.id === id);
    const person = { ...map.people[index], ...change };
    setMap({ ...map, people: map.people.map((p, i) => i === index ? person : p) });
    setAnswers({ ...answers, [order[index]]: { devices: person.devices, apps: person.apps, ai: person.ai } });
  };
  function editor<K extends keyof Draft>(kind: K) {
    type Item = Draft[K][number];
    return {
      items: draft[kind] as Item[],
      onSet: (i: number, value: Item) => setDraft({ ...draft, [kind]: draft[kind].map((x, j) => j === i ? value : x) }),
      onAdd: (value: Item) => {
        setDraft({ ...draft, [kind]: [...draft[kind], value] });
        setUids({ ...uids, [kind]: [...uids[kind], nextUid.current++] });
      },
      onRemove: (i: number) => {
        setDraft({ ...draft, [kind]: draft[kind].filter((_, j) => j !== i) });
        setUids({ ...uids, [kind]: uids[kind].filter((_, j) => j !== i) });
      },
    };
  }

  return <section className={styles.glass} aria-labelledby="household-question">
    <ol className={styles.stepper} aria-label="Three questions">
      {QUESTIONS.map((q, i) => <li key={q} aria-current={i === step ? "step" : undefined}>{i + 1}. {q}</li>)}
    </ol>

    {step === 0 && <>
      <h2 id="household-question" className={styles.question} ref={heading} tabIndex={-1}>Who’s in your household?</h2>
      <p className={styles.muted}>Include anyone you look out for online, even if they live elsewhere. We never ask for names: people are shown by role and children by age band.</p>
      <fieldset className={styles.fieldset}><legend>Other adults</legend>
        <ListEditor {...editor("adults")} options={RELATIONS_FOR.adult} labels={RELATIONS} full={full} noun="adult" />
      </fieldset>
      <fieldset className={styles.fieldset}><legend>Children</legend>
        <ListEditor {...editor("children")} options={AGE_BANDS} labels={AGE_BAND_LABELS} full={full} noun="child" prefix="Age " />
      </fieldset>
      <fieldset className={styles.fieldset}><legend>Older relatives</legend>
        <ListEditor {...editor("older")} options={RELATIONS_FOR.older} labels={RELATIONS} full={full} noun="older relative" />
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

function ListEditor<T extends string>({ items, options, labels, full, noun, prefix = "", onSet, onAdd, onRemove }: {
  items: T[]; options: readonly T[]; labels: Record<T, string>; full: boolean; noun: string; prefix?: string;
  onSet: (i: number, value: T) => void; onAdd: (value: T) => void; onRemove: (i: number) => void;
}) {
  return <>
    {items.map((item, i) => <div key={i} className={styles.row} style={{ marginTop: "var(--kw-space-3)" }}>
      <label className={styles.rowLabel}>{noun === "child" ? `Child ${i + 1}` : `${noun[0].toUpperCase()}${noun.slice(1)} ${i + 1}`}{" "}
        <select className={styles.select} value={item} onChange={(e) => onSet(i, e.target.value as T)}>
          {options.map((o) => <option key={o} value={o}>{prefix}{labels[o]}</option>)}
        </select>
      </label>
      <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => onRemove(i)}>Remove</button>
    </div>)}
    <div className={styles.actions} style={{ marginTop: "var(--kw-space-3)" }}>
      <button type="button" className={`button button-secondary ${styles.button}`} disabled={full} onClick={() => onAdd(options[0])}>Add {noun === "child" ? "a child" : `an ${noun}`}</button>
    </div>
  </>;
}
