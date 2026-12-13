"use client";
import NextLink from "next/link";
import React, { useEffect, useRef, useState } from "react";
import {
  ACCOUNTS, AGE_BANDS, AGE_BAND_LABELS, AI_TOOLS, APPS, APP_LABELS, DEVICES, RELATIONS, RELATIONS_FOR, SHARED, keys,
  type AgeBand, type Relation, type Role,
} from "../../lib/household/catalogue";
import { allActions, buildPlan, type PlannedAction } from "../../lib/household/plan";
import {
  addDays, addPerson, confirmBand, markDone, nextPersonId, owners, removePerson, setLater, setOwner, toggleIn,
  undoDone, updatePerson, type HouseholdMap, type Link, type Person,
} from "../../lib/household/state";
import { CheckIn } from "./CheckIn";
import { RelativeView } from "./RelativeView";
import { usePageFlags, useViewer } from "./viewer";
import { Chips, formatDay } from "./parts";
import { HouseholdRecord, WhoDoesWhat } from "./WhoDoesWhat";
import styles from "./household.module.css";

type Save = (next: HouseholdMap | null) => boolean;
type Apply = (next: HouseholdMap) => unknown;

export function MapHome({ map, today, justMade, save, clear }: { map: HouseholdMap; today: string; justMade: boolean; save: Save; clear: () => void | Promise<void> }) {
  const { viewer, label, phrase, me } = useViewer(map);
  const { shared, pausedHere, unknownHere, clearedHere } = usePageFlags();
  // Clearing here also stops sharing (or leaves the household) on this browser.
  const enrolled = shared || pausedHere || clearedHere;
  const plan = buildPlan(map, today, allActions(map, viewer));
  const [editing, setEditing] = useState<Person["id"] | null>(null);
  const [firstDone, setFirstDone] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [relative, setRelative] = useState<Person["id"] | null>(null);
  const top = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (justMade) top.current?.focus(); }, [justMade]);

  const devices = map.people.reduce((n, p) => n + p.devices.length, 0);
  const ai = map.people.reduce((n, p) => n + p.ai.length, 0);
  const first = plan.thisWeek.find((a) => a.answer) ?? plan.thisWeek[0];
  const showFirst = justMade && first && !firstDone;
  const openFor = (id: Person["id"]) => plan.actions.filter((a) => a.people.includes(id) && a.status !== "done" && a.status !== "later").length;
  // The first action counts as finished only once it is done or answered, never for a deferral or a change of owner.
  const finished = (next: HouseholdMap, key: string) => { const after = buildPlan(next, today, allActions(next, viewer)).actions.find((a) => a.key === key); return !after || after.status === "done"; };
  const act = (action: PlannedAction, next: HouseholdMap) => {
    if (save(next) && justMade && action.key === first?.key && finished(next, action.key)) setFirstDone(true);
  };
  const olderPeople = map.people.filter((p) => p.role === "older");
  const showing = relative && olderPeople.find((p) => p.id === relative);
  if (showing) return <RelativeView map={map} person={showing} onClose={() => {
    setRelative(null);
    requestAnimationFrame(() => document.getElementById("relative-views")?.scrollIntoView());
  }} />;

  return <>
    <section className={`${styles.glass} ${styles.tinted}`} aria-labelledby="household-summary">
      <h2 id="household-summary" className={styles.h2} ref={top} tabIndex={-1}>{justMade ? "Your household, whole" : "Your household"}</h2>
      <ul className={styles.stats}>
        <li><strong>{map.people.length}</strong> {map.people.length === 1 ? "person" : "people"}</li>
        <li><strong>{devices}</strong> {devices === 1 ? "device" : "devices"}</li>
        <li><strong>{ai}</strong> AI {ai === 1 ? "tool" : "tools"}</li>
        <li><strong>{plan.done}/{plan.total}</strong> actions done</li>
      </ul>
      <p className={styles.small} style={{ marginBottom: 0 }}>{clearedHere
        ? <>Sharing is paused on this browser because the plan was being cleared here. Nothing is sent. <NextLink href="/library/household/sharing">Finish on the Sharing page</NextLink></>
        : shared
        ? <>Set up to share with the adults in your household. Changes here are sent end-to-end encrypted, so KeepWise can’t read them, while this browser is still in the household (the Sharing page shows the last check). <NextLink href="/library/household/sharing">Sharing</NextLink></>
        : pausedHere
          ? <>Household sharing is paused, so nothing is sent now. This browser is still in a shared household: if sharing comes back on, changes you make here will be sent to the other adults. To stop that, use “Leave shared households” on <NextLink href="/account">your account page</NextLink>.</>
          : unknownHere
            ? <>We can’t confirm yet whether this browser shares the household plan, so changes here may be sent to the other adults. <NextLink href="/library/household/sharing">Sharing</NextLink></>
            : "Kept in this browser only. Nothing on this page is sent to KeepWise."}</p>
    </section>

    {showFirst && <section className={styles.glass} aria-labelledby="first-action">
      <h2 id="first-action" className={styles.h2}>Do one thing now</h2>
      <p className={styles.muted}>It takes about {first.minutes} {first.minutes === 1 ? "minute" : "minutes"}. Everything else waits in your plan.</p>
      <ActionCard map={map} action={first} today={today} save={(next) => act(first, next)} />
    </section>}
    {justMade && firstDone && <p className={styles.celebrate} role="status">Done. That’s the first thing in your household plan, finished today.</p>}

    <section aria-labelledby="this-week">
      <h2 id="this-week" className={styles.h2}>This week</h2>
      {plan.thisWeek.length === 0
        ? <p>Nothing is due this week. {plan.comingUp[0] ? `Next look: ${plan.comingUp[0].title}, on ${formatDay(plan.comingUp[0].reviewOn!)}.` : ""}</p>
        : <ol className={styles.week}>{plan.thisWeek.filter((a) => !(showFirst && a.key === first.key)).map((action) => <li key={action.key}>
          <ActionCard map={map} action={action} today={today} save={(next) => act(action, next)} />
        </li>)}</ol>}
    </section>

    <WhoDoesWhat map={map} plan={plan} />

    <CheckIn map={map} plan={plan} today={today} save={save} onEdit={(id) => {
      setEditing(id);
      requestAnimationFrame(() => document.getElementById("the-map")?.scrollIntoView());
    }} />

    <section aria-labelledby="the-map">
      <h2 id="the-map" className={styles.h2}>The map</h2>
      <ul className={styles.map}>
        {map.people.map((person) => <li key={person.id} className={`${styles.glass} ${styles.person}`}>
          <PersonCard map={map} person={person} open={openFor(person.id)} editing={editing === person.id}
            onEdit={() => setEditing(editing === person.id ? null : person.id)} save={save} today={today} />
        </li>)}
      </ul>
      <div className={`${styles.actions} ${styles.noPrint}`}>
        {(["adult", "child", "older"] as const).map((role) => <button key={role} type="button" className={`button button-secondary ${styles.button}`}
          disabled={!nextPersonId(map)} onClick={() => { const next = addPerson(map, role, today); if (save(next)) setEditing(next.people[next.people.length - 1].id); }}>
          {role === "adult" ? "Add an adult" : role === "child" ? "Add a child" : "Add an older relative"}
        </button>)}
      </div>
      <div className={styles.glass} style={{ marginTop: "var(--kw-space-4)" }}>
        <Chips label="Shared at home" options={keys(SHARED)} labels={SHARED} selected={map.shared}
          onToggle={(s) => save({ ...map, shared: toggleIn(map.shared, s) })} />
      </div>
    </section>

    <section className={styles.glass} aria-labelledby="unlocks">
      <h2 id="unlocks" className={styles.h2}>Which account unlocks which</h2>
      <p className={styles.muted}>Each person’s main account opens their email, photos and backups. This is who can get them back in.</p>
      <ul className={styles.list}>{map.people.map((person) => <li key={person.id}>
        <span>{label(person)}: {person.account === "unsure" ? "main account not noted yet" : ACCOUNTS[person.account]}</span>
        <span className={styles.muted}>{person.account === "none" || person.account === "unsure" ? "" : recoveryWords(map, person.recovery, label)}</span>
      </li>)}</ul>
    </section>

    {olderPeople.length > 0 && <section className={`${styles.glass} ${styles.noPrint}`} aria-labelledby="relative-views">
      <h2 id="relative-views" className={styles.h2}>Large-type view</h2>
      <p className={styles.muted}>A simple page for an older relative: what to do if something feels wrong, and who they check with. Show it on their tablet or print it for the fridge.</p>
      <div className={styles.row}>{olderPeople.map((p) => <button key={p.id} type="button" className={`button button-secondary ${styles.button}`}
        onClick={() => { setRelative(p.id); window.scrollTo(0, 0); }}>{me(p) ? "Open your large-type view" : `Open the view for ${phrase(p)}`}</button>)}</div>
    </section>}

    <section aria-labelledby="whole-plan">
      <h2 id="whole-plan" className={styles.h2}>Your whole plan</h2>
      <PlanList title="Still to do" map={map} today={today} save={save} items={plan.actions.filter((a) => a.status !== "done" && a.status !== "later")} />
      <PlanList title="Set aside for now" map={map} today={today} save={save} items={plan.actions.filter((a) => a.status === "later")} />
      <PlanList title="Done" map={map} today={today} save={save} items={plan.actions.filter((a) => a.status === "done")} />
    </section>

    <HouseholdRecord map={map} plan={plan} />

    <section className={styles.noPrint} aria-labelledby="clear-map">
      <h2 id="clear-map" className={styles.h3}>Start again</h2>
      {!clearing ? <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => setClearing(true)}>Clear the map from this browser</button>
        : <div className={styles.row}>
          {enrolled ? <div>
            <p style={{ marginTop: 0 }}>{pausedHere ? "Sharing is paused, but this browser is still in a shared household, so clearing it here also takes this browser out:" : "This browser shares the plan, so clearing it here also stops sharing on this browser:"}</p>
            <ul className={styles.steps}>
              <li>Its keys are deleted first, so it can’t read or send anything new.</li>
              <li>No one is emailed, but the other adults will see this browser leave the household list the next time their screen checks, which can be straight away.</li>
              <li>The map, its done marks and programme progress are removed from this browser only. The shared plan, its history and other adults’ copies stay.</li>
            </ul>
          </div>
            : <span>This removes the map, its done marks and programme progress from this browser. Download your household first if you want a copy.</span>}
          <button type="button" className={`button button-primary ${styles.button}`} onClick={() => { setClearing(false); void clear(); }}>{pausedHere ? "Leave the household here and clear the map" : enrolled ? "Stop sharing here and clear the map" : "Clear the map"}</button>
          <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => setClearing(false)}>Keep it</button>
        </div>}
    </section>
  </>;
}

