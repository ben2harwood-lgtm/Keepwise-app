"use client";

import React, { useEffect, useRef, useState } from "react";
import type { Simulation } from "../../../contracts/simulation";
import { todayLocal } from "../../../lib/first-phone/progress";
import { onStoredChange } from "../../../lib/first-phone/stored-change";
import { MEMBER_CHANGE_EVENT, MemberCleared, readMember, updateMember } from "../../../lib/member/browser";
import { settle } from "../../../lib/member/saving";
import type { MemberState } from "../../../lib/member/state";
import type { MemberSchema } from "../../../lib/member/types";
import { memberButton } from "../../../lib/member/ui";
import { sliceReaders } from "../../_shell/generated-state";
import { blankProgress, previewRevisitId, readSlice, type MissionProgress } from "../../academy-missions/state";
import { SimulationPlayer } from "../sim/ui/player";
import { recordMission, type LinkedMission } from "./link";
import { nextRevisit } from "./revisit";

const SLICE = "academy-missions";

export function MissionView({ link, practiceCase, baseSchema }: {
  link: LinkedMission; practiceCase?: Simulation; baseSchema: MemberSchema;
}) {
  const schema = { ...baseSchema, sliceReaders };
  const [progress, setProgress] = useState(blankProgress);
  const [practice, setPractice] = useState<Simulation>();
  const [message, setMessage] = useState("");
  const { lesson, mission, tool } = link;
  const result = progress.completedOn && recordMission(link, { kind: "adult-confirmed" }, progress.completedOn);
  const next = result && practiceCase && nextRevisit(mission, [practiceCase], progress.openedCase ? [progress.openedCase] : []);

  // The saved choices as they were when this page last opened or saved its progress.
  const opened = useRef<MemberState | undefined>(undefined);

  function storedProgress() {
    const member = readMember(schema);
    return member.version === 2 ? readSlice(member.slices[SLICE]) : null;
  }

  function merge(saved: MissionProgress | null) {
    return {
      ...progress,
      completedOn: saved?.completedOn ?? progress.completedOn,
      openedCase: saved?.openedCase ?? progress.openedCase,
    };
  }

  /** The progress on show was saved, and has been cleared since: it goes from here too, until the adult starts again. */
  function startAgain() {
    opened.current = undefined;
    setProgress(blankProgress);
    setPractice(undefined);
  }
  const hasMission = (member?: MemberState) => member?.version === 2 && SLICE in member.slices;

  function look() {
    try { if (hasMission(opened.current) && !hasMission(readMember(schema))) startAgain(); } catch { /* Unknown. */ }
  }
  useEffect(() => {
    const stop = onStoredChange(look);
    window.addEventListener(MEMBER_CHANGE_EVENT, look);
    return () => { stop(); window.removeEventListener(MEMBER_CHANGE_EVENT, look); };
  }, []);

  function openSaved() {
    try {
      const saved = storedProgress();
      if (!saved && hasMission(opened.current)) startAgain();
      opened.current = readMember(schema);
      if (saved) setProgress(merge(saved));
      setMessage(saved ? "Saved progress opened." : "There is no saved mission progress in this browser.");
    } catch {
      setMessage("Could not open saved progress.");
    }
  }

  function save() {
    if (!result) return;
    void settle<MemberState, void>(() => updateMember(schema, (current) => current.version === 2 ? {
      ...current, slices: { ...current.slices, [SLICE]: merge(readSlice(current.slices[SLICE])) },
    } : current, opened.current), (member) => {
      opened.current = member;
      if (member.version === 2) setProgress(readSlice(member.slices[SLICE]) ?? progress);
      setMessage("Progress saved in this browser.");
    }, (error) => {
      // Cleared since it was opened: a second press never brings it back (Astra roll-20 Q03 J01-8).
      if (error instanceof MemberCleared) {
        look();
        // Only something else was cleared: this progress can still be saved.
        try { if (opened.current) opened.current = readMember(schema); } catch { /* Unknown. */ }
      }
      setMessage("Could not save progress. You can continue on this page.");
    });
  }

  function clearSaved() {
    void settle<MemberState | null, void>(() => storedProgress() ? updateMember(schema, (current) => {
      if (current.version !== 2 || !(SLICE in current.slices)) return current;
      const slices = { ...current.slices };
      delete slices[SLICE];
      return { ...current, slices };
    }) : null, () => {
      startAgain();
      setMessage("Mission progress cleared.");
    }, () => setMessage("Could not clear saved progress."));
  }

  return <section>
    <h2>{mission.content.title}</h2>
    <p>From <a href="/library/academy">{lesson.content.title}</a>.</p>
    <ol>
      {mission.steps.map(({ id, instruction }) => <li key={id}>{instruction}</li>)}
    </ol>
    <p>{mission.expectedOutput}</p>
    <p>{mission.safeStop} {mission.privacyBoundary}</p>
    <p><a href={tool.href}>Open {tool.title}</a>. Use your browser’s Back button to return to the mission.</p>
    {result
      ? <p role="status"><strong>{result.text}</strong> on <time dateTime={progress.completedOn ?? undefined}>{progress.completedOn}</time>.</p>
      : <button type="button" className="button" style={memberButton}
        onClick={() => setProgress({ ...progress, completedOn: todayLocal() })}>Mark this step complete</button>}

    {result && <section>
      <h3>Practise again</h3>
      {practice ? <>
        <SimulationPlayer options={[{ label: "New example", simulation: practice, together: false }]} />
        <button type="button" className="button button-secondary" style={memberButton}
          onClick={() => setPractice(undefined)}>Close practice</button>
      </> : next ? <button type="button" className="button button-secondary" style={memberButton}
        onClick={() => {
          setPractice(next);
          setProgress({ ...progress, openedCase: previewRevisitId });
        }}>Open a different example</button>
        : <p>There are no more different examples in this preview.</p>}
    </section>}
    {mission.content.privacy.saveAdultProgress && <section>
      <h3>Progress on this browser</h3>
      <p>Choose Save progress to keep the completion date and whether you opened the practice case. This browser’s household backup can include them.</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
        <button type="button" className="button button-secondary" style={memberButton} onClick={openSaved}>Open saved progress</button>
        <button type="button" className="button button-secondary" style={memberButton} disabled={!result} onClick={save}>Save progress</button>
        <button type="button" className="button button-secondary" style={memberButton} onClick={clearSaved}>Clear saved progress</button>
      </div>
      <p role="status">{message}</p>
    </section>}
  </section>;
}
