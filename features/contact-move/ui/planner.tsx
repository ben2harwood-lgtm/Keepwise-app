"use client";

import Link from "next/link";
import React, { useMemo, useState } from "react";
import { sliceReaders } from "../../_shell/generated-state";
import { todayLocal } from "../../../lib/first-phone/progress";
import { useMember } from "../../../lib/member/browser";
import type { MemberSchema } from "../../../lib/member/types";
import { memberButton, memberInput } from "../../../lib/member/ui";
import {
  changeTrack, CHANNEL_LABELS, FALLBACK_LABELS, isProviderStep, moveGap, moveText,
  nextStep, STATUS_LABELS, STEP_DETAILS,
} from "../plan";
import { moveDependencies } from "../dependencies";
import { CHANNELS, emptyMove, FALLBACKS, readSlice, STEPS, type Channel, type Fallback } from "../state";
import { appSaveClick } from "../../../lib/files/output";

const slice = "contact-move";

export function ContactMove({ baseSchema }: { baseSchema: MemberSchema }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready, message, update } = useMember(schema);
  const [channel, setChannel] = useState<Channel>("phone");
  const [output, setOutput] = useState<{ day: string; text: string } | null>(null);
  const move = state.version === 2 ? readSlice(state.slices[slice]) ?? emptyMove() : emptyMove();
  const track = move[channel];
  const dependencies = moveDependencies(channel, state.version === 2 ? state.slices["recovery-map"] : null);
  const next = nextStep(track);

  function apply(action: Parameters<typeof changeTrack>[1]) {
    setOutput(null);
    update((member) => {
      if (member.version !== 2) return member;
      const current = readSlice(member.slices[slice]) ?? emptyMove();
      return {
        ...member,
        slices: { ...member.slices, [slice]: { ...current, [channel]: changeTrack(current[channel], action, todayLocal()) } },
      };
    });
  }

  return <>
    <p>The example assumes one current working method. The checklist keeps that method in the plan throughout the rehearsal.</p>
    <fieldset disabled={!ready} style={{ minWidth: 0 }}>
      <legend>Rehearse a move</legend>
      <p><label>What is moving?<br />
        <select style={memberInput} value={channel} onChange={(event) => {
          setChannel(event.currentTarget.value as Channel);
          setOutput(null);
        }}>
          {CHANNELS.map((item) => <option key={item} value={item}>{CHANNEL_LABELS[item]}</option>)}
        </select>
      </label></p>
      {!track.inventoried ? <button type="button" className="button button-secondary" style={memberButton}
        onClick={() => apply({ kind: "inventory" })}>Open the dependency checklist</button>
        : <p><label>What would still work on its own?<br />
          <select style={memberInput} value={track.fallback}
            onChange={(event) => apply({ kind: "fallback", fallback: event.currentTarget.value as Fallback })}>
            {FALLBACKS.map((item) => <option key={item} value={item}>{FALLBACK_LABELS[item]}</option>)}
          </select>
        </label></p>}
      {track.inventoried && <section aria-labelledby="move-dependencies">
        <h2 id="move-dependencies">{dependencies.source}</h2>
        <p>Start with account categories where a route is unknown or missing. Categories outside this map remain unknown.</p>
        {dependencies.entries.length === 0 ? <p>No other account categories are mapped.</p>
          : <ol>{dependencies.entries.map(({ id, label, detail }) => <li key={id}><strong>{label}</strong> · {detail}</li>)}</ol>}
      </section>}
      <p>{moveGap(track)}</p>
      {track.inventoried && <ol>
        {STEPS.map((step) => <li key={step}>
          <strong>{STEP_DETAILS[step].label}</strong>
          <p>{STEP_DETAILS[step].why}<br />{STATUS_LABELS[track.steps[step]]}.</p>
          {step === next && <button type="button" className="button button-secondary" style={memberButton}
            onClick={() => apply({ kind: "advance", step })}>
            {track.steps[step] === "pending" ? "Record adult confirmation in the example"
              : isProviderStep(step) ? "Mark new method pending" : "Mark example check complete"}
            <span className="sr-only"> · {STEP_DETAILS[step].label}</span>
          </button>}
        </li>)}
      </ol>}
      {track.inventoried && <p>
        <button type="button" className="button button-secondary" style={memberButton} onClick={() => {
          const day = todayLocal();
          setOutput({ day, text: moveText(channel, track, day, dependencies) });
        }}>Prepare dated checklist</button>{" "}
        <button type="button" className="button button-secondary" style={memberButton}
          onClick={() => apply({ kind: "restart" })}>Clear this rehearsal</button>
      </p>}
    </fieldset>
    <p role="status">{message}</p>
    {output && <p role="status">Checklist prepared on <time>{output.day}</time>.{" "}
      <a download={`contact-move-${output.day}.txt`} data-kw-save
        onClick={(event) => void appSaveClick(event, `contact-move-${output.day}.txt`, "text/plain")} href={`data:text/plain;charset=utf-8,${encodeURIComponent(output.text)}`}>
        Download checklist
      </a>
    </p>}
    <p><Link prefetch={false} href="/library/x/recovery-map">Open the recovery dependency map</Link></p>
    <p><Link prefetch={false} href="/library/household#backup">Manage saved household choices</Link></p>
  </>;
}
