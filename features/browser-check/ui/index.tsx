"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { ResultCard, type ResultObservation } from "@/features/_kit/result";
import { classifyRun, type CheckDecision } from "../logic/classify";
import { compareNetworks } from "../logic/compare";
import {
  HISTORY_KEY, RUNNING_KEY, ROUTER_KEY, addRun, browserName, parseHistory, parseRouterMarks, savedRun, type SavedRun,
} from "../logic/history";
import { browserImageLoader, freshToken, runBrowserCheck, serverReference } from "../logic/probe";
import {
  ADULT_FILTER_TEST_ENABLED, CATEGORIES, EXPECTATIONS, NETWORKS, SOURCES, SOURCES_LAST_CHECKED, type Expectation, type NetworkLabel,
} from "../logic/sites";
import {
  ADULT_NOT_CHECKED, CHECK_NAME, adultUnchecked, comparisonText, dated, day, examinedText, headlines, nextSteps, runSummary, siteObservation,
  unknownText,
} from "./copy";
import { DNS_WARNING, PHONE_STEPS, ROUTER_STEPS, ROUTER_STEP_IDS, ROUTER_UNDO } from "./setup-steps";
import styles from "./check.module.css";

type Screen =
  | { step: "choose" }
  | { step: "running" }
  | { step: "result"; decision: CheckDecision; run: SavedRun };

type StoreKey = typeof HISTORY_KEY | typeof ROUTER_KEY | typeof RUNNING_KEY;

function readStore(key: StoreKey): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStore(key: StoreKey, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage can be switched off or full; the check still works for this visit.
  }
}

/**
 * Saved from what storage holds now, never from this tab's own copy, so another tab's Clear everything isn't undone by a
 * run or tick here (Astra roll-96 Q07 J01-6). Returns what is now saved.
 */
/** True only when this browser shows neither key is left; a storage error counts as not cleared. */
function gone(key: StoreKey): boolean {
  try {
    return window.localStorage.getItem(key) === null;
  } catch {
    return false;
  }
}

/** Removes both keys and says whether both are really gone, so a failed clear is never reported as done (Astra roll-109 Q03 J01-4). */
export function clearStore(): boolean {
  writeStore(HISTORY_KEY, null);
  writeStore(ROUTER_KEY, null);
  writeStore(RUNNING_KEY, null);
  return gone(HISTORY_KEY) && gone(ROUTER_KEY) && gone(RUNNING_KEY);
}

