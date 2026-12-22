"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  checkNames, circle2Copy, drillKinds, householdLabels, planActions,
  type CheckName, type Circle2Member, type Circle2State, type DrillKind, type PlanAction,
} from "../../lib/circle/phase2";

type Send = (request: { action: string; [key: string]: unknown }) => void;
type ViewProps = {
  state?: Circle2State; payer: boolean; joining: boolean; busy: boolean; notice: string; link: string; today: string; send: Send;
  /** The payer pressed "End Circle for everyone" and is being asked to confirm. askEnd sets or clears it. */
  confirmEnd: boolean; askEnd: (on: boolean) => void;
};
const primary = "button button-primary";
const secondary = "button button-secondary";
const box = { width: "auto" } as const;
const home = (n: number) => householdLabels[n - 1] ?? "";
const picked = <T extends string>(event: FormEvent<HTMLFormElement>, name: string) =>
  new FormData(event.currentTarget).getAll(name) as T[];

function Choices({ name, chosen }: { name: string; chosen: readonly PlanAction[] }) {
  return <>{Object.entries(planActions).map(([id, label]) => <p key={id}><label>
    <input type="checkbox" name={name} value={id} defaultChecked={chosen.includes(id as PlanAction)} style={box} /> {label}
  </label></p>)}</>;
}

function Listed({ title, items, empty }: { title: string; items: readonly string[]; empty: string }) {
  return <>
    <h2>{title}</h2>
    {items.length ? <ul>{items.map(item => <li key={item}>{item}</li>)}</ul> : <p>{empty}</p>}
  </>;
}

function PayerTools({ state, busy, link, today, send }: { state: Circle2Member } & Pick<ViewProps, "busy" | "link" | "today" | "send">) {
  const seats = state.seats ?? [];
  const usedHomes = new Set([1, ...seats.map(s => s.household)]);
  const full = seats.length + 1 >= 8;
  const drillForm = (target: { seat: string } | { self: true }, key: string) => <form key={key} onSubmit={event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    send({ action: "drill", ...target, kind: String(data.get("kind")) as DrillKind, due: String(data.get("due")) });
  }}>
    <label>Practice<select name="kind">{Object.entries(drillKinds).map(([id, label]) =>
      <option key={id} value={id}>{label}</option>)}</select></label>
    <label>Date<input type="date" name="due" min={today} required /></label>
    <p><button className={secondary} disabled={busy}>Schedule practice</button></p>
  </form>;
  return <section>
    <h2>Your Circle (payer)</h2>
    <form onSubmit={event => { event.preventDefault(); send({ action: "plan", shared: picked<PlanAction>(event, "shared") }); }}>
      <h3>Shared plan for everyone</h3>
      <Choices name="shared" chosen={state.shared} />
      <p><button className={secondary} disabled={busy}>Save shared plan</button></p>
    </form>
    <form onSubmit={event => { event.preventDefault(); send({ action: "tasks", self: true, tasks: picked<PlanAction>(event, "tasks") }); }}>
      <h3>Your own tasks</h3>
      <Choices name="tasks" chosen={state.tasks} />
      <p><button className={secondary} disabled={busy}>Save my tasks</button></p>
    </form>
    <h3>Your own practices</h3>
    {drillForm({ self: true }, "self")}
    <h3>Adults</h3>
    {!seats.length && <p>No one else has joined yet.</p>}
    {seats.map(seat => <div key={seat.seat} className="kw-glass kw-home-card">
      <p><strong>Adult {seat.seat}</strong> · {home(seat.household)} · {seat.state === "joined" ? "joined" : "link not used yet"}</p>
      {seat.state === "joined" && <>
        <form onSubmit={event => {
          event.preventDefault();
          send({ action: "tasks", seat: String(seat.seat), tasks: picked<PlanAction>(event, "tasks") });
        }}>
          <Choices name="tasks" chosen={seat.tasks} />
          <p><button className={secondary} disabled={busy}>Save tasks for Adult {seat.seat}</button></p>
        </form>
        {drillForm({ seat: String(seat.seat) }, "seat-" + seat.seat)}
        <p><button className={secondary} disabled={busy} onClick={() => send({ action: "remove", seat: String(seat.seat) })}>
          Remove Adult {seat.seat}</button></p>
      </>}
      {seat.state === "pending" && <p><button className={secondary} disabled={busy}
        onClick={() => send({ action: "cancel", seat: String(seat.seat) })}>Cancel link</button></p>}
      <p><button className={secondary} disabled={busy}
        onClick={() => send({ action: "reinvite", seat: String(seat.seat), consent: true })}>
        New link for this seat (lost phone or new login)</button></p>
    </div>)}
    {!!state.scheduled?.length && <>
      <h3>Scheduled practices</h3>
      <ul>{state.scheduled.map(d => <li key={d.id}>
        {d.due} · {d.seat === 1 ? "You" : "Adult " + d.seat} · {drillKinds[d.kind]}{" "}
        <button className={secondary} disabled={busy} onClick={() => send({ action: "undrill", id: d.id })}>Cancel</button>
      </li>)}</ul>
    </>}
    {full ? <p>The Circle is full: 8 adults.</p> : <form onSubmit={event => {
      event.preventDefault();
      send({ action: "invite", household: String(new FormData(event.currentTarget).get("household")), consent: true });
    }}>
      <h3>Invite another adult</h3>
      <p>They join with their own account. Up to 4 households.</p>
      <label>Household<select name="household">{householdLabels.map((label, i) =>
        <option key={label} value={String(i + 1)} disabled={!usedHomes.has(i + 1) && usedHomes.size >= 4}>{label}</option>)}</select></label>
      <label><input type="checkbox" required style={box} /> I’m an adult and agree to invite another adult.</label>
      <p><button className={primary} disabled={busy}>Create personal link</button></p>
    </form>}
    {link && <>
      <p>Send the link yourself to one adult you trust. The first adult to join uses it up. It expires in 24 hours.</p>
      <label>Personal link<input readOnly value={link} onFocus={e => e.target.select()} /></label>
    </>}
  </section>;
}

