"use client";

import React, { useMemo, useState } from "react";
import { formatDay } from "../../../lib/first-phone/assemble";
import { todayLocal } from "../../../lib/first-phone/progress";
import { useMember } from "../../../lib/member/browser";
import { FIRST_HOUR_LINES } from "../../../lib/safety/help-page-lines";
import type { MemberSchema } from "../../../lib/member/types";
import { ResultCard, type ResultObservation } from "../../_kit/result";
import { sliceReaders } from "../../_shell/generated-state";
import type { RestoreReceipt } from "../../backup-restore-drill/logic";
import { makerGuidance } from "../guidance";
import {
  boundaries, checkBoundary, compareHandoverExample, handoverDevices, handoverKinds, handoverRoles,
  markObservations, stepsFor, stepText,
  type BoundaryId, type HandoverDevice, type HandoverKind, type HandoverRole, type StepId,
} from "../model";
import { changeScenario, emptyHandover, readSlice, toggleStep, type HandoverState } from "../state";
import HandBackRehearsal from "./hand-back";
import styles from "./studio.module.css";

const sliceId = "device-handover";
/** What this tool keeps, and where (useMember: the member record in this browser's local storage, inside the household backup file). */
const STORED = "What this browser keeps: your scenario, example device, role, checklist ticks with their dates and the fictional boundary example you checked. They are included in the household backup file when you download it from Household. Anyone who uses this browser profile can see them. To remove them, choose “Clear this rehearsal”.";
const unknownDevice = "The device, its settings, its accounts and the owner’s actual copy remain unknown.";

function MakerHelp({ kind, device }: Pick<HandoverState, "kind" | "device">) {
  const { ownerOnly, detail, links } = makerGuidance(kind, device);
  const content = <>
    {/* Shared words item 1, word for word, before the erase and account-removal guidance. */}
    {ownerOnly && <>
      <p><strong>{FIRST_HOUR_LINES.WATCHED}</strong></p>
      <p>{FIRST_HOUR_LINES.ABUSE_LINES}</p>
    </>}
    <p>{detail}</p>
    <ul>
      {links.map(({ id, label, href, consultedOn }) => <li key={id}>
        <a href={href} rel="noreferrer" referrerPolicy="no-referrer">{label}</a> · Source consulted <time dateTime={consultedOn}>{formatDay(consultedOn)}</time>
      </li>)}
      <li><a href="/library/platforms">Open the device and app catalogue</a></li>
    </ul>
  </>;
  return ownerOnly
    ? <details><summary>Owner only · Official account removal and erase guidance</summary>{content}</details>
    : <section aria-label="Device guidance for a loan">{content}</section>;
}

function DonorRehearsal({ state }: { state: HandoverState }) {
  const [receipt, setReceipt] = useState<RestoreReceipt | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function compare(kind: "matching" | "changed") {
    setBusy(true);
    setReceipt(null);
    setMessage("");
    try {
      const result = await compareHandoverExample(kind);
      setReceipt(result);
      setMessage("Example comparison complete.");
    } catch {
      setMessage("This browser could not compare the generated sample.");
    } finally {
      setBusy(false);
    }
  }
  const observations = markObservations(state.marks.donor);
  if (receipt) {
    const status = receipt.outcome === "match"
      ? "The generated example copy matched the generated reference."
      : receipt.outcome === "different"
        ? "The changed example copy differed from the generated reference."
        : "The browser could not compare the generated example with its reference.";
    observations.push({
      id: "sample-file",
      mode: "observed-test",
      name: "the generated sample comparison",
      text: `${status} Compared on ${formatDay(receipt.checkedAt.slice(0, 10))} (UTC).`,
    });
  }

  return <>
    <section aria-labelledby="handover-copy" className={styles.block}>
      <h3 id="handover-copy">Practise checking a copy</h3>
      <p>Compare a generated example here, or use the full backup drill to save a sample and bring it back later.</p>
      <p><a href="/library/x/backup-restore-drill">Open the backup restore drill</a></p>
      <div className={styles.actions}>
        <button type="button" className="button button-secondary" disabled={busy}
          onClick={() => void compare("matching")}>Compare a matching example</button>
        <button type="button" className="button button-secondary" disabled={busy}
          onClick={() => void compare("changed")}>Compare a changed example</button>
      </div>
      <p role="status">{message}</p>
    </section>
    <ResultCard headingLevel={3} title="Owner rehearsal record"
      examined="Owner checklist marks and the generated sample, when compared."
      observations={observations} unknown={unknownDevice}
      next="Keep the owner’s copy and a working recovery route available. Pause if either is uncertain."
      repeat="Run either generated sample again. Use the full drill for a separate downloadable receipt."
    />
    <p><a href="/library/first-phone/pack">Open the existing first-phone handover pack</a></p>
    <MakerHelp kind={state.kind} device={state.device} />
  </>;
}

