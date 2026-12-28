"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import { sliceReaders } from "../../_shell/generated-state";
import { householdBriefing, type DatedNotice } from "../../household-changes/changes";
import { readAnswers } from "../../../lib/first-phone/browser";
import type { FirstPhoneChoices } from "../../../lib/first-phone/choices";
import type { Consultation } from "../../../lib/member/matching";
import { readSlice as readHome } from "../../household-home/state";
import { todayLocal } from "../../../lib/first-phone/progress";
import { useMember } from "../../../lib/member/browser";
import type { MemberSchema } from "../../../lib/member/types";
import { memberButton } from "../../../lib/member/ui";
import { compileSession, GOAL_LABELS, sessionText } from "../session";
import { emptyPreferences, GOALS, readSlice, type Preferences } from "../state";
import { appSaveClick } from "../../../lib/files/output";

const slice = "household-maintenance";

export function Maintenance({ baseSchema, notices, consultations }: {
  baseSchema: MemberSchema; notices: DatedNotice[]; consultations: Consultation[];
}) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready, message, update } = useMember(schema);
  const [matchChanges, setMatchChanges] = useState(false);
  const [choices, setChoices] = useState<FirstPhoneChoices | null>(null);
  const [examples, setExamples] = useState(false);
  const [completed, setCompleted] = useState<string[]>([]);
  const [day, setDay] = useState("");
  const [output, setOutput] = useState<{ day: string; text: string } | null>(null);
  useEffect(() => { setDay(todayLocal()); }, []);

  const prefs = state.version === 2 ? readSlice(state.slices[slice]) ?? emptyPreferences() : emptyPreferences();
  const home = state.version === 2 ? readHome(state.slices["household-home"]) : null;
  const matching = matchChanges && !prefs.quiet && notices.length > 0;
  useEffect(() => {
    if (!matching) return;
    const load = () => {
      try { setChoices(readAnswers()); }
      catch { setChoices(null); }
    };
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, [matching]);

  const applicable = matching ? householdBriefing(notices, consultations, choices, true) : [];
  const actions = compileSession(prefs, home, examples, day, applicable);

  function change(changePreferences: (preferences: Preferences) => Preferences) {
    setOutput(null);
    update((member) => member.version === 2 ? {
      ...member,
      slices: { ...member.slices, [slice]: changePreferences(readSlice(member.slices[slice]) ?? emptyPreferences()) },
    } : member);
  }

  return <>
    <p>Start with what you want to do. The session uses your chosen goals and open actions from this browser’s family plan.</p>
    <fieldset disabled={!ready} style={{ minWidth: 0 }}>
      <legend>Choose goals for this session</legend>
      {GOALS.map((goal) => <p key={goal}><label><input type="checkbox" checked={prefs.goals.includes(goal)}
        onChange={(event) => {
          const checked = event.currentTarget.checked;
          change((current) => ({
            ...current,
            goals: checked ? [...new Set([...current.goals, goal])] : current.goals.filter((item) => item !== goal),
          }));
        }} />{" "}{GOAL_LABELS[goal]}</label></p>)}
      <p><label><input type="checkbox" checked={prefs.quiet} onChange={(event) => {
        const quiet = event.currentTarget.checked;
        change((current) => ({ ...current, quiet }));
      }} />{" "}Keep source-change notices quiet</label></p>
      {notices.length > 0 && !prefs.quiet && <p><label>
        <input type="checkbox" checked={matchChanges} onChange={(event) => {
          setMatchChanges(event.currentTarget.checked);
          setOutput(null);
        }} />{" "}Match current notices to saved first-phone choices
      </label></p>}
      <p><label><input type="checkbox" checked={examples} onChange={(event) => {
        setExamples(event.currentTarget.checked);
        setOutput(null);
      }} />{" "}Include fictional source changes and observation dates</label></p>
    </fieldset>
    <p role="status">{message}</p>
    <p>A quiet preference hides change notices here. This page sends no alerts and reads no device settings.</p>
    <section aria-labelledby="maintenance-actions">
      <h2 id="maintenance-actions">This session</h2>
      {actions.length === 0 ? <p>Choose a goal to see a short action.</p> : <ol>
        {actions.map((item) => <li key={item.id}>
          <h3>{item.title}</h3>
          <p>{item.why}</p>
          <p>{item.href ? <Link prefetch={false} href={item.href}>{item.action}</Link> : item.action}</p>
          <p><label><input type="checkbox" checked={completed.includes(item.id)} onChange={(event) => {
            const checked = event.currentTarget.checked;
            setCompleted((current) => checked ? [...current, item.id] : current.filter((id) => id !== item.id));
            setOutput(null);
          }} />{" "}Marked complete by you<span className="sr-only"> · {item.title}</span></label></p>
        </li>)}
      </ol>}
      {actions.length > 0 && <p><button type="button" className="button button-secondary" style={memberButton}
        onClick={() => {
          const createdOn = todayLocal();
          setOutput({ day: createdOn, text: sessionText(prefs, actions, completed, examples, createdOn) });
        }}>Prepare dated session record</button></p>}
      {output && <p role="status">Record prepared on <time>{output.day}</time>.{" "}
        <a download={`household-maintenance-${output.day}.txt`} data-kw-save
          onClick={(event) => void appSaveClick(event, `household-maintenance-${output.day}.txt`, "text/plain")}
          href={`data:text/plain;charset=utf-8,${encodeURIComponent(output.text)}`}>Download session record</a>
      </p>}
    </section>
    <p>Goal and quiet preferences are saved in this browser. Session marks last for this page visit.</p>
    <p><Link prefetch={false} href="/library/x/household-home">Open the household action record</Link> ·{" "}
      <Link prefetch={false} href="/library/household#backup">Manage saved household choices</Link></p>
  </>;
}