/** Everything on the page, from the state the database returned. No hooks, so it renders the same anywhere. */
export function Circle2View({ state, payer, joining, busy, notice, link, today, send, confirmEnd, askEnd }: ViewProps) {
  const member = state?.status === "member" ? state : undefined;
  const active = member?.phase === "active";
  return <main className="container narrow">
    <p className="eyebrow">Internal test · Circle</p>
    <h1 className="page-title">Family Circle</h1>
    <p>{circle2Copy.intro}</p>
    <p className="memo">{circle2Copy.noMonitoring} {circle2Copy.noChildData}</p>
    <p role="status">{notice || (busy ? "Updating…" : "")}</p>

    {state?.status === "none" && joining && <form onSubmit={event => { event.preventDefault(); send({ action: "accept", consent: true }); }}>
      <h2>Join by personal link</h2>
      <p>Confirm who shared this link with you first. Joining adds your own account to their Circle. {circle2Copy.leave}</p>
      <label><input type="checkbox" required style={box} /> I’m an adult and agree to join this Circle.</label>
      <p><button className={primary} disabled={busy}>Join Circle</button></p>
    </form>}
    {state?.status === "none" && !joining && payer && state.canStart && <form onSubmit={event => { event.preventDefault(); send({ action: "create", consent: true }); }}>
      <h2>Start a Circle</h2>
      <p>You can then invite other adults. {circle2Copy.grace}</p>
      <label><input type="checkbox" required style={box} /> I’m an adult and agree to start a Circle.</label>
      <p><button className={primary} disabled={busy}>Start Circle</button></p>
    </form>}
    {state?.status === "none" && !joining && !(payer && state.canStart) && <p>No Circle. Open a personal link to join.</p>}

    {member && <>
      {member.phase === "grace" && <p className="memo">The paid period has ended. This Circle closes on {member.closes}. {circle2Copy.grace}</p>}
      <p>{member.adults} {member.adults === 1 ? "adult" : "adults"} in {member.households} {member.households === 1 ? "household" : "households"}.
        You are Adult {member.seat}, {home(member.household)}. {circle2Copy.counts}</p>
      <Listed title="Shared plan" items={member.shared.map(k => planActions[k])} empty="The payer has not chosen shared actions yet." />
      <Listed title="My tasks" items={member.tasks.map(k => planActions[k])} empty="No tasks for you yet." />
      <Listed title="My practices" items={member.drills.map(d => `${d.due}: ${drillKinds[d.kind]}`)} empty="No practices scheduled." />
      <h2>I checked this</h2>
      <p>{circle2Copy.ownOnly}</p>
      {active && <ul>{Object.entries(checkNames).map(([id, label]) => <li key={id}>{label}{" "}
        <button className={secondary} disabled={busy} aria-label={`I checked this: ${label}`}
          onClick={() => send({ action: "checkin", name: id as CheckName })}>I checked this</button>
      </li>)}</ul>}
      {member.checkins.length ? <ul>{member.checkins.map(c => <li key={c.name + c.on}>{c.on}: {checkNames[c.name]}{" "}
        <button className={secondary} disabled={busy} aria-label={`Undo: ${checkNames[c.name]}, ${c.on}`}
          onClick={() => send({ action: "uncheck", name: c.name, on: c.on })}>Undo</button>
      </li>)}</ul> : <p>No check-ins yet.</p>}
      <h2>Email reminders</h2>
      <p>{circle2Copy.remindersOff}</p>
      <label><input type="checkbox" style={box} checked={member.reminders} disabled={busy}
        onChange={event => send({ action: "reminders", on: event.target.checked })} /> Email me the day before and on the day of my practices.</label>
      {member.role === "payer" && active && <PayerTools state={member} busy={busy} link={link} today={today} send={send} />}
      <h2>Leave</h2>
      <p>{member.role === "payer" ? "Ending the Circle deletes it for everyone. Every account stays." : circle2Copy.leave}</p>
      {member.role !== "payer"
        ? <p><button className={secondary} disabled={busy} onClick={() => send({ action: "leave" })}>Leave Circle</button></p>
        : confirmEnd
          // Two steps, as other destructive actions here ("Finish early", then "Yes, finish it now"). The server decides.
          ? <div role="group" aria-labelledby="circle-end-question">
            <p id="circle-end-question"><strong>End this Circle?</strong> It is deleted for everyone at once and can’t be undone.</p>
            <p><button type="button" className={primary} disabled={busy} onClick={() => send({ action: "leave" })}>Yes, end it</button>{" "}
              <button type="button" className={secondary} disabled={busy} autoFocus onClick={() => askEnd(false)}>Keep it</button></p>
          </div>
          : <p><button type="button" className={secondary} disabled={busy} onClick={() => askEnd(true)}>End Circle for everyone</button></p>}
    </>}
    <p><button className={secondary} disabled={busy} onClick={() => send({ action: "state" })}>Refresh</button></p>
  </main>;
}

