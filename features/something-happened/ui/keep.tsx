"use client";

import React, { useEffect, useRef, useState } from "react";
import { isStoreApp } from "../../../lib/store-app";
import { printPage } from "../../../lib/files/output";
import { deleteSeen, exclusive, keepRecord, openRecord, storedVersion, SWEPT, type Found, type Mark, type Slot } from "../browser";
import { incidentKey, type Problem } from "../key";
import { MAX_PLANS, type Entry } from "../logic/book";
import { longDay } from "../logic/days";
import { KEEP_NOTES, NEW } from "../words";
import styles from "./path.module.css";

export type KeepState = "unavailable" | "off" | "on" | "elsewhere" | "unreadable";
/** How often, and how many times, to look again for a record that can’t be read while a sign-in is renewed. */
const LOOK_MS = 500;
const LOOK_TIMES = 120;
type Note = keyof typeof KEEP_NOTES | null;

/** Printing doesn't work inside the phone apps yet, so it is only offered in a browser. */
export function useCanPrint(): boolean {
  const [prints, setPrints] = useState(false);
  useEffect(() => setPrints(!isStoreApp(navigator.userAgent)), []);
  return prints;
}

/**
 * Joins the open page to the one kept record for its problem. `adopt` replaces what the page shows, or clears it when given
 * null. `dirty` is true while something is typed that hasn't been added yet. `resume` is true once, when the adult asks for
 * the saved record: nothing kept is shown until they do, and `took` says it has been dealt with.
 */
