"use client";

import { CalendarReminderButton } from "../../calendar-reminders/ui/button";
import { useMemo, useState } from "react";
import { CHILD_LINES } from "../../../components/FirstPhonePack";
import { TASK_OWNER_ROLES } from "../../../contracts/task";
import { todayLocal } from "../../../lib/first-phone/progress";
import { useMember } from "../../../lib/member/browser";
import type { MemberSchema } from "../../../lib/member/types";
import { sliceReaders } from "../../_shell/generated-state";
import {
  coordinationSlug, freshCoordination, initialRules, maxDecisions, readSlice, reasons, reviseMemberCoordination, ruleIds,
  taskIds, taskStates, type BoardTask, type Coordination, type CoordinationAction, type RuleId,
} from "../state";
import styles from "./coordination.module.css";
import { printPage } from "../../../lib/files/output";
import { PrintLabel } from "@/components/files/PrintLabel";

const ruleLabels: Record<RuleId, string> = {
  "ask-for-help": CHILD_LINES[0],
  "agree-apps": CHILD_LINES[1],
  "ask-before-paying": CHILD_LINES[2],
  "charging-place": CHILD_LINES[4],
  "adults-listen": "Adults will listen when someone asks for help, even if a rule was broken.",
  "adults-explain": "Adults will explain the settings they choose and why.",
};
const reasonLabels = {
  "first-agreement": "First agreement",
  "routine-change": "Routine changed",
  review: "Discussed together",
  correction: "Corrected an earlier decision",
  undo: "Returned to earlier rules",
} as const;
const taskLabels = {
  "review-settings": "Review one device or app setting",
  "try-routine": "Try the agreed routine",
  "talk-about-requests": "Rehearse checking a request",
  "plan-next-review": "Plan the next family review",
} as const;
const ownerLabels = {
  adult: "Adult on duty",
  parent: "Parent",
  carer: "Carer",
  "trusted-helper": "Trusted helper",
  together: "Together",
} as const;
const taskStateLabels = {
  "not-started": "Still open",
  "in-progress": "In progress",
  "marked-complete": "Marked complete",
  "needs-recheck": "Revisit",
} as const;
const reviewStatusLabels = {
  scheduled: "Planned",
  "in-progress": "In progress",
  skipped: "Paused",
  completed: "Finished",
} as const;

const button = "button button-secondary";
/** What this tool keeps, and where (useMember: the member record in this browser's local storage, inside the household backup file). */
const STORED = "What this browser keeps: your agreement versions, task owners, dates and review steps. They are included in the household backup file when you download it from Household. Anyone who uses this browser profile can see them. Calendar files and printed sheets go where you save or print them, which can include a cloud service that copies them to other devices.";
type Send = (action: CoordinationAction) => void;

function Agreement({ current, send }: { current: Coordination; send: Send }) {
  const latest = current.history[current.history.length - 1];
  const [draft, setDraft] = useState<RuleId[]>([...(latest?.rules ?? initialRules)]);
  const [reason, setReason] = useState<(typeof reasons)[number]>(latest ? "review" : "first-agreement");
  const hasAdult = draft.includes("adults-listen") || draft.includes("adults-explain");

  return (
    <section className={styles.section}>
      <h2>Living household agreement</h2>
      <p>{latest ? `Agreed version ${latest.version} · ${latest.day}` : "Choose the first rules to agree together."}</p>
      <fieldset className={`card ${styles.fields}`}>
        <legend>Choose the rules to accept</legend>
        {ruleIds.map((id) => (
          <label key={id} className={styles.check}>
            <input type="checkbox" checked={draft.includes(id)} onChange={(event) => {
              const checked = event.currentTarget.checked;
              setDraft((previous) => checked ? [...previous, id] : previous.filter((item) => item !== id));
            }} />
            <span>{ruleLabels[id]}</span>
          </label>
        ))}
        <label className={styles.control}>
          Reason
          <select value={reason} onChange={(event) => setReason(event.currentTarget.value as typeof reason)}>
            {reasons.map((id) => <option key={id} value={id}>{reasonLabels[id]}</option>)}
          </select>
        </label>
        {!hasAdult && <p>Choose at least one adult commitment.</p>}
        <div className={styles.actions}>
          <button type="button" className="button button-primary" disabled={!hasAdult || current.history.length >= maxDecisions}
                  onClick={() => send({ type: "accept", reason, rules: draft })}>Accept and save revision</button>
          {current.history.length > 1 && current.history.length < maxDecisions && <button type="button" className={button}
            onClick={() => send({ type: "undo" })}>Return to the previous rules</button>}
        </div>
        {current.history.length >= maxDecisions && <p>Decision history is full. Download a copy before clearing this coordination workspace.</p>}
      </fieldset>
      <p><a href="/library/first-phone/pack">Open the First Phone agreement and handover pack</a></p>
    </section>
  );
}

