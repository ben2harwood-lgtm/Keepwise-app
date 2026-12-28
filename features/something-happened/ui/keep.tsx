"use client";

import React, { useEffect, useRef, useState } from "react";
import { isStoreApp } from "../../../lib/store-app";
import { printPage } from "../../../lib/files/output";
import { deleteSeen, exclusive, keepRecord, openRecord, readRaw, SWEPT, type Opened, type Slot } from "../browser";
import { incidentKey, type Problem } from "../key";
import { longDay } from "../logic/days";
import { SWITCHES } from "../switches";
import { KEEP_NOTES, NEW } from "../words";
import { OPENING } from "../words-opening";
import styles from "./path.module.css";

export type KeepState = "unavailable" | "off" | "on" | "elsewhere" | "unreadable";
/** How often, and how many times, to look again for a record that can’t be read while a sign-in is renewed. */
const LOOK_MS = 2_000;
const LOOK_TIMES = 30;
type Note = keyof typeof KEEP_NOTES | null;

/** Printing doesn't work inside the phone apps yet, so it is only offered in a browser. */
export function useCanPrint(): boolean {
  const [prints, setPrints] = useState(false);
  useEffect(() => setPrints(!isStoreApp(navigator.userAgent)), []);
  return prints;
}

/**
 * Joins the open page to the one kept record for its problem. `adopt` replaces what the page shows, or clears it when given
 * null, and always blanks what is half-typed. `dirty` is true while something is typed that hasn't been added yet.
 * `resume` counts the times the adult has asked for the saved record: nothing kept is shown until they do.
 */