function recoveryWords(map: HouseholdMap, link: Link, label: (p: Person) => string): string {
  if (link === "self") return "Gets back in with their own phone or email";
  if (link === "unsure" || link === "outside") return "Recovery not checked yet";
  const helper = map.people.find((p) => p.id === link);
  return helper ? `Gets back in through ${label(helper)}` : "Recovery not checked yet";
}

function linkOptions(map: HouseholdMap, person: Person, field: "recovery" | "checksWith", { label, me }: ReturnType<typeof useViewer>): [Link, string][] {
  const others = map.people.filter((p) => p.id !== person.id).map((p) => [p.id, label(p)] as [Link, string]);
  return field === "recovery"
    ? [["unsure", "Not checked yet"], ["self", me(person) ? "My own phone or email" : "Their own phone or email"], ...others]
    : [["unsure", "Not decided yet"], ...others, ["outside", "Someone outside the household"]];
}

function AnswerSelect({ map, person, field, save }: { map: HouseholdMap; person: Person; field: "recovery" | "checksWith" | "account"; save: Apply }) {
  const viewing = useViewer(map);
  const label = field === "account" ? "Main account" : field === "recovery" ? "Who can get them back in" : "Checks with";
  const options: [string, string][] = field === "account" ? keys(ACCOUNTS).map((a) => [a, ACCOUNTS[a]]) : linkOptions(map, person, field, viewing);
  return <label className={styles.field}>{label}
    <select className={styles.select} value={person[field]} onChange={(e) => save(updatePerson(map, person.id, { [field]: e.target.value } as Partial<Person>))}>
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  </label>;
}