const STALE_RUN_MS = 5 * 60 * 1000;
function runningNow(): Record<string, number> {
  try {
    const parsed: unknown = JSON.parse(readStore(RUNNING_KEY) ?? "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const now = Date.now();
    return Object.fromEntries(Object.entries(parsed).filter(([, at]) => typeof at === "number" && now - at < STALE_RUN_MS)) as Record<string, number>;
  } catch {
    return {};
  }
}
function writeRunning(running: Record<string, number>): void {
  writeStore(RUNNING_KEY, Object.keys(running).length ? JSON.stringify(running) : null);
}
/**
 * Called inside the store lock when a check starts: notes it as running. A clear in any tab removes every note, so a
 * clear and then a new tick still stop an older check saving, and the clear leaves nothing behind (Astra Q03 J01-1).
 */
export function beginRun(token: string): boolean {
  writeRunning({ ...runningNow(), [token]: Date.now() });
  // Storage off or full: the note was never kept, so this run can't be saved, only shown (Astra roll-124 J01-2).
  return token in runningNow();
}
/** Called inside the store lock before saving: true only if no clear came since beginRun. Takes the note away. */
export function endRun(token: string): boolean {
  const running = runningNow();
  const ours = token in running;
  delete running[token];
  writeRunning(running);
  return ours;
}
/** On each visit, inside the store lock: notes older than five minutes, left by a page closed mid-check, are removed (roll-124 J01-4). */
export function pruneRuns(): void {
  writeRunning(runningNow());
}
/**
 * Web Locks keep saves and clears in turn across tabs. Without them a clear in another tab could be undone, so this
 * browser saves no results or ticks and shows them for this visit only (Astra roll-124 J01-1).
 */
export const canKeep = (): boolean => typeof navigator !== "undefined" && navigator.locks !== undefined;
/** A run that took this long may have had its note removed as old, so it is shown but not saved (roll-124 J01-2). */
export const tooLong = (startedAt: number, now = Date.now()): boolean => now - startedAt >= STALE_RUN_MS;

/** What this check had saved when a run began: both records as stored. */
export const storeNow = (): readonly [string | null, string | null] => [readStore(HISTORY_KEY), readStore(ROUTER_KEY)];
/**
 * A record that held something when the run began and holds nothing now: Clear everything ran since, in this tab or
 * another, so the run's result isn't saved. Read from storage itself inside the store lock, not from a storage event,
 * which never comes when a clear removes nothing new (Astra roll-113 Q06 J01-1).
 */
export function clearedSince(start: readonly [string | null, string | null]): boolean {
  const now = storeNow();
  return start.some((value, i) => value !== null && now[i] === null);
}

const STORE_LOCK = "keepwise:set-up-check:store";
/** Saves and clears take turns across tabs, so an earlier read can't write back what a clear removed. */
export function withStoreLock<T>(work: () => T): Promise<T> {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  return locks ? locks.request(STORE_LOCK, async () => work()) as Promise<T> : Promise.resolve().then(work);
}

/**
 * The store lock, or null when the browser refuses it: with storage switched off, navigator.locks.request itself can
 * throw. Then nothing is saved and what was done shows for this visit only (Astra roll-127 Q02 J01-1).
 */
export async function tryStoreLock<T>(work: () => T): Promise<{ value: T } | null> {
  try {
    return { value: await withStoreLock(work) };
  } catch {
    return null;
  }
}

/** Only this tool's records, never the whole site's data, which holds the household plan too (Astra roll-113 Q06 J01-2). */
/** CLM-424-411 (round 5, roll-124 J01-1 and J01-4): the running note, and no saving without Web Locks. */
export const STORAGE_NOTE_MORE = "While a check runs, this browser also notes when it started. We try to remove the note when the check ends. If the page was closed, or the note couldn’t be removed, it can stay until a later visit, once it is at least five minutes old. If this browser can’t keep its tabs in step, results and ticks show for this visit only.";
export const CLEAR_FAILED = "This browser couldn’t confirm that everything this check saved was cleared. Press Clear everything this check saved to try again.";

export function saveRun(saved: SavedRun): SavedRun[] {
  const next = addRun(parseHistory(readStore(HISTORY_KEY)), saved);
  writeStore(HISTORY_KEY, JSON.stringify(next));
  // What storage really holds, so nothing shows as kept in this browser after a save that failed (CLM-422-708).
  return parseHistory(readStore(HISTORY_KEY));
}
export function saveMark(id: string, ticked: boolean): Record<string, string> {
  const next = { ...parseRouterMarks(readStore(ROUTER_KEY), ROUTER_STEP_IDS) };
  if (ticked) next[id] = new Date().toISOString();
  else delete next[id];
  writeStore(ROUTER_KEY, Object.keys(next).length ? JSON.stringify(next) : null);
  return parseRouterMarks(readStore(ROUTER_KEY), ROUTER_STEP_IDS);
}

export default function BrowserCheckScreen() {
  const headingId = useId();
  const formId = useId();
  const [screen, setScreen] = useState<Screen>({ step: "choose" });
  const [expectation, setExpectation] = useState<Expectation>("cloudflare-family");
  const [network, setNetwork] = useState<NetworkLabel>("home-wifi");
  const [history, setHistory] = useState<SavedRun[]>([]);
  const [marks, setMarks] = useState<Record<string, string>>({});
  // Only running notes left in the store: the clear button still shows, so they can be removed (roll-127 Q02 J01-2).
  const [notesLeft, setNotesLeft] = useState(false);
  // Ticks made without Web Locks: shown for this visit only, never under Kept in this browser (roll-124 J01-1).
  const [visitMarks, setVisitMarks] = useState<Record<string, string> | null>(null);
  const shownMarks = visitMarks ?? marks;
  const [clearFailed, setClearFailed] = useState(false);
  const moveFocus = useRef(false);
  const active = useRef(0);

  useEffect(() => {
    const read = () => {
      setHistory(parseHistory(readStore(HISTORY_KEY)));
      setMarks(parseRouterMarks(readStore(ROUTER_KEY), ROUTER_STEP_IDS));
      setNotesLeft(readStore(RUNNING_KEY) !== null);
    };
    read();
    if (canKeep()) void tryStoreLock(pruneRuns).then(() => setNotesLeft(readStore(RUNNING_KEY) !== null));
    // Another tab saved or cleared: show what storage holds now.
    const changed = (event: StorageEvent) => {
      // The running note too, so a second tab shows its clear button when only a note is left (Astra roll-134 J01-2).
      if (event.key !== null && event.key !== HISTORY_KEY && event.key !== ROUTER_KEY && event.key !== RUNNING_KEY) return;
      read();
      // Cleared in another tab: drop any check still running here and the result on show.
      if ((event.key === null || event.key === HISTORY_KEY) && event.newValue === null) {
        active.current += 1;
        setScreen((current) => current.step === "choose" ? current : { step: "choose" });
      }
    };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);

  useEffect(() => {
    if (moveFocus.current) {
      document.getElementById(headingId)?.focus();
      moveFocus.current = false;
    }
  }, [headingId, screen]);

  function moveTo(next: Screen) {
    moveFocus.current = true;
    setScreen(next);
  }

  async function start() {
    const run = ++active.current;
    const before = storeNow();
    const startedAt = Date.now();
    const token = `${startedAt}-${Math.random().toString(36).slice(2)}`;
    // Saved only when tabs can take turns and the running note was kept; otherwise shown for this visit only.
    const keep = canKeep() && (await tryStoreLock(() => beginRun(token)))?.value === true;
    moveTo({ step: "running" });
    const observations = await runBrowserCheck({
      load: browserImageLoader(),
      reference: serverReference(),
      online: () => navigator.onLine,
      token: freshToken(),
    });
    if (run !== active.current) return;
    const decision = classifyRun(observations, expectation);
    const saved = savedRun(decision, network, browserName(navigator.userAgent), new Date());
    if (!keep || tooLong(startedAt)) {
      // Not saved: shown for this visit only, and never taken for a clear (Astra roll-124 J01-1, J01-2).
      if (keep) void tryStoreLock(() => endRun(token));
      moveTo({ step: "result", decision, run: saved });
      return;
    }
    // Checked again inside the lock: a clear that got there first means this run is dropped, not saved.
    const locked = await tryStoreLock(() => run === active.current && !clearedSince(before) && endRun(token) ? saveRun(saved) : null);
    if (run !== active.current) return;
    setNotesLeft(readStore(RUNNING_KEY) !== null);
    if (!locked) {
      // The lock was refused: shown for this visit only, nothing saved (roll-127 Q02 J01-1). The note's end is still
      // tried; if that is refused too, the note stays until a later visit, as CLM-424-411 says (roll-134 J01-2).
      void tryStoreLock(() => endRun(token)).then(() => setNotesLeft(readStore(RUNNING_KEY) !== null));
      moveTo({ step: "result", decision, run: saved });
      return;
    }
    const next = locked.value;
    // Dropped because a clear came first: back to the choice screen, not left on Checking (Astra Q03 J01-2).
    if (!next) {
      moveTo({ step: "choose" });
      return;
    }
    setHistory(next);
    moveTo({ step: "result", decision, run: saved });
  }

  async function clearHistory() {
    active.current += 1;
    const cleared = (await tryStoreLock(clearStore))?.value === true;
    setNotesLeft(readStore(RUNNING_KEY) !== null);
    setHistory(parseHistory(readStore(HISTORY_KEY)));
    setMarks(parseRouterMarks(readStore(ROUTER_KEY), ROUTER_STEP_IDS));
    setClearFailed(!cleared);
    moveTo({ step: "choose" });
  }

  function toggleMark(id: string, ticked: boolean) {
    // No Web Locks, or the lock refused: the tick shows for this visit only (Astra roll-124 J01-1, roll-127 Q02 J01-1).
    const forVisit = () => setVisitMarks((current) => {
      const next = { ...(current ?? marks) };
      if (ticked) next[id] = new Date().toISOString();
      else delete next[id];
      return next;
    });
    // Once ticks have fallen back to this visit only, they stay that way for the rest of the visit, so a later saved tick
    // never hides behind the visit's own (Astra roll-134 J01-1).
    if (!canKeep() || visitMarks !== null) {
      forVisit();
      return;
    }
    void tryStoreLock(() => saveMark(id, ticked)).then((locked) => locked ? setMarks(locked.value) : forVisit());
  }

  const comparison = comparisonText(compareNetworks(history));

  return (
    <div className={styles.check}>
      {screen.step === "choose" && <section aria-labelledby={headingId} className={styles.section}>
        <h2 id={headingId} tabIndex={-1}>Check a family filter in this browser</h2>
        {ADULT_FILTER_TEST_ENABLED
          ? <p>{"This set-up check sees whether this browser can load Cloudflare’s published test sites on the network you’re using now. It can’t tell what stopped a load, and it changes no settings."}</p>
          : <p>{"This set-up check sees whether this browser can load Cloudflare’s published malware test site on the network you’re using now. It can’t tell what stopped a load, and it changes no settings."}</p>}
        {ADULT_FILTER_TEST_ENABLED
          ? <p>{"When you press Start, this browser tries to load a small image from two Cloudflare test sites (one for malware, one for adult content), one from Wikimedia Commons and one from KeepWise. It also asks KeepWise’s server whether it could reach the test sites at its most recent check."}</p>
          : <p>{"When you press Start, this browser tries to load a small image from Cloudflare’s malware test site, one from Wikimedia Commons and one from KeepWise. It also asks KeepWise’s server whether it could reach the test site at its most recent check."}</p>}
        <p>{"The images load in the background and are never shown. Like any website, each site this browser reaches sees your connection’s address. No household plan or saved answers are sent."}</p>
        <p>{"An adult runs this check. It never asks a child to visit or test anything."}</p>
        <form id={formId} className={styles.section} onSubmit={(event) => { event.preventDefault(); void start(); }}>
          <fieldset className={styles.choices}>
            <legend>Which filter did you set up?</legend>
            {(Object.keys(EXPECTATIONS) as Expectation[]).map((key) => <label key={key} className={styles.choice}>
              <input type="radio" name="expectation" value={key} checked={expectation === key} onChange={() => setExpectation(key)} />
              <span>{EXPECTATIONS[key].label}</span>
            </label>)}
          </fieldset>
          <fieldset className={styles.choices}>
            <legend>Which network is this device on now?</legend>
            {(Object.keys(NETWORKS) as NetworkLabel[]).map((key) => <label key={key} className={styles.choice}>
              <input type="radio" name="network" value={key} checked={network === key} onChange={() => setNetwork(key)} />
              <span>{NETWORKS[key]}</span>
            </label>)}
          </fieldset>
          <button className={styles.control} type="submit">Start the set-up check</button>
        </form>
      </section>}

      {screen.step === "running" && <section aria-labelledby={headingId} className={styles.section}>
        <h2 id={headingId} tabIndex={-1}>Checking</h2>
        <p role="status">{"Loading the test images. This can take up to about 35 seconds."}</p>
      </section>}

      {screen.step === "result" && <CheckResult
        decision={screen.decision}
        run={screen.run}
        headingId={headingId}
        onAgain={() => moveTo({ step: "choose" })}
      />}

      <section className={styles.section} aria-labelledby={`${formId}-home`}>
        <h2 id={`${formId}-home`}>Home network check</h2>
        <p>{"Run the set-up check once on home Wi-Fi and once on mobile data, in this browser on the same phone. Comparing the two suggests whether the filter sits on your router or on this device."}</p>
        <h3>{comparison.title}</h3>
        <p>{comparison.body}</p>
        <p>{"This is an inference from two runs in this browser. It doesn’t read your router or phone settings."}</p>
        <p>{"If browser storage is available, this browser keeps your last 10 results (the filter and network you chose, the browser’s name, the time and what was seen) and the router steps you tick. Clearing browser data or closing a private window can remove them. They aren’t in your household backup and aren’t shared. Anyone who uses this browser profile can see them."}</p>
        <p>{STORAGE_NOTE_MORE}</p>
        {(history.length > 0 || Object.keys(marks).length > 0) && <>
          <h3>Kept in this browser</h3>
          <ul className={styles.list}>
            {history.map((run) => <li key={run.at}>
              <time dateTime={run.at}>{runSummary(run)}</time>
            </li>)}
            {Object.keys(marks).length > 0 && <li>Router steps marked complete: {Object.keys(marks).length}</li>}
          </ul>
        </>}
        {/* The button the failed message names shows with it, even when nothing can be read (CLM-424-557). */}
        {(history.length > 0 || Object.keys(marks).length > 0 || clearFailed || notesLeft) &&
          <button className={styles.control} type="button" onClick={() => void clearHistory()}>Clear everything this check saved</button>}
        {clearFailed && <p role="alert">{CLEAR_FAILED}</p>}
      </section>

      <details>
        <summary>Set the filter up</summary>
        <div className={styles.section}>
          <p><strong>{DNS_WARNING}</strong></p>
          <h3>On your router (home Wi-Fi, unless a device or browser uses its own DNS or a VPN)</h3>
          <ol className={styles.list}>
            {ROUTER_STEPS.map((step) => <li key={step.id}>
              <label className={styles.choice}>
                <input type="checkbox" checked={step.id in shownMarks} onChange={(event) => toggleMark(step.id, event.currentTarget.checked)} />
                <span>{step.text}</span>
              </label>
              {shownMarks[step.id] && <p className={styles.mark}>
                Marked complete, <time dateTime={shownMarks[step.id]}>{dated(shownMarks[step.id])}</time>
              </p>}
            </li>)}
          </ol>
          <p>{ROUTER_UNDO}</p>
          <h3>{"On a phone (also filters on mobile data, for apps that use the phone’s DNS)"}</h3>
          {PHONE_STEPS.map((step) => <p key={step.id}><strong>{step.title}.</strong> {step.text}</p>)}
          <h3>Sources</h3>
          <ul className={styles.list}>
            {Object.values(SOURCES).map((source) => <li key={source.id}>
              <a href={source.url} rel="noreferrer">{source.label}</a>
            </li>)}
          </ul>
          <p>Last checked <time dateTime={SOURCES_LAST_CHECKED}>{day(SOURCES_LAST_CHECKED)}</time>.</p>
        </div>
      </details>
    </div>
  );
}

function CheckResult({ decision, run, headingId, onAgain }: {
  decision: CheckDecision;
  run: SavedRun;
  headingId: string;
  onAgain: () => void;
}) {
  const observations: ResultObservation[] = CATEGORIES.flatMap((category) => {
    const text = siteObservation(category, decision);
    return text ? [{ id: category, mode: "observed-test" as const, name: CHECK_NAME, text }] : [];
  });
  const steps = nextSteps(decision);
  return (
    <ResultCard
      headingId={headingId}
      title={headlines[decision.headline]}
      examined={examinedText(run.browser, run.network, run.at, EXPECTATIONS[decision.expectation].label)}
      observations={observations}
      unknown={adultUnchecked(decision.expectation) ? `${ADULT_NOT_CHECKED} ${unknownText}` : unknownText}
      next={<ul className={styles.list}>{steps.map((step) => <li key={step}>{step}</li>)}</ul>}
      repeat="Run the check again on another network or in another browser to compare."
      actions={<button className={styles.control} type="button" onClick={onAgain}>Run the check again</button>}
    />
  );
}