function RecipientRehearsal({ state, ready, onBoundary }: {
  state: HandoverState;
  ready: boolean;
  onBoundary: (example: BoundaryId) => void;
}) {
  const { boundary } = state;
  const [choice, setChoice] = useState<BoundaryId>(boundary?.example ?? "owner-account");
  const outcome = boundary ? checkBoundary(boundary.example) : null;
  const observations: ResultObservation[] = markObservations(state.marks.recipient);
  if (outcome && boundary) {
    const day = formatDay(boundary.day);
    observations.push(...outcome.checks.map(({ id, label, outcome }): ResultObservation => ({
      id, mode: "observed-test", name: "the fictional boundary check",
      text: `${label} · ${outcome}. Recorded ${day}.`,
    })));
  }
  return <>
    <fieldset disabled={!ready} className={styles.setup}>
      <legend>Fictional recipient boundary check</legend>
      <p className={styles.field}><label htmlFor="handover-boundary">Choose a fictional example</label>
      <select id="handover-boundary" value={choice}
        onChange={(event) => setChoice(event.target.value as BoundaryId)}>
        {Object.entries(boundaries).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></p>
      <div className={styles.actions}><button type="button" className="button button-secondary"
        onClick={() => onBoundary(choice)}>Run fictional boundary check</button></div>
    </fieldset>
    <ResultCard headingLevel={3} title="Recipient rehearsal record"
      examined="Recipient checklist marks and the account, app session and sample item lists in the selected example."
      observations={observations} unknown={unknownDevice}
      next={outcome?.next ?? "Choose a fictional example to practise deciding when to pause."}
      repeat="Choose another fictional example and run the check again."
    />
    {state.kind === "lend" && <HandBackRehearsal />}
  </>;
}

export function HandoverView({
  state, ready, message, onScenario, onRole, onToggle, onBoundary, onClear,
}: {
  state: HandoverState;
  ready: boolean;
  message: string;
  onScenario: (kind: HandoverKind, device: HandoverDevice) => void;
  onRole: (role: HandoverRole) => void;
  onToggle: (step: StepId) => void;
  onBoundary: (example: BoundaryId) => void;
  /** Removes this tool's saved rehearsal from the browser. Left out where nothing is saved (tests, previews). */
  onClear?: () => void;
}) {
  const { kind, device, role, marks } = state;
  const heading = handoverRoles[role];
  return <>
    <fieldset disabled={!ready} className={styles.setup}>
      <legend>Set up a fictional handover</legend>
      <p>Choose a scenario. Changing the scenario or device starts a fresh rehearsal. This browser keeps the current checklist and example choice.</p>
      <p>{STORED}</p>
      <p className={styles.field}><label htmlFor="handover-kind">Scenario</label>
        <select id="handover-kind" value={kind}
          onChange={(event) => onScenario(event.target.value as HandoverKind, device)}>
          {Object.entries(handoverKinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </p>
      <p className={styles.field}><label htmlFor="handover-device">Example device</label>
        <select id="handover-device" value={device}
          onChange={(event) => onScenario(kind, event.target.value as HandoverDevice)}>
          {Object.entries(handoverDevices).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </p>
      <div role="group" aria-label="Checklist role" className={styles.actions}>
        {(Object.keys(handoverRoles) as HandoverRole[]).map((item) => (
          <button key={item} type="button" className="button button-secondary"
            aria-pressed={role === item} onClick={() => onRole(item)}>{handoverRoles[item]}</button>
        ))}
      </div>
    </fieldset>
    <p role="status">{message}</p>
    <section aria-labelledby="handover-checklist" className={styles.block}>
      <h2 id="handover-checklist">{heading} checklist</h2>
      <ul className={styles.checklist}>{stepsFor(kind, role).map((id) => (
        <li key={id}><label>
          <input type="checkbox" disabled={!ready} checked={marks[role].some(({ step }) => step === id)}
            onChange={() => onToggle(id)} /> {stepText(id)}
        </label></li>
      ))}</ul>
      {role === "donor"
        ? <DonorRehearsal key={`${kind}/${device}`} state={state} />
        : <RecipientRehearsal key={`${kind}/${device}`} state={state} ready={ready} onBoundary={onBoundary} />}
    </section>
    {onClear && <p><button type="button" className="button button-secondary" disabled={!ready} onClick={onClear}>Clear this rehearsal</button></p>}
  </>;
}

export default function DeviceHandover({ baseSchema }: { baseSchema: MemberSchema }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready, message, update } = useMember(schema);
  const handover = state.version === 2 ? readSlice(state.slices[sliceId]) ?? emptyHandover() : emptyHandover();

  function change(updater: (current: HandoverState) => HandoverState) {
    update((member) => member.version === 2 ? {
      ...member,
      slices: { ...member.slices, [sliceId]: updater(readSlice(member.slices[sliceId]) ?? emptyHandover()) },
    } : member);
  }

  function clear() {
    update((member) => {
      if (member.version !== 2) return member;
      const slices = { ...member.slices };
      delete slices[sliceId];
      return { ...member, slices };
    });
  }

  return <HandoverView
    state={handover} ready={ready} message={message} onClear={clear}
    onScenario={(kind, device) => change((current) => changeScenario(current, kind, device))}
    onRole={(role) => change((current) => ({ ...current, role }))}
    onToggle={(step) => change((current) => toggleStep(current, step, todayLocal()))}
    onBoundary={(example) => change((current) => current.role === "recipient"
      ? { ...current, boundary: { example, day: todayLocal() } } : current)}
  />;
}
