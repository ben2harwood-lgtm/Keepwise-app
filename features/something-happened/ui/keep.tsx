"use client";

import React, { useEffect, useRef, useState } from "react";
import { isStoreApp } from "../../../lib/store-app";
import { deleteRecord, keepRecord, openRecord } from "../browser";
import { INCIDENT_KEY } from "../key";
import { longDay } from "../logic/days";
import {
  bankDate, checkInDate, complaintDate, lastBankDate, nextAction, ombudsmanDate, stepDone, STEPS, type StepId,
} from "../logic/path";
import { CHECK_INS, CONTACTS, type ContactId, type PathRecord } from "../logic/record";
import { CONTACT_WORDS, KEEP_NOTES, NEW, NEXT_WORDS, OUTCOME_WORDS, PAYMENT_WORDS, PEOPLE_WORDS, STEP_WORDS } from "../words";
import styles from "./path.module.css";

export type KeepState = "unavailable" | "off" | "on" | "elsewhere" | "unreadable";
type Note = keyof typeof KEEP_NOTES | null;
const CONTACT_STEP: Record<ContactId, StepId> = { bank: "bank", report: "report", complaint: "chase", ombudsman: "chase" };

/** Printing doesn't work inside the phone apps yet, so it is only offered in a browser. */
export function useCanPrint(): boolean {
  const [prints, setPrints] = useState(false);
  useEffect(() => setPrints(!isStoreApp(navigator.userAgent)), []);
  return prints;
}

/** Joins the open page to the one kept record. `adopt` replaces what the page shows, or clears it when given null. */
export function useKept(record: PathRecord, today: string, adopt: (record: PathRecord | null) => void) {
  const [state, setState] = useState<KeepState>("unavailable");
  const [endsOn, setEndsOn] = useState("");
  const [note, setNote] = useState<Note>(null);
  /** A record is kept, but it is missing the latest changes. */
  const [behind, setBehind] = useState(false);
  const seen = useRef<string | null>(null);
  const opened = useRef(false);

  function open(): KeepState {
    const found = openRecord(today);
    seen.current = found.state === "kept" ? found.raw : null;
    if (found.state === "kept") { adopt(found.record); setEndsOn(found.endsOn); }
    const next = found.state === "kept" ? "on" : found.state === "none" ? "off" : found.state;
    setState(next);
    setBehind(false);
    return next;
  }

  /** Another tab changed or deleted the record. Its copy wins, so a deleted record is never written back. */
  function follow() {
    const next = open();
    if (next === "off") adopt(null);
    setNote(next === "on" ? "changed" : next === "off" ? "deletedElsewhere" : null);
  }

  function write(from: string | null): boolean {
    const written = keepRecord(record, from, nextAction(record, today).id === "finished", today);
    if (written.state === "kept") { seen.current = written.raw; setEndsOn(written.endsOn); setBehind(false); }
    else if (written.state === "conflict" && from !== null) follow();
    else if (written.state === "conflict") setState("elsewhere");
    else { setNote("failed"); setBehind(state === "on"); }
    return written.state === "kept";
  }

  useEffect(() => {
    if (!today || opened.current) return;
    opened.current = true;
    open();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as soon as the adult's own date is known
  }, [today]);

  useEffect(() => {
    if (state === "on" && write(seen.current)) setNote((last) => last === "failed" ? "kept" : last);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a change to the record is the only thing to write
  }, [record]);

  useEffect(() => {
    const listen = (event: StorageEvent) => {
      if (!today || (event.key !== INCIDENT_KEY && event.key !== null)) return;
      if (state === "on") follow();
      else if (state === "off" && event.newValue !== null) setState("elsewhere");
      else if (state === "elsewhere" || state === "unreadable") { if (event.newValue === null) setState("off"); }
    };
    window.addEventListener("storage", listen);
    return () => window.removeEventListener("storage", listen);
  });

  return {
    state, endsOn, note, behind,
    retry() { if (write(seen.current)) setNote("kept"); },
    keep() { setNote(null); if (write(null)) { setState("on"); setNote("kept"); } },
    openOther() { setNote(null); if (open() === "off") setNote("gone"); },
    remove() {
      if (!deleteRecord()) { setNote("notDeleted"); return false; }
      seen.current = null;
      setState("off");
      setBehind(false);
      setNote("deleted");
      adopt(null);
      return true;
    },
  };
}