type Props = { payer: boolean; callAction: (request: unknown) => Promise<Circle2State> };

/** The message for a refused or failed request. A refused start (server action or database) says why. */
export function refusalNotice(state: Circle2State) {
  return state.status === "denied" && state.reason === "not-eligible" ? circle2Copy.startRefused
    : "This request could not be completed. Check your login and link, then try again.";
}

/** Only a change the adult asked for disables the controls; a background "state" refresh never does. */
export const blocksControls = (action: string) => action !== "state";

export function Circle2({ payer, callAction }: Props) {
  const [state, setState] = useState<Circle2State>();
  const [notice, setNotice] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const token = useRef<string | null>(null);
  const sequence = useRef(0);
  const mutating = useRef(false);

  const send = useCallback(async (request: { action: string; [key: string]: unknown }) => {
    // A refresh must never supersede a change: an invitation's one-use token comes back only once.
    if (mutating.current) return;
    mutating.current = request.action !== "state";
    const current = ++sequence.current;
    // A background refresh (on load, window focus or the timer) must not disable the controls: the focus refresh
    // runs as the adult clicks back into the page, and a disabled button would swallow that click.
    if (blocksControls(request.action)) { setBusy(true); setNotice(""); }
    try {
      const full = request.action === "accept" && token.current ? { ...request, token: token.current } : request;
      const next = await callAction(full);
      if (current !== sequence.current) return;
      if (next.status === "denied" || next.status === "unavailable") {
        setNotice(refusalNotice(next));
        return;
      }
      if (request.action === "accept") token.current = null;
      if (next.status === "member" && next.token) setLink(window.location.origin + window.location.pathname + "#" + next.token);
      else if (request.action !== "state") setLink("");
      if (next.status === "none" && request.action === "leave") setNotice("You have left. Your account remains.");
      setState(next);
    } catch {
      if (current === sequence.current) setNotice("Unable to load the Circle. Try again.");
    } finally {
      if (current === sequence.current) {
        mutating.current = false;
        setBusy(false);
        if (request.action === "leave") setConfirmEnd(false);
      }
    }
  }, [callAction]);

  useEffect(() => {
    const parsed = /^#([A-Za-z0-9_-]{43})$/.exec(window.location.hash);
    if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname);
    if (parsed) token.current = parsed[1];
    void send({ action: "state" });
    const refresh = () => { if (!document.hidden) void send({ action: "state" }); };
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 60_000);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [send]);

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());
  return <Circle2View state={state} payer={payer} joining={!!token.current} busy={busy} notice={notice} link={link}
    today={today} send={request => { void send(request); }} confirmEnd={confirmEnd} askEnd={setConfirmEnd} />;
}
