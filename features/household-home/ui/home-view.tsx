"use client";

import Link from "next/link";
import React, { useId, useState, type FormEvent } from "react";
import { formatDay } from "../../../lib/first-phone/assemble";
import { memberButton, memberInput } from "../../../lib/member/ui";
import { ACTIONS, EVENTS, FOCUSES, type ActionId, type Focus, type LifeEvent } from "../journeys";
import type { buildProgramme } from "../programme";
import { isFirstRun, STARTERS, type Starter } from "../first-run";
import { RECHECK_GOAL_IDS, RECHECK_GOALS, recheckSession, recheckText, type RecheckGoal } from "../recheck";
import { CONFIRMED_BY, OWNERS, type ConfirmedBy, type HouseholdHomeState, type Owner } from "../state";
import styles from "./home.module.css";
import { appSaveClick } from "../../../lib/files/output";

type PlanEdits = {
  onSkip?: (id: ActionId) => void;
  onMove?: (id: ActionId, by: -1 | 1) => void;
  onOwner?: (id: ActionId, owner: Owner | null) => void;
  onReview?: (id: ActionId, day: string | null) => void;
  onCalendar?: (day: string) => void;
  onConfirmedBy?: (id: ActionId, by: ConfirmedBy) => void;
  onStart?: (event: LifeEvent, starter: Starter, day: string | null) => void;
  onGoal?: (goal: RecheckGoal) => void;
};

