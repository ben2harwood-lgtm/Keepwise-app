"use client";
/**
 * The member home for the household: the first-run questions, then the map and this week's plan.
 * Everything is kept in this browser through the member record (lib/member/browser.ts). Nothing is sent anywhere,
 * unless this browser shares the plan (G3-SYNC): then saved changes are sent, end-to-end encrypted, and the page says so.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { sliceReaders } from "../../features/_shell/generated-state";
import { householdDisplay, useLocalDay } from "./display";
import { MEMBER_CHANGE_EVENT, useMember } from "../../lib/member/browser";
import type { MemberSchema } from "../../lib/member/types";
import { OUTSIDE_VIEWER, SLICE, isPersonId, type HouseholdMap, type Person, type PersonId } from "../../lib/household/state";
import { RELATIONS } from "../../lib/household/catalogue";
import { clearWithPlan } from "../../lib/household/check-in-ticks";
import { approved } from "../../lib/household/copy";
import { stillStored, storeHousehold } from "../../lib/household/store";
import { YEARLY } from "../../lib/household/yearly-copy";
import { currentAccount } from "../../lib/household/browser-privacy";
import { markClearedHere, recheckSharing, retryLeave, setViewer, sharingHint, stopSharing, type StopResult } from "../../lib/sync/client";
import { useSharingHere } from "../../lib/sync/viewer";
import { AbuseFirst, WATCHED } from "../sync/AbuseFirst";
import { FirstPhoneStart } from "./FirstPhoneStart";
import { FirstRun } from "./FirstRun";
import { ViewerProvider } from "./viewer";
import { ChildCard } from "./ChildCard";
import { LAST_BROWSER_ACCESS, MapHome } from "./MapHome";
import { SHEET, sheetLines } from "../../lib/household/carer";
import { afterSave, type Saving } from "../../lib/member/saving";
import type { MemberState } from "../../lib/member/state";
import { clearAlone } from "../../lib/household/clear-alone";
import styles from "./household.module.css";

export function HouseholdApp({ baseSchema, syncOn = false, corrections = false, childCard = false }: { baseSchema: MemberSchema; syncOn?: boolean; syncPaused?: boolean; corrections?: boolean; childCard?: boolean }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const member = useMember(schema);
  const { message, update } = member;
  const snapshot = member.snapshot ?? (() => null);
  const today = useLocalDay();
  const [justMade, setJustMade] = useState(false);
  // An earlier enrolment can outlive both the live switch and the pause flag.
  const here = useSharingHere(true);
  const display = householdDisplay(member, here);
  // Share checks can temporarily unmount the map. Resolve navigation only once for this visit.
  const resolved = useRef(false);
  useEffect(() => {
    if (resolved.current || display.view !== "map") return;
    resolved.current = true;
    const id = window.location.hash.slice(1);
    const target = ["this-week", "the-map", "routines", "child-cards", "check-in", "whole-plan"].includes(id)
      ? document.getElementById(id) : null;
    if (target) {
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "start" });
    } else if (justMade) document.getElementById("household-summary")?.focus();
  }, [display.view, justMade]);
  const [card, setCard] = useState<{ child: Person; viewer: PersonId | null } | null>(null);
  const active = card && display.view === "map" && card.viewer === display.viewer && display.map.people.find(
    p => p.role === "child" && (card.child.k ? p.k === card.child.k : p === card.child));
  // Losing a stable identity closes the interactive card. Keep the neutral modal up until the adult returns.
  const [closed, setClosed] = useState(false);
  if (card && !active && !closed) setClosed(true);
  const loaded = here.loaded;
  const shared = syncOn && here.shared;
  const pausedHere = !syncOn && here.shared;
  const unknownHere = display.view === "checking";
  const clearedHere = display.view === "cleared" && !!here.cleared;
  const viewerGone = display.view === "choose" && !here.unchosen;
  const [choosing, setChoosing] = useState<string | null>(null);
  async function choose(value: string): Promise<void> {
    if (value !== "maker" && value !== "outside" && !isPersonId(value)) return;
    try { await setViewer(value === "maker" ? null : value === "outside" ? OUTSIDE_VIEWER : value); setChoosing(null); }
    catch { setChoosing("That couldn’t be saved. Reload and try again, or choose on the Sharing page."); }
  }
  // Check-in ticks go with the map, however it was removed (here, "Clear everything" below, or the Sharing page).
  const noMap = member.ready && !member.readError && !(member.state.version === 2 && member.state.slices[SLICE] !== undefined);
  const [ticksLeft, setTicksLeft] = useState(false);
  const planGone = useRef(noMap);
  useEffect(() => { planGone.current = noMap; }, [noMap]);
  const clearOldTicks = () => { void clearWithPlan().then(gone => setTicksLeft(!gone && planGone.current)); };
  // Once there's a plan again, its check-in card deletes any ticks that aren't its own, and says so if it can't.
  useEffect(() => { if (noMap) clearOldTicks(); else setTicksLeft(false); }, [noMap]);
  const [cleared, setCleared] = useState<string | null>(null);
  // A browser that stopped sharing but couldn't tell the household (offline): what stopping did, to try again and to keep
  // its warnings about keys, tabs and the plan on screen after a retry (Astra roll-93 Q06 J01-7).
  const [unlisted, setUnlisted] = useState<{ result: StopResult; clearPlan: boolean } | null>(null);
  /** Store a new map, dropping marks for actions that no longer apply. True once saved. */
  function save(next: HouseholdMap | null, early = true, seenAt?: MemberState | null): Saving {
    // This page still says "kept in this browser only", but another window has started sharing: look again, and
    // keep nothing made under that promise (it would be sent).
    if (!here.shared && sharingHint() !== null) {
      recheckSharing();
      setCleared("This change wasn’t saved: sharing may have started in another window, so changes here could be sent to the other adults. Check the sharing status and the map, then make the change again.");
      return false;
    }
    setCleared(null);
    let stale = false;
    const saving = update((member) => {
      stale = false;
      if (member.version !== 2) return member;
      // Another tab or adult has changed the plan since this page last read it: show the latest one instead.
      if (display.view === "map" && !stillStored(member.slices, display.map)) {
        stale = true;
        // Before the save fails, as reading the plan again takes away the message that it did.
        window.dispatchEvent(new Event(MEMBER_CHANGE_EVENT));
        throw new Error("Household changed elsewhere");
      }
      // Another tab may have created the map since the first-run preview was shown.
      if (display.view !== "map" && next && member.slices[SLICE] !== undefined) throw new Error("Household already started");
      const slices = storeHousehold(member.slices, next);
      return { ...member, slices };
    }, early, seenAt);
    // The change may have to wait for another tab, so what it found is known only afterwards.
    return afterSave(saving, (saved) => {
      if (stale && approved("yearly-check-in")) setCleared(YEARLY.changedElsewhere);
      // The page can show the plan gone before it is, and its ticks can't be deleted until then.
      if (saved && !next) clearOldTicks();
      return saved;
    });
  }

  /**
   * Clear the map from this browser. While it shares the plan, clearing alone would be undone by the next sync,
   * so sharing stops on this browser first (the other adults keep their copy) and the plan is cleared with it.
   */
  async function clear(clearPlan = true): Promise<void> {
    // Not confirmed either way: clearing alone could let a replacement map overwrite everyone's plan later, and we
    // can't say what leaving would do. Nothing is changed. (Paused but enrolled goes on below: the confirmation said
    // this browser leaves the household list, and each step is reported, as on the Sharing page.)
    if (unknownHere) {
      setCleared("Nothing was cleared. We couldn’t confirm whether this browser shares the household plan. Reload and try again, or stop sharing on the Sharing page first.");
      return;
    }
    if (!shared && !pausedHere && !clearedHere) {
      const outcome = await clearAlone({ snapshot, markClearedHere, currentAccount, save: (seen) => save(null, true, seen) });
      if (outcome === "unknown") setCleared("Couldn’t check whether this browser shares the plan, so nothing was cleared. Try again, or open the Sharing page.");
      return;
    }
    const result = await stopSharing(schema, false, clearPlan);
    setUnlisted(result.local !== "failed" && result.server === "failed" && result.device ? { result, clearPlan } : null);
    setCleared(stopReport(result, clearPlan));
  }
  async function retry(): Promise<void> {
    if (!unlisted?.result.device) return;
    const { result, clearPlan } = unlisted;
    if (await retryLeave(result.device!, false) === "done") { setUnlisted(null); setCleared(stopReport({ ...result, server: "done" }, clearPlan, true)); }
    else setCleared(`We still couldn’t confirm whether this browser is off the household list. Check that you’re online and signed in, then try again. ${stopReport({ ...result, server: "not-needed" }, clearPlan, true)}`);
  }

  // The first questions show only when no other state applies. While sharing is rechecked (another tab, coming
  // back to this one), an answer in progress stays in memory, hidden, so the questions don't restart (Codex, PR 352).
  const firstRunView = display.view !== "error" && display.view !== "starting" && !unknownHere
    && display.view !== "waiting" && display.view !== "choose" && display.view !== "map" && display.view !== "cleared";
  const rechecking = unknownHere && !loaded;
  const [drafting, setDrafting] = useState(false);
  useEffect(() => {
    if (firstRunView) setDrafting(true);
    else if (!rechecking) setDrafting(false);
  }, [firstRunView, rechecking]);
  /** True once the new map is saved. */
  function start(made: HouseholdMap): Saving {
    if (display.view !== "empty") return false;
    // Not shown early: the questions, and the answers in them, stay until the map is stored.
    const saving = save(made, false);
    // Known before the map shows, so the page opens it as a new one.
    if (saving !== false) setJustMade(true);
    return afterSave(saving, (saved) => {
      if (!saved) setJustMade(false);
      return saved;
    });
  }

  return <div className={styles.root} data-household>
    {card && <ChildCard key={closed || !active ? "closed" : card.child.k ?? card.child.id}
      map={!closed && active && display.view === "map" ? display.map : null}
      onClose={() => {
        setCard(null);
        setClosed(false);
        requestAnimationFrame(() => document.getElementById(active && !closed ? "open-" + active.id : "the-map")?.focus());
      }} />}
    {display.view === "error" ? <p role="alert">{message || "Saved choices are unavailable"}</p>
      : display.view === "starting" ? <section className={styles.glass} aria-labelledby="starting-here">
        <h2 id="starting-here" className={styles.h2}>Sharing is being set up in another window</h2>
        <p>This browser is starting to share the household plan with the other adults. Nothing here can be changed until that finishes; this page updates by itself. If it doesn’t, open <a href="/library/household/sharing">Sharing</a>.</p>
      </section>
      : unknownHere ? <section className={styles.glass} aria-labelledby="checking-here" aria-busy={!loaded}>
        {/* Who "you" are on a shared map, and whether edits are sent, depend on this browser's sharing record:
            nothing is shown to edit until it is read. */}
        <h2 id="checking-here" className={loaded ? styles.h2 : styles.question}>{loaded ? "We couldn’t open this browser’s sharing details" : "Checking this browser’s sharing…"}</h2>
        {loaded ? <p>Reload to try again, or open <a href="/library/household/sharing">Sharing</a>.</p>
          : <p className={styles.muted}>Your household plan is kept in this browser. We’re opening it now and checking whether this browser shares it with the other adults in your household, so nothing shows that could be changed by mistake.</p>}
      </section>
      : display.view === "waiting" ? <section className={styles.glass} aria-labelledby="waiting-here">
        <h2 id="waiting-here" className={styles.h2}>Waiting for the household plan</h2>
        <p>This browser is waiting for the shared household plan. Open <a href="/library/household/sharing">Sharing</a> to check whether you need to finish joining or wait for the plan to arrive. Until then, nothing here can be changed.</p>
      </section>
      : display.view === "choose" ? <section className={styles.glass} aria-labelledby="choose-you">
        <h2 id="choose-you" className={styles.h2}>Which one is you on the map?</h2>
        <p>{viewerGone ? "The person you chose is no longer on the household map. Choose again" : "Choose which person you are on the household map"}, so the plan shows your own steps as yours and nobody else’s details read as “You”. This is kept on this browser only.</p>
        <label htmlFor="choose-you-select" className={styles.small}>I am</label>{" "}
        <select id="choose-you-select" key={viewerGone ? "again" : "first"} className={styles.select} defaultValue="" onChange={(e) => { void choose(e.target.value); }}>
          <option value="" disabled>Choose…</option>
          <option value="maker">The person who made the map</option>
          <option value="outside">I’m not on this map</option>
          {display.adults.map((p) => <option key={p.id} value={p.id}>
            {RELATIONS[p.relation ?? (p.role === "older" ? "other-relative" : "other-adult")]} ({p.id.slice(1)})
          </option>)}
        </select>
        {choosing && <p role="alert">{choosing}</p>}
      </section>
      : display.view === "map" ? <ViewerProvider viewer={display.viewer} flags={{ syncOn, shared, pausedHere, unknownHere, clearedHere, corrections, childCard }}>
      <MapHome map={display.map} today={today} justMade={justMade} save={save} clear={clear} onOpen={child => setCard({child, viewer:display.viewer})}
        sheet={sheetLines(schema.tools.find(t => t.id === SHEET)?.fields, member.state.tools[SHEET])} />
    </ViewerProvider>
      : display.view === "cleared" ? <section className={styles.glass} aria-labelledby="cleared-here">
        {/* Never the first questions while this browser still shares: a new map would be merged over everyone's. */}
        <h2 id="cleared-here" className={styles.h2}>{shared || pausedHere || clearedHere ? "The plan was cleared in this browser" : "Can’t start a map yet"}</h2>
        {/* Leaving shows on the other adults' screens: the shared abuse question comes first (shared-words.md item 1),
            before the words that tell a paused browser to leave. */}
        {(shared || pausedHere || clearedHere) && <AbuseFirst id="cleared-watched" />}
        <p>{shared || clearedHere ? "This browser still shares the household plan, so nothing is sent or brought back until you choose."
          : pausedHere ? "Sharing is paused, but this browser is still in a shared household. Leave first, before you start a new map, or it could overwrite parts of everyone’s plan if sharing comes back on. Leaving tries to delete this browser’s sharing keys and asks KeepWise to take it off the household list, which other adults may see. If this is the household’s last approved browser, KeepWise deletes the shared plan and its history when it leaves."
          : "We couldn’t check whether this browser shares the household plan. Reload to try again, or stop sharing on the Sharing page before you start a new map."}{shared || pausedHere || clearedHere ? " The other adults keep their copy." : ""}</p>
        {(shared || pausedHere || clearedHere) && <p>{LAST_BROWSER_ACCESS}</p>}
        <div className={styles.row}>
          {(shared || pausedHere || clearedHere) && <button type="button" className={`button button-primary ${styles.button}`} onClick={() => { void clear(false); }}>{pausedHere ? "Leave the household on this browser" : "Stop sharing on this browser"}</button>}
          <a className={`button button-secondary ${styles.button}`} href="/library/household/sharing">Open Sharing</a>
        </div>
      </section>
      : null}
    {/* A new phone: the restore control sits in "Keep a copy of your saved plan" below. The link opens that fold. */}
    {approved("household-page") && firstRunView && display.view === "empty" && <p className={`${styles.bring} ${styles.noPrint}`}>
      Moving from another phone? <a href="#keep-a-copy">Bring your plan</a>
    </p>}
    {(firstRunView || (drafting && rechecking)) && <div hidden={!firstRunView} className={styles.firstRun} aria-busy={!member.ready || !loaded}>
      {firstRunView && display.view === "empty" && <FirstPhoneStart schema={schema} today={today} onDone={start} />}
      <FirstRun today={today} onDone={start} />
    </div>}
    <p role="status" aria-live="polite" className={styles.small}>
      {display.view === "error" ? null : cleared ?? (message !== "Saved in this browser only." ? message
        : clearedHere ? "Saved here only: sharing is paused on this browser because the plan was being cleared."
        : shared ? "Saved here. While sharing works, it’s sent to the shared plan."
        : pausedHere ? "Saved in this browser. Sharing is paused, but this browser is still in a shared household: if sharing comes back on, this change may be sent to the other adults. Leave first if you don’t want that."
        : unknownHere ? "Saved in this browser. We can’t confirm yet whether this browser shares the household plan, so this change may be sent to the other adults."
        : message)}
    </p>
    {ticksLeft && approved("yearly-check-in") && <p role="alert" className={styles.small}>{YEARLY.notCleared}{" "}
      <button type="button" className={`button button-secondary ${styles.button}`} onClick={clearOldTicks}>{YEARLY.clear}</button></p>}
    {unlisted && <p className={styles.small}>{WATCHED} When you can, try again to remove this browser from the household list. Other adults may see it leave straight away.{" "}
      <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => { void retry(); }}>Try again</button></p>}
  </div>;
}

