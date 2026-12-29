"use client";
/**
 * Household programmes (Team 11): start a guided plan for a life event, then work through it step by step.
 * Reads the household map (Team 3) and never changes it. What is kept: which programme, for which person on the map,
 * one fixed choice, the start day and the days steps were done, in this browser only (lib/programmes/state.ts).
 */
import React, { useEffect, useMemo, useState } from "react";
import { sliceReaders } from "../../features/_shell/generated-state";
import { todayLocal } from "../../lib/first-phone/progress";
import { useMember } from "../../lib/member/browser";
import { afterSave, type Saving } from "../../lib/member/saving";
import type { MemberSchema } from "../../lib/member/types";
import { MARKS_SLICE, SLICE, isPersonId, joinHousehold, personLabel, personPhrase, readHouseholdMap, readHouseholdMarks, type HouseholdMap, type Person, type PersonId } from "../../lib/household/state";
import { selectionKey, takePersonTarget } from "../../lib/household/concern";
import { PHASES, PROGRAMMES, PROGRAMME_IDS, fitsPerson, type Phase, type ProgrammeId } from "../../lib/programmes/catalogue";
import {
  EMPTY, MAX_RUNS, PROGRAMMES_SLICE, finish, forMap, markStep, pruneRuns, readProgrammes, remove, start, viewRun, wouldReplace,
  type Run, type RunStep, type StoredProgrammes, type Who,
} from "../../lib/programmes/state";
import { useSharingHere } from "../../lib/sync/viewer";
import styles from "./programmes.module.css";

function formatDay(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
}

const whoLabel = (map: HouseholdMap, who: Who, viewer: PersonId | null) => {
  if (who === "home") return "The whole household";
  const person = map.people.find(({ id }) => id === who);
  return person ? personLabel(map, person, viewer) : "";
};