export function HouseholdHomeView({
  home, programme, ready, message, today = null, onEvent, onFocus, onToggle,
  onSkip, onMove, onOwner, onReview, onCalendar, onConfirmedBy, onStart, onGoal,
}: {
  home: HouseholdHomeState;
  /** Local day (YYYY-MM-DD) for the recheck session record. Without it, no record is offered. */
  today?: string | null;
  programme: ReturnType<typeof buildProgramme>;
  ready: boolean;
  message: string;
  onEvent: (event: LifeEvent | null) => void;
  onFocus: (focus: Focus | null) => void;
  onToggle: (id: ActionId) => void;
} & PlanEdits) {
  const local = programme.actions.flatMap((item) => item.localId ? [item.localId] : []);
  const firstRun = Boolean(onStart) && isFirstRun(home);
  return <div className={styles.home}>
    <p className={styles.intro}>This plan is for adults. Where a young person is involved, an adult runs it with them.</p>
    {firstRun && onStart ? <FirstRun ready={ready} onStart={onStart} /> : <fieldset disabled={!ready} className={`kw-glass ${styles.planner}`} style={{ minWidth: 0 }}>
      <h2 className={styles.plannerTitle}>Plan your next step</h2>
      <p><label htmlFor="family-event">What is changing?</label><br />
        <select id="family-event" value={home.event ?? ""} style={memberInput}
          onChange={(event) => onEvent((event.target.value || null) as LifeEvent | null)}>
          <option value="">Choose a situation</option>
          {Object.entries(EVENTS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </p>
      <p><label htmlFor="family-focus">What would you like to start with?</label><br />
        <select id="family-focus" value={home.focus ?? ""} style={memberInput}
          onChange={(event) => onFocus((event.target.value || null) as Focus | null)}>
          <option value="">No preference</option>
          {Object.entries(FOCUSES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </p>
    </fieldset>}
    <p role="status">{message}</p>

    {home.event && <section className={styles.plan} aria-labelledby="family-actions">
      <h2 id="family-actions">Next action</h2>
      {programme.next
        ? <p className={styles.next}><Link prefetch={false} href={programme.next.href}>{programme.next.title}</Link> {programme.next.why}</p>
        : <p>No actions are left to do in your current plan.</p>}
      {programme.gap && <p>{programme.gap}</p>}
      <h3>Your plan</h3>
      <ol>
        {programme.actions.map((item) => <li className="card" key={item.task.id}>
          <p><Link prefetch={false} href={item.href}>{item.title}</Link><br />{item.why}</p>
          {item.task.state === "needs-recheck" && <p className={styles.recheck}>Recheck this action{item.task.reviewDate ? <>: its review date was <time dateTime={item.task.reviewDate}>{formatDay(item.task.reviewDate)}</time></> : " using the current revision"}.</p>}
          {item.localId && <button type="button" className="button button-secondary" style={memberButton} disabled={!ready}
            onClick={() => { if (item.localId) onToggle(item.localId); }}>
            {item.task.state === "marked-complete" ? "Undo completion" : "Mark complete"}<span className="sr-only"> · {item.title}</span>
          </button>}
          {item.localId && <ActionEdits id={item.localId} title={item.title} owner={item.task.ownerRole as Owner}
            review={item.task.reviewDate} position={local.indexOf(item.localId)} count={local.length} ready={ready}
            edits={{ onSkip, onMove, onOwner, onReview, onCalendar }} />}
        </li>)}
      </ol>
      {programme.setAside.length > 0 && <>
        <h3>Set aside for now</h3>
        <ul>
          {programme.setAside.map((item) => <li className="card" key={item.task.id}>
            {item.title}{" "}
            {onSkip && item.localId && <button type="button" className="button button-secondary" style={memberButton} disabled={!ready}
              onClick={() => { if (item.localId) onSkip(item.localId); }}>
              Put back in the plan<span className="sr-only"> · {item.title}</span>
            </button>}
          </li>)}
        </ul>
      </>}
      {programme.consultation && <p>
        <Link prefetch={false} href="/library/whats-changing">Source consultations for your choices</Link><br />
        {programme.consultation.title} · <time dateTime={programme.consultation.consultedOn}>
          {formatDay(programme.consultation.consultedOn)}
        </time>
      </p>}
      {programme.practiceHref && <p><a href={programme.practiceHref}>Try a fictional practice conversation</a></p>}
    </section>}

    {home.event && onGoal && <RecheckSession home={home} programme={programme} ready={ready} today={today}
      onGoal={onGoal} onToggle={onToggle} />}

    <section className={`card ${styles.record}`} aria-labelledby="family-action-record">
      <h2 id="family-action-record">Action record</h2>
      {programme.records.length === 0 ? <p>Actions you mark complete will appear here.</p> : <ul>
        {programme.records.map((record) => <li key={record.id}>
          <strong>{record.title}</strong><br />
          {record.by === "another-adult" ? `Marked complete by ${CONFIRMED_BY["another-adult"]}, as you recorded it` : "Marked complete by you"}
          {record.day ? <> on <time dateTime={record.day}>{formatDay(record.day)}</time>.</> : ". No date was saved."}
          <br />{record.content}{record.current ? "" : " · Recheck this action using the current revision."}
          {onConfirmedBy && record.id in ACTIONS && <p>
            <label htmlFor={`by-${record.id}`}>Who did this?</label><br />
            <select id={`by-${record.id}`} value={record.by ?? "you"} style={memberInput} disabled={!ready}
              onChange={(event) => onConfirmedBy(record.id as ActionId, event.target.value as ConfirmedBy)}>
              <option value="you">You</option>
              <option value="another-adult">Another adult in your household</option>
            </select>
          </p>}
        </li>)}
      </ul>}
    </section>
    <nav aria-label="Open a household tool">
      <Link prefetch={false} href="/library/tools">Open tools</Link> · <Link prefetch={false} href="/library/courses">Learn and practise</Link>
    </nav>
  </div>;
}

function ActionEdits({ id, title, owner, review, position, count, ready, edits }: {
  id: ActionId;
  title: string;
  owner: Owner;
  review: string | null;
  position: number;
  count: number;
  ready: boolean;
  edits: Omit<PlanEdits, "onConfirmedBy">;
}) {
  const { onSkip, onMove, onOwner, onReview, onCalendar } = edits;
  if (!onSkip && !onMove && !onOwner && !onReview) return null;
  return <details>
    <summary>Change this action<span className="sr-only"> · {title}</span></summary>
    {onOwner && <p><label htmlFor={`owner-${id}`}>Who will do it?</label><br />
      <select id={`owner-${id}`} value={owner in OWNERS ? owner : "adult"} style={memberInput} disabled={!ready}
        onChange={(event) => onOwner(id, event.target.value as Owner)}>
        {Object.entries(OWNERS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </p>}
    {onReview && <p><label htmlFor={`review-${id}`}>Review date (optional)</label><br />
      <input id={`review-${id}`} type="date" value={review ?? ""} style={memberInput} disabled={!ready}
        onChange={(event) => onReview(id, event.target.value || null)} />
      {review && onCalendar && <> <button type="button" className="button button-secondary" style={memberButton} disabled={!ready}
        data-kw-save onClick={() => onCalendar(review)}>Download review date<span className="sr-only"> · {title}</span></button></>}
    </p>}
    {onMove && <p>
      <button type="button" className="button button-secondary" style={memberButton} disabled={!ready || position <= 0}
        onClick={() => onMove(id, -1)}>Move up<span className="sr-only"> · {title}</span></button>{" "}
      <button type="button" className="button button-secondary" style={memberButton} disabled={!ready || position < 0 || position >= count - 1}
        onClick={() => onMove(id, 1)}>Move down<span className="sr-only"> · {title}</span></button>
    </p>}
    {onSkip && <p><button type="button" className="button button-secondary" style={memberButton} disabled={!ready}
      onClick={() => onSkip(id)}>Set aside for now<span className="sr-only"> · {title}</span></button></p>}
  </details>;
}

function FirstRun({ ready, onStart }: { ready: boolean; onStart: NonNullable<PlanEdits["onStart"]> }) {
  const id = useId();
  const [event, setEvent] = useState("");
  const [starter, setStarter] = useState<Starter>("adult");
  const [day, setDay] = useState("");
  const [error, setError] = useState("");
  function submit(form: FormEvent<HTMLFormElement>) {
    form.preventDefault();
    if (!(event in EVENTS)) {
      setError("Choose what is changing first.");
      return;
    }
    setError("");
    onStart(event as LifeEvent, starter, day || null);
  }
  return <form className={`kw-glass ${styles.planner}`} onSubmit={submit} aria-labelledby={`${id}-title`}>
    <h2 id={`${id}-title`} className={styles.plannerTitle}>Start your family plan</h2>
    <p>Choose one change and who will start. For a first phone, an adult always leads the walkthrough step.</p>
    <p><label htmlFor={`${id}-event`}>What is changing?</label><br />
      <select id={`${id}-event`} value={event} style={memberInput} disabled={!ready}
        aria-describedby={error ? `${id}-error` : undefined} onChange={(change) => setEvent(change.currentTarget.value)}>
        <option value="">Choose a situation</option>
        {Object.entries(EVENTS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </p>
    <p><label htmlFor={`${id}-starter`}>Who will start the first action you can assign?</label><br />
      <select id={`${id}-starter`} value={starter} style={memberInput} disabled={!ready}
        onChange={(change) => setStarter(change.currentTarget.value as Starter)}>
        {Object.entries(STARTERS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </p>
    <p><label htmlFor={`${id}-day`}>When will you look at it again? (optional)</label><br />
      <input id={`${id}-day`} type="date" value={day} style={memberInput} disabled={!ready}
        onChange={(change) => setDay(change.currentTarget.value)} />
    </p>
    {error && <p id={`${id}-error`} className={styles.recheck}>{error}</p>}
    <p><button type="submit" className="button button-primary" style={memberButton} disabled={!ready}>Make my plan</button></p>
  </form>;
}

function RecheckSession({ home, programme, ready, today, onGoal, onToggle }: {
  home: HouseholdHomeState;
  programme: ReturnType<typeof buildProgramme>;
  ready: boolean;
  today: string | null;
  onGoal: (goal: RecheckGoal) => void;
  onToggle: (id: ActionId) => void;
}) {
  const chosen = home.recheckGoals ?? [];
  const items = recheckSession(home, programme);
  return <section className={`card ${styles.session}`} aria-labelledby="family-recheck">
    <h2 id="family-recheck">Recheck session</h2>
    <p>Choose what to look at today. Each choice can suggest up to one action, including something outside your current plan.</p>
    <div role="group" aria-labelledby="family-recheck-goals" className={styles.goals}>
      <p id="family-recheck-goals"><strong>Look at</strong></p>
      {RECHECK_GOAL_IDS.map((goal) => <label key={goal}>
        <input type="checkbox" checked={chosen.includes(goal)} disabled={!ready} onChange={() => onGoal(goal)} />{" "}
        {RECHECK_GOALS[goal]}
      </label>)}
    </div>
    {chosen.length === 0 ? <p>Choose at least one thing to look at.</p>
      : items.length === 0 ? <p>Nothing in your plan needs a recheck for these choices.</p>
      : <ol>
        {items.map((item) => <li className="card" key={item.id}>
          <p><Link prefetch={false} href={item.href}>{item.title}</Link><br />{item.reason} {item.why}</p>
          <button type="button" className="button button-secondary" style={memberButton} disabled={!ready}
            onClick={() => onToggle(item.id)}>Mark complete<span className="sr-only"> · {item.title}</span></button>
        </li>)}
      </ol>}
    {chosen.length > 0 && today && <p data-kw-save>
      <a download={`recheck-session-${today}.txt`} data-kw-save
        onClick={(event) => void appSaveClick(event, `recheck-session-${today}.txt`, "text/plain")}
        href={`data:text/plain;charset=utf-8,${encodeURIComponent(recheckText(home, items, today))}`}>Download this session as a text file</a>
      <br />The file is made in this browser. Nothing is sent anywhere.
    </p>}
  </section>;
}