export function useKept<R>(slot: Slot<R>, { plans, blank, dirty, halfTyped, shown, started, ready, resume, took, adopt }: {
  plans: readonly Entry<R>[];
  /** A plan nobody has put anything in. It is never kept. */
  blank: (record: R) => boolean; dirty: boolean;
  /** Everything half-typed just now, to tell whether any of it changes while a request waits. */
  halfTyped: () => string;
  /** False while the adult is looking at something else. */
  shown: boolean; started: boolean; ready: boolean; resume: boolean; took: () => void;
  /** `joined` when what is on the page is in the copy too, so nothing half-typed goes. */
  adopt: (plans: readonly Entry<R>[] | null, joined?: boolean) => void;
}) {
  const [state, setState] = useState<KeepState>("unavailable");
  const [endsOn, setEndsOn] = useState<string | null>(null);
  const [note, setNote] = useState<Note>(null);
  /** A record is kept, but it is missing the latest changes. */
  const [behind, setBehind] = useState(false);
  /** What the page shows came from a kept record that has since changed, so it can't be kept or printed as if it were current. */
  const [stale, setStale] = useState(false);
  /** What is stored, as this page last saw it. Null once the page is no longer joined to it. */
  const seen = useRef<Mark | null>(null);
  /** The plans as last kept or opened. Anything else on the page is a change that isn't kept yet. */
  const saved = useRef<readonly Entry<R>[] | null>(null);
  const looked = useRef(false);
  /** What is stored can't be read just now, so nothing says whether this page still matches it. */
  const [outOfReach, setOutOfReach] = useState(false);
  /** What the page shows by the time a write gets its turn. */
  const latest = useRef({ plans, dirty, started, state, behind, stale });
  useEffect(() => { latest.current = { plans, dirty, started, state, behind, stale }; });
  const pending = () => latest.current.behind || latest.current.dirty || latest.current.plans !== saved.current;

  // Everything that reads and then writes or deletes runs inside `exclusive`.
  function become(next: KeepState, old = false) {
    // Read again before the next render, when two turns follow each other at once.
    Object.assign(latest.current, { state: next, behind: false, stale: old });
    setState(next);
    setBehind(false);
    setStale(old);
  }
  function show(found: Found<R>, joined = false) {
    seen.current = found.mark;
    saved.current = found.plans;
    latest.current.plans = found.plans;
    adopt(found.plans, joined);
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
    const found = openRecord(slot);
    const { state: was, stale: old } = latest.current;
    // Not deleted, only out of reach: the sign-in is being renewed, or can't be checked. What is typed here stays, nothing
    // can be written until it can be read again, and the page looks again shortly.
    setOutOfReach(found.state === "unavailable");
    if (found.state === "unavailable") return;
    looked.current = true;
    if (was === "on" || old) {
      // Deleted and kept again by another page counts as gone: this page's copy belongs to the one that was deleted.
      if (found.state === "kept" && (old || found.mark.made === seen.current?.made)) {
        if (old || found.mark.version === seen.current?.version) {
          if (old) return;
          setEndsOn(found.endsOn);
          // A change that couldn't be written while this was out of reach gets another try.
          if (latest.current.behind && write(seen.current!.version)) setNote("kept");
          return;
        }
        // Something here isn't in that copy, so the adult chooses before it is replaced.
        if (pending()) { seen.current = null; become("elsewhere", true); setNote(null); }
        else { show(found); setNote("changed"); }
      } else clear(found.state === "none" ? "off" : found.state === "kept" ? "elsewhere" : found.state, found.state === "unreadable" ? null : "deletedElsewhere");
      return;
    }
    become(found.state === "kept" ? "elsewhere" : found.state === "none" ? "off" : found.state);
  }
  /** Another tab has had its turn for too long. What is stored may be changing, so this page can't vouch for its copy. */
  const lookNow = () => exclusive(look, () => setOutOfReach(true));

  function write(from: string | null): boolean {
    const { plans: now } = latest.current;
    const written = keepRecord(slot, now.filter(({ record }) => !blank(record)), from);
    if (written.state === "kept") {
      seen.current = written.mark;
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

  useEffect(() => {
    if (ready) lookNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as soon as the page is ready
  }, [ready]);

  useEffect(() => {
    if (!resume || !looked.current || state === "unavailable") return;
    // Asked for from the list. A page with something on it already is never replaced without asking.
    if (state === "elsewhere" && !latest.current.started && !latest.current.dirty) openOther();
    took();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each request, as soon as it is known what is kept
  }, [resume, state]);

  useEffect(() => {
    // By its turn the record may have been deleted here. Then there is nothing to add to.
    if (state === "on" && plans !== saved.current) exclusive(() => {
      if (seen.current !== null && write(seen.current.version)) setNote((last) => last === "failed" || last === "busy" ? "kept" : last);
    }, () => failed("busy"));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a change to the plans is the only thing to write
  }, [plans]);

  useEffect(() => {
    const again = () => { if (ready && document.visibilityState !== "hidden") lookNow(); };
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
    if (!outOfReach || !ready) return;
    let left = LOOK_TIMES;
    const timer = setInterval(() => { if (--left < 0) clearInterval(timer); else lookNow(); }, LOOK_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only while it can't be read
  }, [outOfReach, ready]);

  /** The latest request to open the kept record. It may wait for another tab, and only the latest still counts by its turn. */
  const request = useRef(0);
  // Going to another screen, coming back from one, or clearing the page drops whatever is still waiting.
  useEffect(() => () => { request.current += 1; }, [shown]);

  /** The page has been cleared or left. A press to keep it that was still waiting goes with it. */
  const cleared = useRef(false);
  useEffect(() => { cleared.current = false; return () => { cleared.current = true; }; }, []);

  function openOther(then?: (problem: string | null) => void, wanted: () => boolean = () => true) {
    setNote(null);
    const mine = request.current += 1, { plans: before } = latest.current, half = halfTyped();
    const dropped = () => mine !== request.current || !wanted();
    exclusive(() => {
      if (dropped()) return;
      // Something was put in while this waited. The adult hasn't agreed to lose that.
      if (latest.current.plans !== before || halfTyped() !== half) { setNote("busy"); then?.(KEEP_NOTES.busy); return; }
      const found = openRecord(slot);
      then?.(found.state === "kept" ? null : found.state === "none" ? KEEP_NOTES.gone : found.state === "unreadable" ? NEW.unreadable : KEEP_NOTES.busy);
      if (found.state === "kept") show(found);
      else if (latest.current.stale) look();
      else { become(found.state === "none" ? "off" : found.state); if (found.state === "none") setNote("gone"); }
    }, () => { if (!dropped()) { setNote("busy"); then?.(KEEP_NOTES.busy); } });
  }

  return {
    state, endsOn, note, behind, stale,
    /** This page shows a kept record that nothing can vouch for just now. */
    unsure: state === "on" && outOfReach,
    /** Everything on the page is kept, so it can be put away. */
    settled: () => latest.current.state === "on" && !pending() && !outOfReach,
    recheck: lookNow,
    retry() { exclusive(() => { if (seen.current !== null && write(seen.current.version)) setNote("kept"); }, () => failed("busy")); },
    keep() { setNote(null); exclusive(() => { if (!cleared.current && latest.current.state === "off" && write(null)) setNote("kept"); }, () => setNote("busy")); },
    openOther: (then?: (problem: string | null) => void, wanted?: () => boolean) => openOther(then, wanted),
    /** Puts the plans on this page beside the ones already kept, and changes none of those. */
    join() {
      setNote(null);
      // Instead of opening the kept record, if that was pressed first and is still waiting.
      request.current += 1;
      exclusive(() => {
        if (cleared.current) return;
        if (latest.current.state !== "elsewhere" || latest.current.stale) return;
        const found = openRecord(slot);
        if (found.state !== "kept") { look(); return; }
        const both = [...found.plans, ...latest.current.plans.filter(({ record }) => !blank(record))];
        if (found.plans.length + latest.current.plans.length > MAX_PLANS) { setNote("full"); return; }
        const written = keepRecord(slot, both, found.mark.version);
        if (written.state === "kept") { show({ ...written, plans: both }, true); setNote("kept"); } else setNote("failed");
      }, () => setNote("busy"));
    },
    /** What the adult is about to delete, so a newer copy is never deleted in its place. */
    version: () => seen.current?.version ?? storedVersion(slot.problem),
    remove(version: string | null) { exclusive(() => {
      const done = deleteSeen(slot.problem, version);
      if (done !== "deleted") { look(); setNote(done === "changed" ? "changedFirst" : done === "unchecked" ? "unchecked" : "notDeleted"); }
      // A record that couldn't be opened never reached this page, so what is on it is something else and stays.
      else if (latest.current.state === "unreadable") { become("off"); setNote("deleted"); }
      else clear("off", "deleted");
    }, () => setNote("busy")); },
  };
}

export function KeepPanel<Step extends string>({ problem, keepNote, kept, started, alone, clearable, finished, prints, several, title, waiting, onOpen, onClear }: {
  problem: Problem; keepNote?: string; kept: ReturnType<typeof useKept>; started: boolean; alone: boolean; clearable: boolean; finished: boolean; prints: boolean; title: string;
  /** There are other plans here, which a printout of this one leaves out. */
  several: boolean;
  /** Steps with something typed that hasn’t been added yet, with their numbers. */
  waiting: readonly { step: Step; number: number }[]; onOpen: (step: Step) => void; onClear: () => void;
}) {
  const { state, note, behind, unsure } = kept;
  /** The version the adult was asked about, while they decide whether to delete it. */
  const [asking, setAsking] = useState<{ version: string | null } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const askButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (asking) cancelButton.current?.focus(); }, [asking]);
  const stored = state === "on" || state === "unreadable";
  useEffect(() => { if (!stored) setAsking(null); }, [stored]);

  return <section id={`keep-${problem}`} className={`card ${styles.keep}`} aria-labelledby={`keep-heading-${problem}`}>
    <h2 id={`keep-heading-${problem}`} ref={heading} tabIndex={-1}>{unsure ? "We can’t check the kept record" : behind ? "Your latest changes aren’t kept" : state === "on" ? "Kept on this device" : title}</h2>
    <p role="status" className={styles.note} data-problem={note === "failed" || note === "notDeleted" || note === "busy" || note === "changedFirst" || note === "unchecked" || note === "full" || undefined}>{note && !(unsure && note === "kept") && KEEP_NOTES[note]}</p>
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
      {started && !kept.stale && <>
        <p>{NEW.addToKept}</p>
        <button type="button" className="button button-primary" onClick={() => { kept.join(); heading.current?.focus(); }}>Add this to the kept record</button>
      </>}
      <button type="button" className={`button ${started && !kept.stale ? "button-secondary" : "button-primary"}`} onClick={() => { kept.openOther(); heading.current?.focus(); }}>Open the kept record</button>
    </>}
    {state === "off" && !started && <p>{NEW.keepLater}</p>}
    {state === "off" && started && <>
      <p>{NEW.keepShort}</p>
      <p className={styles.warning}>{NEW.keepWho}{keepNote && ` ${keepNote}`}</p>
      <button type="button" className="button button-primary" onClick={() => { kept.keep(); heading.current?.focus(); }}>Keep this on this device</button>
    </>}
    {unsure && <><p>{NEW.unsure}</p><button type="button" className="button button-primary" onClick={kept.recheck}>Check again</button></>}
    {state === "on" && !unsure && <>
      {behind ? <button type="button" className="button button-primary" onClick={kept.retry}>Try again</button> : <p>{NEW.keptNow}</p>}
      {kept.endsOn ? <p>{finished ? NEW.keepUntilDone : NEW.keepUntil} on or after <strong><time dateTime={kept.endsOn}>{longDay(kept.endsOn)}</time></strong>, {NEW.keepNext}</p> : <p>{NEW.keepUndated}</p>}
    </>}
    {((state === "off" && started) || state === "on") && <details className={styles.more}>
      <summary>How it’s kept, and when it’s deleted</summary>
      <p>{NEW.keepWhat}</p>
      <p>{NEW.keepLose}</p>
      <p>{NEW.keepEnds}</p>
      <p>{NEW.keepClock}</p>
    </details>}

    {started && prints && !kept.stale && !unsure && <>
      <p>{NEW.printed}{several && ` ${NEW.printsOne}`}</p>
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
    {clearable && !alone && <p>{NEW.clearsAll}</p>}
    {clearable && <button type="button" className="button button-secondary" onClick={onClear}>Clear everything on this page</button>}
  </section>;
}