function CorrectionNote({ action, inline }: { action: PlannedAction; inline?: boolean }) {
  const { corrections } = usePageFlags();
  const c = action.correction;
  if (!c) return null;
  const since = action.status === "updated" || (action.doneOn !== undefined && action.doneOn < c.fixedOn);
  const Tag = inline ? "span" : "p";
  return <Tag style={{ margin: 0, display: "block" }}>
    <strong>{c.action === "withdrawn"
      ? since ? "Since you did this, we withdrew the guide" : "We withdrew the guide for this"
      : "Since you did this, we corrected the guide"}</strong> ({formatDay(c.fixedOn)}): {c.what}
    {c.action === "withdrawn" && " Don’t follow the old guide."}
    {corrections && <>{" "}<NextLink href="/trust/corrections">See every correction<span className="visually-hidden"> (to {action.title})</span></NextLink></>}
  </Tag>;
}
const withdrawn = (action: PlannedAction) => action.correction?.action === "withdrawn";

function RecheckNote({ action }: { action: PlannedAction }) {
  const { shared, pausedHere, unknownHere, clearedHere } = usePageFlags();
  if (!action.mapChange || !action.doneOn) return null;
  // Shared marks record who took a task on, not which adult marked it complete.
  const byYou = shared || pausedHere || unknownHere || clearedHere ? "" : " by you";
  return <span style={{ display: "block" }}>
    <strong>Why we&apos;re asking again</strong> {action.mapChange}
    <span className={styles.small} style={{ display: "block" }}>Last marked complete{byYou} on {formatDay(action.doneOn)}</span>
  </span>;
}