export function useKept<R>(slot: Slot<R>, { record, finished, dirty, started, today, resume, adopt }: {
  record: R; finished: boolean | null; dirty: boolean; started: boolean; today: string; resume: number; adopt: (record: R | null) => void;
}) {
  const [state, setState] = useState<KeepState>("unavailable");
  const [endsOn, setEndsOn] = useState("");
  const [note, setNote] = useState<Note>(null);
  /** A record is kept, but it is missing the latest changes. */
  const [behind, setBehind] = useState(false);
  /** What the page shows came from a kept record that has since changed, so it can't be kept or printed as if it were current. */
  const [stale, setStale] = useState(false);
  /** What is stored, as this page last saw it. Null once the page is no longer joined to it. */
  const seen = useRef<string | null>(null);
  /** The record as last kept or opened. Anything else on the page is a change that isn't kept yet. */
  const saved = useRef<R | null>(null);
  const looked = useRef(false);
  const [outOfReach, setOutOfReach] = useState(false);
  /** What the page shows by the time a write gets its turn. */
  const latest = useRef({ record, finished, dirty, started, state, behind, stale });
  useEffect(() => { latest.current = { record, finished, dirty, started, state, behind, stale }; });
  const pending = () => latest.current.behind || latest.current.dirty || latest.current.record !== saved.current;

  // Everything that reads and then writes or deletes runs inside `exclusive`.
  function become(next: KeepState, old = false) {
    // Read again before the next render, when two turns follow each other at once.
    Object.assign(latest.current, { state: next, behind: false, stale: old });
    setState(next);
    setBehind(false);
    setStale(old);
  }
  function show(found: Extract<Opened<R>, { state: "kept" }>) {
    seen.current = found.raw;
    saved.current = found.record;
    latest.current.record = found.record;
    adopt(found.record);
    setEndsOn(found.endsOn);
    become("on");
  }
  /** The record this page was showing has gone, or can't be read. The page goes with it, whatever state it was in. */
  function clear(next: KeepState, why: Note) {
    seen.current = null;
    saved.current = null;
    adopt(null);
    become(next);
    setNote(why);
  }

  /** Looks at what is kept now. Runs on opening, on every return to the page, and whenever a record changes. */
  function look() {
    const found = openRecord(slot, today);
    const { state: was, stale: old } = latest.current;
    // Not deleted, only out of reach: the sign-in is being renewed, or can't be checked. What is typed here stays, nothing
    // can be written until it can be read again, and the page looks again shortly.
    setOutOfReach(found.state === "unavailable");
    if (found.state === "unavailable") return;
    if (!looked.current) {
      looked.current = true;
      if (found.state === "kept" && resume > 0 && !latest.current.started && !latest.current.dirty) show(found);
      else become(found.state === "kept" ? "elsewhere" : found.state === "none" ? "off" : found.state);
      return;
    }
    if (was === "on" || old) {
      if (found.state === "kept") {
        if (found.raw === seen.current || old) {
          // A change that couldn't be written while this was out of reach gets another try.
          if (!old && latest.current.behind && write(seen.current)) setNote("kept");
          return;
        }
        // Something here isn't in that copy, so the adult chooses before it is replaced.
        if (pending()) { seen.current = null; become("elsewhere", true); setNote(null); }
        else { show(found); setNote("changed"); }
      } else clear(found.state === "none" ? "off" : found.state, found.state === "none" ? "deletedElsewhere" : null);
      return;
    }
    become(found.state === "kept" ? "elsewhere" : found.state === "none" ? "off" : found.state);
  }

  function write(from: string | null): boolean {
    const { record: now, finished: done } = latest.current;
    const written = keepRecord(slot, now, from, done, today);
    if (written.state === "kept") {
      seen.current = written.raw;
      saved.current = now;
      setEndsOn(written.endsOn);
      become("on");
    } else if (written.state === "conflict") look();
    else failed("failed");
    return written.state === "kept";
  }
  function failed(why: "failed" | "busy") {
    setNote(why);
    if (latest.current.state !== "on") return;
    latest.current.behind = true;
    setBehind(true);
  }
  const ignore = () => undefined;

  useEffect(() => {
    if (today) exclusive(look, ignore);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as soon as the adult's own date is known, and when it changes
  }, [today]);

  useEffect(() => {
    // Asked for from the list. A page with something on it already is never replaced without asking.
    if (resume > 0 && today && looked.current && latest.current.state === "elsewhere" && !latest.current.started && !latest.current.dirty) openOther();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new request opens it
  }, [resume]);

  useEffect(() => {
    // By its turn the record may have been deleted here. Then there is nothing to add to.
    if (state === "on" && record !== saved.current) exclusive(() => {
      if (seen.current !== null && write(seen.current)) setNote((last) => last === "failed" || last === "busy" ? "kept" : last);
    }, () => failed("busy"));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a change to the record, or to whether it's finished, is the only thing to write
  }, [record, finished]);

  useEffect(() => {
    const again = () => { if (today && document.visibilityState !== "hidden") exclusive(look, ignore); };
    const listen = (event: StorageEvent) => { if (event.key === incidentKey(slot.problem) || event.key === null) again(); };
    window.addEventListener("storage", listen);
    window.addEventListener(SWEPT, again);
    window.addEventListener("focus", again);
    window.addEventListener("pageshow", again);
    document.addEventListener("visibilitychange", again);
    return () => {
      window.removeEventListener("storage", listen);
      window.removeEventListener(SWEPT, again);
      window.removeEventListener("focus", again);
      window.removeEventListener("pageshow", again);
      document.removeEventListener("visibilitychange", again);
    };
  });

  useEffect(() => {
    if (!outOfReach || !today) return;
    let left = LOOK_TIMES;
    const timer = setInterval(() => { if (--left < 0) clearInterval(timer); else exclusive(look, ignore); }, LOOK_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only while it can't be read
  }, [outOfReach, today]);

  function openOther() {
    setNote(null);
    exclusive(() => {
      const found = openRecord(slot, today);
      if (found.state === "kept") show(found);
      else if (latest.current.stale) look();
      else { become(found.state === "none" ? "off" : found.state); if (found.state === "none") setNote("gone"); }
    }, () => setNote("busy"));
  }

  return {
    state, endsOn, note, behind, stale,
    /** Everything on the page is kept, so it can be put away. */
    settled: () => latest.current.state === "on" && !pending(),
    retry() { exclusive(() => { if (seen.current !== null && write(seen.current)) setNote("kept"); }, () => failed("busy")); },
    keep() { setNote(null); exclusive(() => { if (latest.current.state === "off" && write(null)) setNote("kept"); }, () => setNote("busy")); },
    openOther,
    /** The adult cleared the page, so nothing on it came from an older copy any more. */
    forget() { if (latest.current.stale) become("elsewhere"); },
    /** What the adult is about to delete, so a newer copy is never deleted in its place. */
    version: () => seen.current ?? readRaw(slot.problem),
    remove(version: string | null) { exclusive(() => {
      const done = deleteSeen(slot.problem, version);
      if (done === "deleted") clear("off", "deleted");
      else { look(); setNote(done === "changed" ? "changedFirst" : "notDeleted"); }
    }, () => setNote("busy")); },
  };
}

export function KeepPanel<Step extends string>({ problem, keepNote, kept, started, touched, finished, prints, title, waiting, onOpen, onClear }: {
  problem: Problem; keepNote?: string; kept: ReturnType<typeof useKept>; started: boolean; touched: boolean; finished: boolean; prints: boolean; title: string;
  /** Steps with something typed that hasn’t been added yet, with their numbers. */
  waiting: readonly { step: Step; number: number }[]; onOpen: (step: Step) => void; onClear: () => void;
}) {
  const { state, note, behind } = kept;
  /** The version the adult was asked about, while they decide whether to delete it. */
  const [asking, setAsking] = useState<{ version: string | null } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const askButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (asking) cancelButton.current?.focus(); }, [asking]);
  const stored = state === "on" || state === "unreadable";
  useEffect(() => { if (!stored) setAsking(null); }, [stored]);

  return <section id={`keep-${problem}`} className={`card ${styles.keep}`} aria-labelledby={`keep-heading-${problem}`}>
    <h2 id={`keep-heading-${problem}`} ref={heading} tabIndex={-1}>{behind ? "Your latest changes aren’t kept" : state === "on" ? "Kept on this device" : title}</h2>
    <p role="status" className={styles.note} data-problem={note === "failed" || note === "notDeleted" || note === "busy" || note === "changedFirst" || undefined}>{note && KEEP_NOTES[note]}</p>
    {waiting.length > 0 && <div className={`${styles.warning} ${styles.ask}`} role="status">
      <p>{NEW.unsaved}</p>
      {waiting.map(({ step, number }) => <button key={step} type="button" className="button button-secondary" onClick={() => onOpen(step)}>
        Go to step {number}
      </button>)}
    </div>}

    {state === "unavailable" && <p>{NEW.notSaved}</p>}
    {state === "unreadable" && <p>{NEW.unreadable}</p>}
    {state === "elsewhere" && <>
      <p>{kept.stale ? NEW.oldCopy : NEW.elsewhere}</p>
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
      <p>{finished ? NEW.keepUntilDone : NEW.keepUntil} on or after <strong><time dateTime={kept.endsOn}>{longDay(kept.endsOn)}</time></strong>, {NEW.keepNext}</p>
    </>}
    {((state === "off" && started) || state === "on") && <details className={styles.more}>
      <summary>How it’s kept, and when it’s deleted</summary>
      <p>{NEW.keepWhat}</p>
      <p>{NEW.keepLose}</p>
      <p>{NEW.keepEnds}</p>
      <p>{NEW.keepClock}</p>
    </details>}

    {started && prints && !kept.stale && <>
      <p>{NEW.printed}</p>
      <button type="button" className="button button-secondary" data-kw-print onClick={() => void printPage()}>Print a copy</button>
    </>}
    {stored && !asking && <button ref={askButton} type="button" className="button button-secondary" onClick={() => setAsking({ version: kept.version() })}>Delete this record</button>}
    {stored && asking && <div className={styles.ask} role="group" aria-label="Delete this record">
      <p><strong>{NEW.askDelete}</strong></p>
      <p>{NEW.copiesStay}</p>
      <button type="button" className="button button-primary" onClick={() => {
        setAsking(null);
        kept.remove(asking.version);
        heading.current?.focus();
      }}>Delete it now</button>
      <button ref={cancelButton} type="button" className="button button-secondary" onClick={() => {
        setAsking(null);
        requestAnimationFrame(() => askButton.current?.focus());
      }}>Don’t delete it</button>
    </div>}
    {!SWITCHES.keep && touched && <p>{OPENING.onePlan}</p>}
    {(SWITCHES.keep ? started : touched) && !stored && <button type="button" className="button button-secondary" onClick={onClear}>Clear everything on this page</button>}
  </section>;
}