export const RETRIED_CLEAR = "The plan that was here when you stopped sharing was removed. Anything saved here since then is still here.";
/**
 * What stopping did, each part said separately and never claimed when it didn't happen (as on the Sharing page).
 * `retried`: said again after trying the server part later, when a new plan may have been made here since, so the
 * clear is told as what happened then (Astra roll-100 Q03 J01-8).
 */
export function stopReport(result: StopResult, clearPlan: boolean, retried = false): string {
  const keys = result.local === "done" ? "This browser stopped sharing: its keys are deleted, so it can’t read or send anything new."
    : result.local === "unconfirmed" ? "This tab’s sharing keys are deleted, but browser storage couldn’t tell your other KeepWise tabs, so one that is joining or recovering could still save new keys. Close every other KeepWise tab, then open Sharing and use Stop sharing again if it shows."
    : "This browser’s keys couldn’t be deleted, perhaps because another KeepWise tab is open, so it still holds them. Close other KeepWise tabs, then open Sharing and use Stop sharing again if it shows.";
  const plan = !clearPlan ? "Stopping sharing hasn’t removed any remaining copy of the plan from this browser." : result.plan === "cleared" ? retried ? RETRIED_CLEAR : "The plan is removed from this browser."
    : result.local === "done" ? "The plan couldn’t be removed from this browser: use “Clear only the household map” below." : "The plan was kept in this browser.";
  const list = result.server === "done" ? "This browser is off the household list, so other adults may see it leave straight away."
    : result.server === "failed" ? "We couldn’t confirm that this browser is off the household list (the request failed or its answer was lost), so other adults may still see it listed until you try again or they remove it."
    : result.server === "unknown" ? "This browser’s sharing record couldn’t be read, so we couldn’t ask for it to be taken off the household list. If it was in a household, other adults may still see it listed until one of them removes it."
    : "";
  const tabs = result.othersTold === false && result.local !== "unconfirmed" ? "Browser storage couldn’t record the stop for other KeepWise tabs: close any other KeepWise tabs now, in case one of them is joining or recovering." : "";
  return `${keys} ${tabs} ${plan} ${list} Other adults’ copies of the plan stay.`.replace(/ +/g, " ");
}