function ActionCard({ map, action, today, save }: { map: HouseholdMap; action: PlannedAction; today: string; save: Apply }) {
  const person = action.answer && map.people.find((p) => p.id === action.answer!.person);
  return <article className={styles.task}>
    <div className={styles.taskHead}>
      <h3 className={styles.h3}>{action.title}</h3>
      <span className={styles.small}>
        {action.status === "recheck" && <span className={`${styles.tag} ${styles.tagDue}`}>Time to look again</span>}
        {action.correction ? <span className={`${styles.tag} ${styles.tagDue}`}>{withdrawn(action) ? "Guide withdrawn" : "Guide corrected"}</span>
          : action.status === "updated" && <span className={`${styles.tag} ${styles.tagDue}`}>Guidance updated</span>}{" "}
        About {action.minutes} min
      </span>
    </div>
    <RecheckNote action={action} />
    <CorrectionNote action={action} />
    <p style={{ margin: 0 }}>{action.why}</p>
    {!withdrawn(action) && <ol className={styles.steps}>{action.steps.map((s) => <li key={s}>{s}</li>)}</ol>}
    {action.link && !withdrawn(action) && <p style={{ margin: 0 }}><a href={action.link.href}>{action.link.label}</a></p>}
    {action.programme && <p className={styles.noPrint} style={{ margin: 0 }}>
      <NextLink href={`/library/programmes#person=${action.people[0]}`}>Or follow it step by step in Programmes<span className="visually-hidden"> ({action.title})</span></NextLink>
    </p>}
    <div className={`${styles.row} ${styles.noPrint}`}>
      {owners(map).length > 0 && <OwnerSelect map={map} action={action} today={today} save={save} />}
      {person ? <AnswerSelect map={map} person={person} field={action.answer!.field} save={save} />
        : !withdrawn(action) && <button type="button" className={`button button-primary ${styles.button}`} onClick={() => save(markDone(map, action.key, action.v, today))}>Mark done</button>}
      <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => save(setLater(map, action.key, addDays(today, 7), today))}>Not this week</button>
    </div>
  </article>;
}