export function ProgrammesApp({ baseSchema, syncOn = false }: { baseSchema: MemberSchema; syncOn?: boolean }) {
  // On a shared plan, the adult reading this page is "you" (Team 4's viewer contract); null means the map's "you" entry.
  const { viewer, loaded } = useSharingHere(syncOn);
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready: memberReady, message, update } = useMember(schema);
  // The linked person, bound to the household map it was taken on (selectionKey, Astra roll-44 Q06 J01-5).
  const [aim, setAim] = useState<{ person: Person["id"] | "unknown" | "older"; on: string } | null>(null);
  // The household map link's person is taken once the saved map can be read, so it is checked against that map.
  const [aimTaken, setAimTaken] = useState(false);
  // Hold person labels until the shared-plan viewer is known, so a partner never briefly sees the maker as "You". Hold
  // the start cards until a linked person is taken too, so nobody else is ever shown as chosen first (Astra Q17 J01-7).
  const ready = memberReady && loaded && aimTaken;
  const [startedOn, setStarted] = useState<{ run: string; on: string } | null>(null);
  const [refused, setRefused] = useState<"full" | "failed" | null>(null);
  const today = todayLocal();

  const slices = state.version === 2 ? state.slices : {};
  const stored = slices[SLICE] === undefined ? null : readHouseholdMap(slices[SLICE]);
  const map = stored && joinHousehold(stored, slices[MARKS_SLICE] === undefined ? null : readHouseholdMarks(slices[MARKS_SLICE]));

  // A person on the household map preselects them through this tab's memory, bound to the signed-in adult's account id
  // and that household map, never the address: a fragment still shows in history and copied links (Astra R40 J01-6). An
  // older "#person=" address is never read for who it names, but it did name somebody, so nobody is picked for the adult
  // (roll-14 Q16 J01-10). A person aimed at on a map since replaced comes back
  // as "unknown": the adult chooses, and nobody else is picked for them (Astra Q17 J01-7).
  // Every choice on the page is bound to the map it was made on (Astra roll-44 Q06 J01-5): once another tab saves a
  // different household map, even one that looks the same, the link's person comes back as "unknown" and the start cards
  // and run cards start afresh (keyed by `on`), so nobody on the new map inherits a choice made for the old one.
  const on = selectionKey(map ?? undefined);
  useEffect(() => {
    if (!memberReady || !loaded || aimTaken) return;
    const aimed = takePersonTarget(map ?? undefined);
    if (aimed === "unknown" || isPersonId(aimed)) setAim({ person: aimed, on });
    else if (/^#person=/.test(window.location.hash)) setAim({ person: "older", on });
    setAimTaken(true);
  }, [memberReady, loaded, aimTaken]); // eslint-disable-line react-hooks/exhaustive-deps
  // An older address opened while this page is already open changes only the fragment. Each one starts the cards afresh, so
  // nobody chosen for one link stays chosen for the next (Astra roll-83 Q01 J01-2).
  const [olderLinks, setOlderLinks] = useState(0);
  useEffect(() => {
    const older = () => { if (/^#person=/.test(window.location.hash)) { setAim({ person: "older", on }); setOlderLinks((n) => n + 1); } };
    window.addEventListener("hashchange", older);
    return () => window.removeEventListener("hashchange", older);
  }, [on]);
  const person = aim === null ? null : aim.on === on ? aim.person : "unknown";
  const started = startedOn?.on === on ? startedOn.run : null;
  const programmes = (slices[PROGRAMMES_SLICE] === undefined ? null : readProgrammes(slices[PROGRAMMES_SLICE])) ?? EMPTY;

  /** Applies a change and stores it. True only once something has changed and been saved. */
  function save(change: (current: StoredProgrammes) => StoredProgrammes): Saving {
    let changed = false;
    const saved = update((member) => {
      if (member.version !== 2) return member;
      const read = (member.slices[PROGRAMMES_SLICE] === undefined ? null : readProgrammes(member.slices[PROGRAMMES_SLICE])) ?? EMPTY;
      const onMap = member.slices[SLICE] === undefined ? null : readHouseholdMap(member.slices[SLICE]);
      const current = onMap ? pruneRuns(read, { ...onMap, marks: {} }) : read;
      const next = change(current);
      changed = next !== current;
      if (next === read) return member;
      const slices = { ...member.slices };
      if (next.runs.length) slices[PROGRAMMES_SLICE] = next; else delete slices[PROGRAMMES_SLICE];
      return { ...member, slices };
    });
    return afterSave(saved, (done) => done && changed);
  }

  const lede = <p className={styles.lede}>Guided plans for the moments that change a household’s setup, with steps for getting started and a look back later. Start whenever you’re ready: later dates count from the day you start. Kept in this browser only. Nothing here is sent to KeepWise.</p>;

  // Until the browser record is read, hold the space the no-map panel takes so the page does not jump.
  if (!ready || !map) return <div className={styles.root} aria-busy={!ready}>
    {lede}
    <section className={styles.glass} aria-labelledby={ready ? "map-first" : undefined} aria-hidden={!ready || undefined} style={ready ? undefined : { visibility: "hidden" }}>
      <h2 id={ready ? "map-first" : undefined} className={styles.h2}>Start with your household map</h2>
      <p>Programmes are worked out from who is in your household and what they use. It takes about three minutes.</p>
      <p><a className="button button-primary" href="/library/household" tabIndex={ready ? undefined : -1}>Make your household map</a></p>
    </section>
    <p role="status" aria-live="polite" className={styles.small}>{message}</p>
  </div>;

  const runs = forMap(programmes, map);
  const running = runs.filter((run) => run.end === undefined);
  const finished = runs.filter((run) => run.end !== undefined);
  const focus = person && map.people.find(({ id }) => id === person);
  // The link asked for someone who isn't on the map now. Nobody else is chosen for the adult.
  const link = focus ? focus.id : person === "older" ? "older" as const : person ? "unknown" as const : null;

  return <div className={styles.root} data-programmes>
    {lede}
    {started && <p className={styles.celebrate} role="status">Started. The first steps are below.</p>}
    {refused && !(refused === "full" && runs.length < MAX_RUNS) && <p role="status">{refused === "full"
      ? `You have ${MAX_RUNS} saved programmes. Remove a finished one to start another. You can finish a running one first.`
      : "This programme couldn’t be started."}</p>}

    {running.length > 0 && <section aria-labelledby="running">
      <h2 id="running" className={styles.h2}>Running now</h2>
      <ul className={styles.list}>{running.map((run) => <li key={`${run.p}/${run.who}/${run.on}/${on}`}>
        <RunCard map={map} viewer={viewer} run={run} today={today} save={save} open={started === `${run.p}/${run.who}`} />
      </li>)}</ul>
    </section>}

    <section aria-labelledby="start-one">
      <h2 id="start-one" className={styles.h2}>{focus ? `Start a programme for ${personPhrase(map, focus, viewer)}` : "Start a programme"}</h2>
      <ul className={styles.grid}>{PROGRAMME_IDS.map((id) => <li key={`${id}/${on}/${olderLinks}`}>
        <StartCard map={map} viewer={viewer} id={id} runs={running} preselect={link}
          replaces={(who, pick) => wouldReplace(programmes, id, who, pick, today)} onStart={(who, pick, replace) => {
            const full = runs.length >= MAX_RUNS && !runs.some((run) => run.p === id && run.who === who && run.on === today);
            void afterSave(save((current) => start(current, map, id, who, pick, today, replace)), (ok) => {
              setStarted(ok ? { run: `${id}/${who}`, on } : null);
              setRefused(ok ? null : full ? "full" : "failed");
            });
          }} />
      </li>)}</ul>
    </section>

    {finished.length > 0 && <section aria-labelledby="finished">
      <h2 id="finished" className={styles.h2}>Finished</h2>
      <ul className={styles.list}>{finished.map((run) => {
        const view = viewRun(map, run, today, viewer);
        return <li key={`${run.p}/${run.who}/${run.on}`} className={styles.row}>
          <span>{PROGRAMMES[run.p].title}, {whoLabel(map, run.who, viewer)}: {view.done} of {view.total} steps, finished {formatDay(run.end!)}.</span>
          <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => save((c) => remove(c, run))}>Remove</button>
        </li>;
      })}</ul>
    </section>}
    <p role="status" aria-live="polite" className={styles.small}>{message}</p>
  </div>;
}

function StartCard({ map, viewer, id, runs, preselect, replaces, onStart }: {
  map: HouseholdMap; viewer: PersonId | null; id: ProgrammeId; runs: Run[]; preselect: Person["id"] | "unknown" | "older" | null;
  replaces: (who: Who, pick: string | undefined) => boolean; onStart: (who: Who, pick: string | undefined, replace: boolean) => void;
}) {
  const programme = PROGRAMMES[id];
  const busy = (who: Who) => runs.some((run) => run.p === id && run.who === who);
  const people = programme.household ? [] : map.people.filter((p) => fitsPerson(programme, p) && !busy(p.id));
  // A link for one person must never quietly start a programme for another.
  const wanted = programme.household ? undefined : map.people.find((p) => p.id === preselect);
  const initial = preselect === "unknown" || preselect === "older" ? undefined : wanted ? people.find((p) => p.id === wanted.id)?.id : people[0]?.id;
  // Worked out while rendering, so there's never a moment when someone else is selected. A new link resets the choice.
  const [choice, setChoice] = useState<{ link: Person["id"] | "unknown" | "older" | null; id: Person["id"] }>();
  const who = choice && choice.link === preselect && people.some((p) => p.id === choice.id) ? choice.id : initial;
  const chosen = people.find((p) => p.id === who);
  const options = chosen && programme.pick ? programme.pick.options(chosen) : {};
  const optionKeys = Object.keys(options);
  const [pick, setPick] = useState<string | undefined>(optionKeys[0]);
  useEffect(() => { setPick(optionKeys[0]); }, [who, optionKeys[0]]); // eslint-disable-line react-hooks/exhaustive-deps

  const unavailable = programme.household ? busy("home") : people.length === 0;
  const target: Who | undefined = programme.household ? "home" : chosen?.id;
  const replacing = target !== undefined && replaces(target, programme.pick ? pick : undefined);
  return <article className={`${styles.glass} ${styles.card}`} aria-labelledby={`start-${id}`}>
    <h3 id={`start-${id}`} className={styles.h3}>{programme.title}</h3>
    <p className={styles.muted} style={{ margin: 0 }}>{programme.lead}</p>
    {unavailable
      ? <p className={styles.small} style={{ margin: 0 }}>{programme.household ? "Running now."
        : map.people.some((p) => fitsPerson(programme, p)) ? "Running for everyone it fits."
          : <>For {programme.forWhom.charAt(0).toLowerCase() + programme.forWhom.slice(1)} <a href="/library/household">Add them on the household map.</a></>}</p>
      : <>
        {!programme.household && <label className={styles.field}>
          <span className={styles.small}>Who is it for?</span>
          <select className={styles.select} value={who ?? ""} onChange={(e) => setChoice({ link: preselect, id: e.target.value as Person["id"] })}>
            {!chosen && <option value="" disabled>Choose someone</option>}
            {people.map((p) => <option key={p.id} value={p.id}>{personLabel(map, p, viewer)}</option>)}
          </select>
        </label>}
        {preselect === "unknown" && !chosen && !programme.household && <p className={styles.small} style={{ margin: 0 }}>Your household map has changed since you followed that link. Choose who this is for.</p>}
        {wanted && !chosen && <p className={styles.small} style={{ margin: 0 }}>{busy(wanted.id)
          ? "This programme is already running for the person you selected."
          : "This programme doesn’t fit the person you selected. Choose someone else."}</p>}
        {programme.pick && chosen && <label className={styles.field}>
          <span className={styles.small}>{programme.pick.question}</span>
          <select className={styles.select} value={pick} onChange={(e) => setPick(e.target.value)}>
            {optionKeys.map((key) => <option key={key} value={key}>{options[key as keyof typeof options]}</option>)}
          </select>
        </label>}
        {replacing && <p className={styles.small} style={{ margin: 0 }}>You already finished this programme today. Starting it for a different choice will replace that saved progress.</p>}
        <p style={{ margin: 0 }}><button type="button" className={`button button-primary ${styles.button}`} disabled={target === undefined}
          onClick={() => onStart(target!, programme.pick ? pick : undefined, replacing)}>
          {replacing ? "Replace it and start" : "Start this programme"}
        </button></p>
      </>}
  </article>;
}

function RunCard({ map, viewer, run, today, save, open }: {
  map: HouseholdMap; viewer: PersonId | null; run: Run; today: string; save: (change: (c: StoredProgrammes) => StoredProgrammes) => Saving; open: boolean;
}) {
  const view = viewRun(map, run, today, viewer);
  const programme = PROGRAMMES[run.p];
  const [confirmStop, setConfirmStop] = useState(false);
  const pct = view.total ? Math.round((view.done / view.total) * 100) : 0;
  const phases = (Object.keys(PHASES) as Phase[]).filter((phase) => view.steps.some((s) => s.phase === phase));
  const headingId = `run-${run.p}-${run.who}`;
  return <article className={`${styles.glass} ${styles.card}`} aria-labelledby={headingId}>
    <div className={styles.head}>
      <h3 id={headingId} className={styles.h3}>{programme.title}</h3>
      <span className={styles.tag}>{whoLabel(map, run.who, viewer)}</span>
    </div>
    <p className={styles.small} style={{ margin: 0 }}>Started {formatDay(run.on)}. {view.done} of {view.total} steps done.</p>
    {run.who !== "home" && map.people.some((p) => p.id === run.who && !fitsPerson(programme, p))
      && <p className={styles.small} style={{ margin: 0 }}>This programme was started in an earlier age band. You can review or finish it.</p>}
    <div className={styles.meter} role="img" aria-label={`${view.done} of ${view.total} steps done`}><span style={{ width: `${pct}%` }} /></div>
    {view.next
      ? <>
        <p style={{ margin: 0 }}><strong>Next:</strong> {view.next.title}{view.next.status === "soon" ? `, from ${formatDay(view.next.from)}` : ""}.</p>
        {view.next.status === "now" && <StepCard step={view.next} onToggle={(done) => save((c) => markStep(c, run, view.next!.id, done, today))} />}
      </>
      : <p className={styles.celebrate} style={{ margin: 0 }}>Every step is done.</p>}
    <details open={open}>
      <summary className={styles.summary}>All {view.total} steps</summary>
      {phases.map((phase) => <div key={phase}>
        <h4 className={styles.h4}>{PHASES[phase].label}</h4>
        <ul className={styles.list}>{view.steps.filter((s) => s.phase === phase).map((step) => <li key={step.id}>
          <StepCard step={step} onToggle={(done) => save((c) => markStep(c, run, step.id, done, today))} />
        </li>)}</ul>
      </div>)}
    </details>
    <div className={styles.row}>
      {view.next === null || confirmStop
        ? <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => save((c) => finish(c, run, today))}>
          {view.next === null ? "Mark the programme finished" : "Yes, finish it now"}
        </button>
        : <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => setConfirmStop(true)}>Finish early</button>}
    </div>
  </article>;
}

