"use client";
import React from "react";
import { AWAY_TIMES, FREE_PLACES, MODES, MODE_HINTS, MORNING_TIMES, keys, type AwayTime, type MorningTime } from "../../lib/household/catalogue";
import { approved } from "../../lib/household/copy";
import { NIGHTS, downtimeGuide, modeOf, nightOf } from "../../lib/household/routine";
import { setFamilyTime, setMode, toggleFree, type HouseholdMap } from "../../lib/household/state";
import { withdrawnGuide } from "../../lib/household/plan";
import { Chips, formatDay } from "./parts";
import { Fold } from "./Fold";
import styles from "./household.module.css";

type Save = (next: HouseholdMap) => unknown;

export function Routines({ map, today, save }: { map: HouseholdMap; today: string; save: Save }) {
  if (!approved("times")) return null;
  const mode = modeOf(map);
  const night = nightOf(today, mode);
  const guides = new Map<string, string>();
  for (const person of map.people) {
    const guide = downtimeGuide(person);
    if (guide && !withdrawnGuide(guide.href, today)) guides.set(guide.href, guide.label);
  }
  // Folded (household page, 22 Dec, group household-page): opened by a link to #routines. Closed: the section as before.
  const folded = approved("household-page");
  const body = <>
    <p>These are the times you agreed. KeepWise doesn’t change your phone. Check the schedule and any exceptions on each device.</p>
    <fieldset className={styles.fieldset}>
      <legend>Which times apply now</legend>
      <div className={styles.row}>{keys(MODES).map(m => <button key={m} type="button" className={styles.chip}
        aria-pressed={mode === m} onClick={() => save(setMode(map, m))}>{MODES[m]}</button>)}</div>
      <p>{MODE_HINTS[mode]} {formatDay(today)} · {NIGHTS[night]}</p>
    </fieldset>
    <fieldset className={styles.fieldset}>
      <legend>Family phone times</legend>
      <div className={styles.fields}>
        {([...keys(NIGHTS), "morning"] as const).map(which => {
          const label = which === "morning" ? "School mornings" : NIGHTS[which];
          const options = which === "morning" ? MORNING_TIMES : AWAY_TIMES;
          const value = map.times?.[which];
          return <label key={which} className={styles.field}>
            <span><span className="visually-hidden">Family phone times · </span>{label}</span>
            <select className={styles.select + " " + styles.noPrint} value={value ?? ""}
              onChange={e => save(setFamilyTime(map, which, (e.target.value || null) as AwayTime | MorningTime | null))}>
              <option value="">—</option>
              {options.map(t => <option key={t} value={t}>{t === "not-decided" ? "Not decided yet" : t}</option>)}
            </select>
            <span className={styles.printOnly}>{value === "not-decided" ? "Not decided yet" : value ?? "—"}</span>
          </label>;
        })}
      </div>
    </fieldset>
    <Chips label="Phone-free for everyone" options={keys(FREE_PLACES)} labels={FREE_PLACES} selected={map.free ?? []}
      onToggle={place => save(toggleFree(map, place))} />
    <div className={styles.row}>{Array.from(guides, ([href, label]) =>
      <a className={styles.tapLink} key={href} href={href}>{label}</a>)}</div>
  </>;
  return folded ? <Fold id="routines-fold" headingId="routines" title="Routines" hint="Phone times and phone-free places for everyone.">{body}</Fold>
    : <section className={styles.glass} aria-labelledby="routines">
      <h2 id="routines" tabIndex={-1} className={styles.h2}>Routines</h2>
      {body}
    </section>;
}