function OwnerSelect({ map, action, today, save }: { map: HouseholdMap; action: PlannedAction; today: string; save: Apply }) {
  const { label } = useViewer(map);
  return <label className={styles.field}>Who’s doing this
    <select className={styles.select} value={action.owner ?? ""}
      onChange={(e) => save(setOwner(map, action.key, (e.target.value || null) as Person["id"] | null, today))}>
      <option value="">Not decided yet</option>
      {owners(map).map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}
    </select>
  </label>;
}

function ownerWords(map: HouseholdMap, a: PlannedAction, { label, me }: ReturnType<typeof useViewer>): string {
  const owner = a.owner && map.people.find((p) => p.id === a.owner);
  if (!owner || a.status === "done") return "";
  return me(owner) ? " · you’re doing this" : ` · ${label(owner)} is doing this`;
}

function PlanList({ title, items, map, today, save, open }: { title: string; items: PlannedAction[]; map: HouseholdMap; today: string; save: Save; open?: boolean }) {
  const viewing = useViewer(map);
  if (!items.length) return null;
  return <details className={styles.glass} open={open} style={{ marginTop: "var(--kw-space-3)" }}>
    <summary><strong>{title}</strong> ({items.length})</summary>
    <ul className={styles.list}>{items.map((a) => <li key={a.key}>
      <span>{a.link && !withdrawn(a) ? <a href={a.link.href}>{a.title}</a> : a.title}{" "}
        <span className={styles.muted}>
          {a.status === "done" && `· marked done on ${formatDay(a.doneOn!)}, look again ${formatDay(a.reviewOn!)}`}
          {a.status === "later" && `· back on ${formatDay(a.laterUntil!)}`}
          {a.status === "recheck" && "· time to look again"}
          {a.status === "updated" && !a.correction && "· guidance updated since you did it"}
          {a.answer && a.status === "open" && "· answer it on the map"}
          {ownerWords(map, a, viewing)}
        </span>
        <RecheckNote action={a} />
        {a.correction && <CorrectionNote action={a} inline />}
      </span>
      <span className={styles.noPrint}>
        {a.status === "done" && <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => save(undoDone(map, a.key))}>Undo</button>}
        {a.status === "later" && <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => save(setLater(map, a.key, null))}>Bring back</button>}
        {(a.status === "open" || a.status === "recheck" || a.status === "updated") && !a.answer && !withdrawn(a) &&
          <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => save(markDone(map, a.key, a.v, today))}>Mark done</button>}
      </span>
    </li>)}</ul>
  </details>;
}