function StepCard({ step, onToggle }: { step: RunStep; onToggle: (done: boolean) => void }) {
  const done = step.status === "done";
  return <div className={`${styles.step} ${done ? styles.stepDone : ""}`}>
    <div className={styles.head}>
      <strong>{step.title}</strong>
      <span className={`${styles.tag} ${done ? styles.tagDone : step.status === "soon" ? styles.tagSoon : ""}`}>
        {done ? `Done ${formatDay(step.doneOn!)}` : step.status === "soon" ? `From ${formatDay(step.from)}` : `About ${step.minutes} min`}
      </span>
    </div>
    {!done && <>
      <p className={styles.muted} style={{ margin: 0 }}>{step.why}</p>
      <ol className={styles.steps}>{step.steps.map((line, i) => <li key={i}><StepLine line={line} /></li>)}</ol>
      {step.link && <p style={{ margin: 0 }}><a href={step.link.href}>{step.link.label}</a></p>}
    </>}
    <p style={{ margin: 0 }}>
      <button type="button" className={`button ${done ? "button-secondary" : "button-primary"} ${styles.button}`} onClick={() => onToggle(!done)}
        aria-label={done ? `Undo: ${step.title}` : `Mark done: ${step.title}`}>
        {done ? "Undo" : step.status === "soon" ? "I’ve already done this" : "Mark done"}
      </button>
    </p>
  </div>;
}

/** Northern Ireland's alternative police number is the one link in its line; 101 stays plain text (shared words item 4). */
const NI_NUMBER = "028 9065 0222";
function StepLine({ line }: { line: string }) {
  const at = line.indexOf(NI_NUMBER);
  if (at < 0) return <>{line}</>;
  return <>{line.slice(0, at)}<a href="tel:02890650222">{NI_NUMBER}</a>{line.slice(at + NI_NUMBER.length)}</>;
}
