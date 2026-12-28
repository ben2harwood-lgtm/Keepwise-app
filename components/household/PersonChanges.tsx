"use client";
import React, { useRef, useState } from "react";
import {
  AGE_BANDS, AGE_BAND_LABELS, AI_TOOLS, APPS, APP_LABELS, DEVICES, PHONE_CHOICES, isMobile, keys,
  type AgeBand, type AiToolId, type AppKey, type DeviceId, type Mobile, type NewPhone,
} from "../../lib/household/catalogue";
import {
  addPerson, nextPersonId, replacePhone, toggleIn, updatePerson,
  type HouseholdMap, type Person,
} from "../../lib/household/state";
import { Chips } from "./parts";
import { DESIGN_CHANGES, type DesignChanges } from "../../lib/household/design-changes";
import { afterSave, type Saving } from "../../lib/member/saving";
import styles from "./household.module.css";

type Props = { map: HouseholdMap; today: string; save: (map: HouseholdMap) => Saving; close: () => void; design?: DesignChanges };

/** Keep the choices (devices, apps and AI tools) local until an age band is chosen and the adult adds this child. */
export function AddChild({ map, today, save, close, design = DESIGN_CHANGES }: Props) {
  const [age, setAge] = useState<AgeBand | "">("");
  const [devices, setDevices] = useState<DeviceId[]>([]);
  const [apps, setApps] = useState<AppKey[]>([]);
  const [ai, setAi] = useState<AiToolId[]>([]);
  // While one press is being saved the map already shows the child, so a second would add another (roll-20 Q03 J01-9).
  const saving = useRef(false);
  function add() {
    const id = nextPersonId(map);
    if (!age || !id || saving.current) return;
    saving.current = true;
    void afterSave(save(updatePerson(addPerson(map, "child", today, age), id, { devices, apps, ...(design.addChildAiTools ? { ai } : {}) })),
      (saved) => { saving.current = false; if (saved) close(); });
  }
  return <fieldset className={`${styles.fieldset} ${styles.noPrint}`}>
    <legend>Start a separate plan for this child</legend>
    <label className={styles.field}>Age band
      <select className={styles.select} value={age} onChange={e => setAge(e.target.value as AgeBand)}>
        <option value="" disabled>Not answered yet</option>
        {AGE_BANDS.map(b => <option key={b} value={b}>{AGE_BAND_LABELS[b]}</option>)}
      </select>
    </label>
    <Chips label="Devices" options={keys(DEVICES)} labels={DEVICES} selected={devices} onToggle={d => setDevices(toggleIn(devices, d))} />
    <Chips label="Apps and games" options={keys(APPS)} labels={APP_LABELS} selected={apps} onToggle={a => setApps(toggleIn(apps, a))} />
    {/* The editor's own AI tools control, so a new child's AI tools don't wait for Edit (design switch addChildAiTools). */}
    {design.addChildAiTools && <Chips label="AI tools" options={keys(AI_TOOLS)} labels={AI_TOOLS} selected={ai} onToggle={t => setAi(toggleIn(ai, t))} />}
    <div className={styles.row}>
      <button type="button" className={`button button-primary ${styles.button}`} disabled={!age || !nextPersonId(map)} onClick={add}>Add this child</button>
      <button type="button" className={`button button-secondary ${styles.button}`} onClick={close}>Cancel</button>
    </div>
  </fieldset>;
}

/** The map's own add (MapHome): adds an adult or older relative, opens them for editing, and ignores a double press. */
export type AddSomeone = (event: Pick<React.MouseEvent, "detail">, role: "adult" | "older") => Saving;

export function PhoneChange({ map, person, today, save, onAdd }: Omit<Props, "close"> & { person: Person; onAdd?: AddSomeone }) {
  const [open, setOpen] = useState(false);
  const [different, setDifferent] = useState(false);
  const phones = person.devices.filter(isMobile);
  const [old, setOld] = useState<Mobile>();
  // On an adult's card, someone different may be another adult or an older relative, not only a child: the map's own
  // add buttons (MapHome) are offered, and Add a child opens the same child form. On a child's card, as before.
  const [child, setChild] = useState(person.role === "child");
  const previous = old && phones.includes(old) ? old : phones[0];
  const close = () => { setOpen(false); setDifferent(false); setOld(undefined); setChild(person.role === "child"); };
  const saving = useRef(false);
  /** One change at a time: the map shows a change before it is saved, so a second press would make it twice. */
  function once(change: () => Saving) {
    if (saving.current) return;
    saving.current = true;
    void afterSave(change(), (saved) => { saving.current = false; if (saved) close(); });
  }
  function replace(phone: NewPhone) {
    once(() => save(replacePhone(map, person.id, phone, today, previous)));
  }
  return <div className={styles.noPrint}>
    <button type="button" className={`button button-secondary ${styles.button}`} aria-expanded={open}
      onClick={(event) => { if (event.detail > 1) return; if (open) close(); else setOpen(true); }}>Got a new phone?</button>
    {open && <fieldset className={styles.fieldset}>
      <legend>Who is the phone for?</legend>
      <div className={styles.row}>
        <label><input type="radio" name={`phone-${person.id}`} checked={!different} onChange={() => setDifferent(false)} /> Same person, new phone</label>
        <label><input type="radio" name={`phone-${person.id}`} checked={different} disabled={!nextPersonId(map)} onChange={() => setDifferent(true)} /> Someone different</label>
      </div>
      {different ? child ? <AddChild map={map} today={today} save={save} close={close} />
        : <div className={styles.row}>
          {(["adult", "child", "older"] as const).map((role) => <button key={role} type="button" className={`button button-secondary ${styles.button}`}
            disabled={!nextPersonId(map)} onClick={(event) => {
              // The second press of a double press lands here, or on Got a new phone? once this closes: ignored.
              if (event.detail > 1) return;
              if (role === "child") setChild(true);
              else once(() => onAdd ? onAdd(event, role) : save(addPerson(map, role, today)));
            }}>{role === "adult" ? "Add an adult" : role === "child" ? "Add a child" : "Add an older relative"}</button>)}
        </div> : <>
        {phones.length > 1 && <label className={styles.field}>Phone to replace
          <select className={styles.select} value={previous} onChange={e => setOld(e.target.value as Mobile)}>
            {phones.map(d => <option key={d} value={d}>{DEVICES[d]}</option>)}
          </select>
        </label>}
        <p>Choose the new phone. We’ll keep your agreements and bring back any settings to check.</p>
        <div className={styles.row}>
          {PHONE_CHOICES.map(d => <button key={d} type="button" className={`button button-secondary ${styles.button}`}
            onClick={() => replace(d)}>{DEVICES[d]}</button>)}
        </div>
      </>}
    </fieldset>}
  </div>;
}