export function KeepPanel({ kept, started, finished, prints, title, unsaved, onOpen, onClear }: {
  kept: ReturnType<typeof useKept>; started: boolean; finished: boolean; prints: boolean; title: string;
  unsaved: readonly ContactId[]; onOpen: (step: StepId) => void; onClear: () => void;
}) {
  const { state, note, behind } = kept;
  const [asking, setAsking] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const askButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (asking) cancelButton.current?.focus(); }, [asking]);
  const stored = state === "on" || state === "unreadable";
  useEffect(() => { if (!stored) setAsking(false); }, [stored]);
  const waiting = STEPS.filter((step) => unsaved.some((id) => CONTACT_STEP[id] === step));

  return <section id="keep-this" className={`card ${styles.keep}`} aria-labelledby="keep-heading">
    <h2 id="keep-heading" ref={heading} tabIndex={-1}>{behind ? "Your latest changes aren’t kept" : state === "on" ? "Kept on this device" : title}</h2>
    <p role="status" className={styles.note} data-problem={note === "failed" || note === "notDeleted" || undefined}>{note && KEEP_NOTES[note]}</p>
    {waiting.length > 0 && <div className={`${styles.warning} ${styles.ask}`} role="status">
      <p>{NEW.unsaved}</p>
      {waiting.map((step) => <button key={step} type="button" className="button button-secondary" onClick={() => onOpen(step)}>
        Go to step {STEPS.indexOf(step) + 1}
      </button>)}
    </div>}

    {state === "unavailable" && <p>{NEW.notSaved}</p>}
    {state === "unreadable" && <p>{NEW.unreadable}</p>}
    {state === "elsewhere" && <>
      <p>{NEW.elsewhere}</p>
      <button type="button" className="button button-primary" onClick={() => { kept.openOther(); heading.current?.focus(); }}>Open the kept record</button>
    </>}
    {state === "off" && !started && <p>{NEW.keepLater}</p>}
    {state === "off" && started && <>
      <p>{NEW.keepWhat}</p>
      <p className={styles.warning}>{NEW.keepWho}</p>
      <p>{NEW.keepLose}</p>
      <p>{NEW.keepEnds}</p>
      <button type="button" className="button button-primary" onClick={() => { kept.keep(); heading.current?.focus(); }}>Keep this on this device</button>
    </>}
    {state === "on" && <>
      {behind ? <button type="button" className="button button-primary" onClick={kept.retry}>Try again</button> : <p>{NEW.keptNow}</p>}
      <p>{finished ? "We’ll delete it" : "If you don’t change anything, we’ll delete it"} on or after <strong><time dateTime={kept.endsOn}>{longDay(kept.endsOn)}</time></strong>, the next time you open your library or account on this device.</p>
      <p>{NEW.keepLose}</p>
    </>}

    {started && prints && <>
      <button type="button" className="button button-secondary" onClick={() => window.print()}>Print a copy</button>
      <p>{NEW.printed}</p>
    </>}
    {stored && !asking && <button ref={askButton} type="button" className="button button-secondary" onClick={() => setAsking(true)}>Delete this record</button>}
    {stored && asking && <div className={styles.ask} role="group" aria-label="Delete this record">
      <p><strong>{NEW.askDelete}</strong></p>
      <button type="button" className="button button-primary" onClick={() => {
        setAsking(false);
        kept.remove();
        heading.current?.focus();
      }}>Delete it now</button>
      <button ref={cancelButton} type="button" className="button button-secondary" onClick={() => {
        setAsking(false);
        requestAnimationFrame(() => askButton.current?.focus());
      }}>Don’t delete it</button>
    </div>}
    {started && !stored && <button type="button" className="button button-secondary" onClick={onClear}>Clear everything on this page</button>}
  </section>;
}

/** Only on paper: the facts to have ready when ringing the bank. The steps themselves stay on the screen. */
export function PrintedCopy({ record, today }: { record: PathRecord; today: string }) {
  const { contacts, payment, outcome, who } = record;
  const next = nextAction(record, today);
  const bank = bankDate(record);
  const challenging = (outcome === "part" || outcome === "refused") && !record.settled;
  const rows: [string, string | null | undefined][] = [
    ["Do this next", NEXT_WORDS[next.id].title + (next.on ? `, ${longDay(next.on)}${next.on < today ? " (this date has passed)" : ""}` : "")],
    ["Who it happened to", who && PEOPLE_WORDS[who]],
    ["How the money was paid", payment && PAYMENT_WORDS[payment]],
    ...CONTACTS.map((id): [string, string | undefined] => {
      const contact = contacts[id];
      return [CONTACT_WORDS[id].saved, contact && `${longDay(contact.on)}. ${contact.ref ? `Reference: ${contact.ref}` : "No reference yet"}`];
    }),
    [bank?.from === "bank" ? "The bank said you’d hear by" : "You should hear by", bank && !outcome && !record.settled ? longDay(bank.on) : null],
    ["A decision is due no later than", payment === "transfer" && !outcome ? dated(lastBankDate(record)) : null],
    ["What the bank said", outcome && OUTCOME_WORDS[outcome]],
    ["The bank should reply to your complaint by", challenging && !record.finalOn ? dated(complaintDate(record)) : null],
    ["Date on the bank’s final answer", dated(record.finalOn)],
    ["Ask the ombudsman before", challenging && !contacts.ombudsman ? dated(ombudsmanDate(record)) : null],
    ["Steps done", STEPS.filter((id) => stepDone(record, id)).map((id) => STEP_WORDS[id].title).join("; ")],
    ["Check in on", CHECK_INS.filter((id) => !record.checkIns.includes(id)).map((id) => {
      const on = checkInDate(record, id);
      return on && (on <= today ? "Now" : longDay(on));
    }).filter((day, index, days) => day && days.indexOf(day) === index).join("; ")],
  ];
  return <section className={styles.copy}>
    <h2>Dates and references</h2>
    <p>Printed {today && longDay(today)}. {NEW.printKeep}</p>
    <dl>{rows.map(([label, value]) => value ? <div key={label}><dt>{label}</dt><dd>{value}</dd></div> : null)}</dl>
  </section>;
}

function dated(day: string | null): string | null {
  return day && longDay(day);
}
