"use client";
/**
 * Routines: the household's agreed phone times for every kind of night, school mornings, and phone-free places.
 * Agreed, not watched: KeepWise never reads or changes a device. Each card links to the phone's own guide so the
 * adult can set the same times in Downtime.
 */
import React from "react";
import { AGE_BAND_LABELS, AWAY_TIMES, FREE_PLACES, MODES, MODE_HINTS, MORNING_TIMES, keys, type AwayTime, type Mode, type MorningTime } from "../../lib/household/catalogue";
import { NIGHTS, NIGHT_HINTS, awayOn, downtimeGuide, modeOf, nightOf, routinePeople, type Night } from "../../lib/household/routine";
import { setMode, setRoutine, toggleFree, updatePerson, type HouseholdMap, type Person } from "../../lib/household/state";
import { Chips } from "./parts";
import { useViewer } from "./viewer";
import styles from "./household.module.css";

type Save = (next: HouseholdMap) => unknown;
const timeText = (time: string | undefined) => time === undefined ? "Not answered yet" : time === "not-decided" ? "Not decided yet" : time;
const weekdayName = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });

export function Routines({ map, today, save }: { map: HouseholdMap; today: string; save: Save }) {
  const mode = modeOf(map);
  const night = nightOf(today, mode);
  const people = routinePeople(map);
  return <section className={styles.glass} aria-labelledby="routines" id="routines-section">
    <h2 id="routines" className={styles.h2}>Routines</h2>
    <p className={styles.muted}>Your family’s agreed phone times for every kind of night. KeepWise doesn’t change any phone: set the same times in the phone’s own Downtime so it follows them.</p>

    <fieldset className={styles.fieldset}>
      <legend className={styles.small}>Which times apply now</legend>
      <div className={styles.row}>{keys(MODES).map((m: Mode) => <button key={m} type="button" className={styles.chip}
        aria-pressed={mode === m} onClick={() => save(setMode(map, m))}>{MODES[m]}</button>)}</div>
      <p className={styles.small} style={{ marginBottom: 0 }}>{MODE_HINTS[mode]} Tonight is {weekdayName(today)}, so {NIGHTS[night].toLowerCase()} apply.</p>
    </fieldset>

    <ul className={styles.map}>{people.map((person) => <li key={person.k ?? person.id} className={`${styles.glass} ${styles.person}`}>
      <RoutineCard map={map} person={person} night={night} save={save} />
    </li>)}</ul>

    <Chips label="Phone-free for everyone" options={keys(FREE_PLACES)} labels={FREE_PLACES} selected={map.free ?? []}
      onToggle={(place) => save(toggleFree(map, place))} />
  </section>;
}

function RoutineCard({ map, person, night, save }: { map: HouseholdMap; person: Person; night: Night; save: Save }) {
  const { label } = useViewer(map);
  const name = label(person);
  const guide = downtimeGuide(person);
  const tonight = awayOn(person, night);
  const setNight = (which: Night, value: AwayTime | "") => {
    if (which === "school") return save(updatePerson(map, person.id, { away: value === "" ? undefined : value }));
    return save(setRoutine(map, person.id, which, value === "" ? null : value));
  };
  return <>
    <div className={styles.personHead}>
      <div>
        <h3 className={styles.h3}>{name}</h3>
        {person.ageBand && <span className={styles.small}>Age {AGE_BAND_LABELS[person.ageBand]}</span>}
      </div>
    </div>
    <p className={styles.line}><strong>Tonight: {tonight === undefined || tonight === "not-decided" ? timeText(tonight) : `phone away at ${tonight}`}</strong></p>
    <div className={`${styles.fields} ${styles.noPrint}`}>
      {(Object.keys(NIGHTS) as Night[]).map((which) => <label key={which} className={styles.field}>
        {NIGHTS[which]} · {NIGHT_HINTS[which]}
        <select className={styles.select} value={awayOn(person, which) ?? ""} onChange={(e) => setNight(which, e.target.value as AwayTime | "")}>
          <option value="">Not answered yet</option>
          {AWAY_TIMES.map((t) => <option key={t} value={t}>{t === "not-decided" ? "Not decided yet" : `Phone away at ${t}`}</option>)}
        </select>
      </label>)}
      <label className={styles.field}>School mornings
        <select className={styles.select} value={person.routine?.morning ?? ""}
          onChange={(e) => save(setRoutine(map, person.id, "morning", e.target.value === "" ? null : e.target.value as MorningTime))}>
          <option value="">Not answered yet</option>
          {MORNING_TIMES.map((t) => <option key={t} value={t}>{t === "not-decided" ? "Not decided yet" : `Phone not before ${t}`}</option>)}
        </select>
      </label>
    </div>
    <ul className={`${styles.list} ${styles.printOnly}`}>
      {(Object.keys(NIGHTS) as Night[]).map((which) => <li key={which}>{NIGHTS[which]}: {timeText(awayOn(person, which))}</li>)}
      <li>School mornings, phone not before: {timeText(person.routine?.morning)}</li>
    </ul>
    {guide && <p className={styles.small} style={{ margin: 0 }}><a href={guide.href}>{guide.label}<span className="visually-hidden"> for {name}</span></a></p>}
  </>;
}