function PersonCard({ map, person, open, editing, onEdit, save, today }: {
  map: HouseholdMap; person: Person; open: number; editing: boolean; onEdit: () => void; save: Save; today: string;
}) {
  const viewing = useViewer(map);
  const label = viewing.label(person);
  const set = (change: Partial<Person>) => save(updatePerson(map, person.id, change));
  const checks = person.checksWith === "unsure" ? "Not decided yet" : person.checksWith === "outside" ? "Someone outside the household"
    : viewing.label(map.people.find((p) => p.id === person.checksWith)!);
  const bandDue = person.role === "child" && person.bandOn && addDays(person.bandOn, 365) <= today;
  return <>
    <div className={styles.personHead}>
      <span className={styles.avatar} aria-hidden="true">{label.replace(/[^A-Z0-9]/g, "").slice(0, 2) || label[0]}</span>
      <div>
        <h3 className={styles.h3}>{label}</h3>
        {person.ageBand && <span className={styles.small}>Age {AGE_BAND_LABELS[person.ageBand]}</span>}
      </div>
    </div>
    {!editing ? <>
      <Tags items={person.devices.map((d) => DEVICES[d])} apps={person.apps.map((a) => APPS[a].label)} ai={person.ai.map((t) => AI_TOOLS[t])} />
      <p className={styles.line}>Main account: {ACCOUNTS[person.account]}</p>
      {person.account !== "none" && person.account !== "unsure" && <p className={styles.line}>{recoveryWords(map, person.recovery, viewing.label)}</p>}
      <p className={styles.line}>Checks with: {checks}</p>
      {bandDue && <div className={styles.row}>
        <span className={`${styles.tag} ${styles.tagDue}`}>Still age {AGE_BAND_LABELS[person.ageBand!]}?</span>
        <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => save(confirmBand(map, person.id, today))}>Yes, still right</button>
      </div>}
      {open > 0 ? <p className={styles.open} style={{ margin: 0 }}>{open} {open === 1 ? "action" : "actions"} to do</p> : <p className={styles.line}><span className={`${styles.tag} ${styles.tagDone}`}>All done for now</span></p>}
    </> : <div>
      {person.role === "child" && <label className={styles.field}>Age band
        <select className={styles.select} value={person.ageBand} onChange={(e) => set({ ageBand: e.target.value as AgeBand, bandOn: today })}>
          {AGE_BANDS.map((b) => <option key={b} value={b}>{AGE_BAND_LABELS[b]}</option>)}
        </select></label>}
      {(person.role === "adult" || person.role === "older") && <label className={styles.field}>Shown as
        <select className={styles.select} value={person.relation} onChange={(e) => set({ relation: e.target.value as Relation })}>
          {RELATIONS_FOR[person.role as Exclude<Role, "you" | "child">].map((r) => <option key={r} value={r}>{RELATIONS[r]}</option>)}
        </select></label>}
      <Chips label="Devices" options={keys(DEVICES)} labels={DEVICES} selected={person.devices} onToggle={(d) => set({ devices: toggleIn(person.devices, d) })} />
      <Chips label="Apps and games" options={keys(APPS)} labels={APP_LABELS} selected={person.apps} onToggle={(a) => set({ apps: toggleIn(person.apps, a) })} />
      <Chips label="AI tools" options={keys(AI_TOOLS)} labels={AI_TOOLS} selected={person.ai} onToggle={(t) => set({ ai: toggleIn(person.ai, t) })} />
      <div className={styles.fields}>
        <AnswerSelect map={map} person={person} field="account" save={save} />
        {person.account !== "none" && person.account !== "unsure" && <AnswerSelect map={map} person={person} field="recovery" save={save} />}
        <AnswerSelect map={map} person={person} field="checksWith" save={save} />
      </div>
    </div>}
    <div className={`${styles.row} ${styles.noPrint}`}>
      <button type="button" className={`button button-secondary ${styles.button}`} aria-expanded={editing} onClick={onEdit}>{editing ? "Done editing" : viewing.me(person) ? "Edit your details" : `Edit ${label}`}</button>
      {!editing && <NextLink className={`${styles.small} ${styles.tapLink}`} href={`/library/programmes#person=${person.id}`}>
        Start a programme{viewing.me(person) ? "" : <span className="visually-hidden"> for {label}</span>}
      </NextLink>}
      {editing && person.role !== "you" && !viewing.me(person) && <button type="button" className={`button button-secondary ${styles.button}`}
        onClick={() => save(removePerson(map, person.id))}>Remove from the map</button>}
    </div>
  </>;
}

function Tags({ items, apps, ai }: { items: string[]; apps: string[]; ai: string[] }) {
  if (!items.length && !apps.length && !ai.length) return <p className={`${styles.line} ${styles.muted}`}>Nothing added yet</p>;
  return <ul className={styles.chips} aria-label="Devices, apps and AI tools">
    {items.map((t) => <li key={t} className={styles.tag}>{t}</li>)}
    {apps.map((t) => <li key={t} className={styles.tag}>{t}</li>)}
    {ai.map((t) => <li key={t} className={`${styles.tag} ${styles.tagAi}`}>{t} <span className="visually-hidden">(AI tool)</span></li>)}
  </ul>;
}
