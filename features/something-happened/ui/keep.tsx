"use client";

import React, { useEffect, useRef, useState } from "react";
import { isStoreApp } from "../../../lib/store-app";
import { printPage } from "../../../lib/files/output";
import { deleteRecords, exclusive, keepRecord, openRecord, SWEPT, type Slot } from "../browser";
import { incidentKey, type Problem } from "../key";
import { longDay } from "../logic/days";
import { KEEP_NOTES, NEW } from "../words";
import styles from "./path.module.css";

export type KeepState = "unavailable" | "off" | "on" | "elsewhere" | "unreadable";
type Note = keyof typeof KEEP_NOTES | null;

/** Printing doesn't work inside the phone apps yet, so it is only offered in a browser. */
export function useCanPrint(): boolean {
  const [prints, setPrints] = useState(false);
  useEffect(() => setPrints(!isStoreApp(navigator.userAgent)), []);
  return prints;
}

/** Joins the open page to the one kept record for its problem. `adopt` replaces what the page shows, or clears it when given null. `fresh` also blanks what is half-typed. */
export function useKept<R>(slot: Slot<R>, record: R, finished: boolean | null, today: string, adopt: (record: R | null, fresh?: boolean) => void) {
  const [state, setState] = useState<KeepState>("unavailable");
  const [endsOn, setEndsOn] = useState("");
  const [note, setNote] = useState<Note>(null);
  /** A record is kept, but it is missing the latest changes. */
  const [behind, setBehind] = useState(false);
  const seen = useRef<string | null>(null);
  const opened = useRef(false);
  /** What the page shows by the time a write gets its turn. */
  const latest = useRef({ record, finished });
  useEffect(() => { latest.current = { record, finished }; });

  // Everything that reads and then writes or deletes runs inside `exclusive`.
  function open(fresh = false, found = openRecord(slot, today)): KeepState {
    seen.current = found.state === "kept" ? found.raw : null;
    if (found.state === "kept") { adopt(found.record, fresh); setEndsOn(found.endsOn); }
    const next = found.state === "kept" ? "on" : found.state === "none" ? "off" : found.state;
    setState(next);
    setBehind(false);
    return next;
  }

  /** Another tab changed or deleted the record. Its copy wins, so a deleted record is never written back. */
  function follow() {
    const found = openRecord(slot, today);
    // This page holds changes that couldn't be kept, so the adult chooses before they are replaced.
    if (behind && found.state === "kept") { seen.current = null; setState("elsewhere"); setNote(null); setBehind(false); return; }
    const next = open(false, found);
    if (next === "off") adopt(null);
    setNote(next === "on" ? "changed" : next === "off" ? "deletedElsewhere" : null);
  }

  /** Looks again after time has passed here, or after this page deleted what had run out. */
  function recheck() {
    const found = openRecord(slot, today);
    if (seen.current !== null && (found.state === "kept" ? found.raw : null) !== seen.current) follow();
  }

  function write(from: string | null): boolean {
    const written = keepRecord(slot, latest.current.record, from, latest.current.finished, today);
    if (written.state === "kept") { seen.current = written.raw; setEndsOn(written.endsOn); setBehind(false); }
    else if (written.state === "conflict" && from !== null) follow();
    else if (written.state === "conflict") setState("elsewhere");
    else { setNote("failed"); setBehind(state === "on"); }
    return written.state === "kept";
  }

  useEffect(() => {
    if (!today) return;
    if (opened.current) { exclusive(recheck); return; }
    opened.current = true;
    exclusive(() => { open(); });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as soon as the adult's own date is known, and when it changes
  }, [today]);

  useEffect(() => {
    // By its turn the record may have been deleted here. Then there is nothing to add to.
    if (state === "on") exclusive(() => {
      if (seen.current !== null && write(seen.current)) setNote((last) => last === "failed" ? "kept" : last);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a change to the record is the only thing to write
  }, [record]);

  useEffect(() => {
    const listen = (event: StorageEvent) => {
      if (!today || (event.key !== incidentKey(slot.problem) && event.key !== null)) return;
      if (state === "on") exclusive(recheck);
      else if (state === "off" && event.newValue !== null) setState("elsewhere");
      else if (state === "elsewhere" || state === "unreadable") { if (event.newValue === null) setState("off"); }
    };
    const swept = () => { if (today && state === "on") exclusive(recheck); };
    window.addEventListener("storage", listen);
    window.addEventListener(SWEPT, swept);
    return () => { window.removeEventListener("storage", listen); window.removeEventListener(SWEPT, swept); };
  });

  return {
    state, endsOn, note, behind,
    retry() { exclusive(() => { if (seen.current !== null && write(seen.current)) setNote("kept"); }); },
    keep() { setNote(null); exclusive(() => { if (write(null)) { setState("on"); setNote("kept"); } }); },
    openOther() { setNote(null); exclusive(() => { if (open(true) === "off") setNote("gone"); }); },
    remove() { exclusive(() => {
      if (!deleteRecords([slot.problem])) { setNote("notDeleted"); return; }
      seen.current = null;
      setState("off");
      setBehind(false);
      setNote("deleted");
      adopt(null);
    }); },
  };
}

export function KeepPanel<Step extends string>({ problem, keepNote, kept, started, finished, prints, title, waiting, onOpen, onClear }: {
  problem: Problem; keepNote?: string; kept: ReturnType<typeof useKept>; started: boolean; finished: boolean; prints: boolean; title: string;
  /** Steps with something typed that hasn’t been added yet, with their numbers. */
  waiting: readonly { step: Step; number: number }[]; onOpen: (step: Step) => void; onClear: () => void;
}) {
  const { state, note, behind } = kept;
  const [asking, setAsking] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const askButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (asking) cancelButton.current?.focus(); }, [asking]);
  const stored = state === "on" || state === "unreadable";
  useEffect(() => { if (!stored) setAsking(false); }, [stored]);

  return <section id={`keep-${problem}`} className={`card ${styles.keep}`} aria-labelledby={`keep-heading-${problem}`}>
    <h2 id={`keep-heading-${problem}`} ref={heading} tabIndex={-1}>{behind ? "Your latest changes aren’t kept" : state === "on" ? "Kept on this device" : title}</h2>
    <p role="status" className={styles.note} data-problem={note === "failed" || note === "notDeleted" || undefined}>{note && KEEP_NOTES[note]}</p>
    {waiting.length > 0 && <div className={`${styles.warning} ${styles.ask}`} role="status">
      <p>{NEW.unsaved}</p>
      {waiting.map(({ step, number }) => <button key={step} type="button" className="button button-secondary" onClick={() => onOpen(step)}>
        Go to step {number}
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
      <p>{NEW.keepShort}</p>
      <p className={styles.warning}>{NEW.keepWho}{keepNote && ` ${keepNote}`}</p>
      <button type="button" className="button button-primary" onClick={() => { kept.keep(); heading.current?.focus(); }}>Keep this on this device</button>
    </>}
    {state === "on" && <>
      {behind ? <button type="button" className="button button-primary" onClick={kept.retry}>Try again</button> : <p>{NEW.keptNow}</p>}
      <p>{finished ? "We’ll try to delete this record" : "If you don’t change anything, we’ll try to delete this record"} on or after <strong><time dateTime={kept.endsOn}>{longDay(kept.endsOn)}</time></strong>, when you next open your library or account in this browser.</p>
    </>}
    {((state === "off" && started) || state === "on") && <details className={styles.more}>
      <summary>How it’s kept, and when it’s deleted</summary>
      <p>{NEW.keepWhat}</p>
      <p>{NEW.keepLose}</p>
      <p>{NEW.keepEnds}</p>
    </details>}

    {started && prints && <>
      <p>{NEW.printed}</p>
      <button type="button" className="button button-secondary" data-kw-print onClick={() => void printPage()}>Print a copy</button>
    </>}
    {stored && !asking && <button ref={askButton} type="button" className="button button-secondary" onClick={() => setAsking(true)}>Delete this record</button>}
    {stored && asking && <div className={styles.ask} role="group" aria-label="Delete this record">
      <p><strong>{NEW.askDelete}</strong></p>
      <p>{NEW.copiesStay}</p>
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