function TaskEditor({ task, send }: { task: BoardTask; send: Send }) {
  const [owner, setOwner] = useState(task.ownerRole);
  const [revisit, setRevisit] = useState(task.reviewDate ?? "");
  const [status, setStatus] = useState(task.state);

  return (
    <fieldset className={`card ${styles.fields}`}>
      <legend>{taskLabels[task.id]}</legend>
      {task.completedOn && <p>{taskStateLabels["marked-complete"]} on <time dateTime={task.completedOn}>{task.completedOn}</time>.</p>}
      <div className={styles.inline}>
        <label className={styles.control}>
          Who will do this?
          <select value={owner} onChange={(event) => setOwner(event.currentTarget.value as typeof owner)}>
            {TASK_OWNER_ROLES.map((id) => <option key={id} value={id}>{ownerLabels[id]}</option>)}
          </select>
        </label>
        <label className={styles.control}>
          Revisit on
          <input type="date" min="0100-01-01" max="9999-12-31" value={revisit}
                 onChange={(event) => setRevisit(event.currentTarget.value)} />
        </label>
        <label className={styles.control}>
          Status
          <select value={status} onChange={(event) => setStatus(event.currentTarget.value as typeof status)}>
            {taskStates.map((id) => <option key={id} value={id}>{taskStateLabels[id]}</option>)}
          </select>
        </label>
      </div>
      <button type="button" className={button}
        onClick={() => send({ type: "task", id: task.id, ownerRole: owner, state: status, reviewDate: revisit || null })}>Save task</button>
      {" "}<CalendarReminderButton date={task.reviewDate} kind="recheck" context={taskLabels[task.id]} className={button} />
    </fieldset>
  );
}

function ReviewPanel({ current, send }: { current: Coordination; send: Send }) {
  const review = current.review;
  const [date, setDate] = useState(review?.scheduledFor ?? "");
  const latest = current.history[current.history.length - 1];
  const steps = [
    ["Useful update", latest ? `Household agreement version ${latest.version} was saved on ${latest.day}.` : "Choose one rule to talk about and save your first agreement."],
    ["Discuss together", "What is one thing from this week you would keep or change?"],
    ["Try a set-up task", "Choose one item from the responsibility board and decide who will do it."],
    ["Optional rehearsal", "Use an invented request and practise checking it through a contact route you already know."],
  ] as const;
  return (
    <section className={styles.section}>
      <h2>Short family review</h2>
      <label className={styles.control}>
        Review date
        <input type="date" min="0100-01-01" max="9999-12-31" value={date}
               onChange={(event) => setDate(event.currentTarget.value)} />
      </label>
      <button type="button" className={button} disabled={!date} onClick={() => send({ type: "schedule", date })}>Save review date</button>
      {review && <p>{reviewStatusLabels[review.status]} · <time dateTime={review.scheduledFor}>{review.scheduledFor}</time>
        {review.completedOn && <> · finished <time dateTime={review.completedOn}>{review.completedOn}</time></>}</p>}
      {review && review.status !== "completed" && <p><CalendarReminderButton date={review.scheduledFor} kind="review" context="Short family review" className={button} /></p>}
      {review && (review.status === "scheduled" || review.status === "skipped") && (
        <button type="button" className={button} onClick={() => send({ type: "begin" })}>
          {review.status === "scheduled" ? "Start review" : "Resume review"}
        </button>
      )}
      {review?.status === "in-progress" && (
        <>
          <h3>{steps[review.step][0]}</h3>
          <p>{steps[review.step][1]}</p>
          {review.step === 2 && <p><a href="#household-role-board">Go to the responsibility board</a></p>}
          <div className={styles.actions}>
            <button type="button" className={button} onClick={() => send({ type: "next" })}>
              {review.step === 3 ? "Finish review" : "Next step"}
            </button>
            {review.step === 3 && <button type="button" className={button} onClick={() => send({ type: "next" })}>Skip rehearsal and finish</button>}
            <button type="button" className={button} onClick={() => send({ type: "skip" })}>Pause review</button>
          </div>
        </>
      )}
    </section>
  );
}

const sheetTitles = {
  checking: "Family checking card",
  carer: "Carer brief",
  "two-home": "Two-home sheet",
} as const;

function PrintableSheets({ twoHomeLines }: { twoHomeLines: string[][] }) {
  const [sheet, setSheet] = useState<keyof typeof sheetTitles>("checking");
  return (
    <section className={styles.section}>
      <div className="no-print">
        <h2>Print a sheet</h2>
        <label className={styles.control}>
          Sheet
          <select value={sheet} onChange={(event) => setSheet(event.currentTarget.value as typeof sheet)}>
            {Object.entries(sheetTitles).map(([id, title]) => <option key={id} value={id}>{title}</option>)}
          </select>
        </label>
        <button type="button" className={button} data-kw-print onClick={() => void printPage()}><PrintLabel>Print selected sheet</PrintLabel></button>
        {sheet === "two-home" && <p><a href="/library/tools/caregiver-sheet">Choose different wording in the Caregiver and Two-Home tool</a></p>}
      </div>
      <article className={`card ${styles.sheet}`}>
        <h3>{sheetTitles[sheet]}</h3>
        {sheet === "checking" && <ol>
          <li>Pause and say what the message asks you to do.</li>
          <li>Check with a trusted person through a number or route you already know.</li>
          <li>Agree how to reach another trusted person if the first person is unavailable.</li>
          <li>If you use a private family phrase, agree it offline and leave it off this card.</li>
        </ol>}
        {sheet === "carer" && <ul>
          <li>Before the handover, agree which activity to open and when to stop.</li>
          <li>Use the household’s usual checking routine before any download, payment or new contact.</li>
          <li>If something is unclear, pause and speak directly with the adult responsible for the decision.</li>
        </ul>}
        {sheet === "two-home" && <dl>{twoHomeLines.map(([title, text]) => <div key={title}>
          <dt>{title}</dt><dd>{text}</dd>
        </div>)}</dl>}
      </article>
    </section>
  );
}

export default function HouseholdCoordination({ schema, twoHomeLines }: {
  schema: MemberSchema;
  twoHomeLines: string[][];
}) {
  const withSlices = useMemo(() => ({ ...schema, sliceReaders }), [schema]);
  const { state, ready, update, message } = useMember(withSlices);
  const [confirmClear, setConfirmClear] = useState(false);
  const current = (state.version === 2 && readSlice(state.slices[coordinationSlug])) || freshCoordination();
  const latestAgreement = current.history[current.history.length - 1];

  // useMember's update takes the household save lock, then reads, changes and writes inside it. The revision check in
  // reviseMemberCoordination refuses a change made from an out-of-date view (another tab saved first).
  function send(action: CoordinationAction) {
    update((latest) => reviseMemberCoordination(latest, current.revision, action, todayLocal()));
  }

  return (
    <>
      <div className="no-print">
        <p>An adult runs this with a young person. Choose from the shared wording below.</p>
        <p>{STORED}</p>
        <fieldset disabled={!ready} className={`kw-glass ${styles.workspace}`}>
          <legend>Household choices</legend>
          <Agreement key={JSON.stringify(latestAgreement)} current={current} send={send} />
          <section className={styles.section} id="household-role-board">
            <h2>Responsibility board</h2>
            {taskIds.map((id) => {
              const task = current.tasks.find((item) => item.id === id)
                ?? { id, ownerRole: "together", state: "not-started", reviewDate: null, completedOn: null } as const;
              return <TaskEditor key={`${id}:${task.ownerRole}:${task.state}:${task.reviewDate}:${task.completedOn}`} send={send} task={task} />;
            })}
          </section>
          <ReviewPanel key={`review-${current.review?.scheduledFor ?? ""}`} current={current} send={send} />
          <section className={styles.section}>
            <h2>Decision history</h2>
            {!current.history.length && <p>No agreement revisions saved yet.</p>}
            <ol className={styles.history}>{[...current.history].reverse().map((entry) => (
              <li key={entry.version}>
                <strong>Version {entry.version}</strong> · <time dateTime={entry.day}>{entry.day}</time> · {reasonLabels[entry.reason]}
                <ul>{entry.rules.map((id) => <li key={id}>{ruleLabels[id]}</li>)}</ul>
              </li>
            ))}</ol>
            <p><a href="/library/household">Download or restore household choices</a></p>
            {current.history.length + current.tasks.length > 0 || current.review ? (
              confirmClear
                ? <div className={styles.actions}>
                  <button type="button" className={button} onClick={() => { send({ type: "clear" }); setConfirmClear(false); }}>
                    Clear these coordination choices
                  </button>
                  <button type="button" className={button} onClick={() => setConfirmClear(false)}>Keep choices</button>
                </div>
                : <button type="button" className={button} onClick={() => setConfirmClear(true)}>Clear coordination choices</button>
            ) : null}
          </section>
        </fieldset>
        <p role="status">{message}</p>
      </div>
      <PrintableSheets twoHomeLines={twoHomeLines} />
    </>
  );
}
