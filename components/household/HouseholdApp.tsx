"use client";
/**
 * The member home for the household: the first-run questions, then the map and this week's plan.
 * Everything is kept in this browser through the member record (lib/member/browser.ts). Nothing is sent anywhere,
 * unless this browser shares the plan (G3-SYNC): then saved changes are sent, end-to-end encrypted, and the page says so.
 */
import React, { useMemo, useState } from "react";
import { sliceReaders } from "../../features/_shell/generated-state";
import { todayLocal } from "../../lib/first-phone/progress";
import { useMember } from "../../lib/member/browser";
import type { MemberSchema } from "../../lib/member/types";
import { MARKS_SLICE, OUTSIDE_VIEWER, SLICE, isPersonId, joinHousehold, readHouseholdMap, readHouseholdMarks, viewerStands, type HouseholdMap } from "../../lib/household/state";
import { RELATIONS } from "../../lib/household/catalogue";
import { storeHousehold } from "../../lib/household/store";
import { markClearedHere, recheckSharing, retryLeave, setViewer, sharingHint, stopSharing, type StopResult } from "../../lib/sync/client";
import { useSharingHere } from "../../lib/sync/viewer";
import { FirstPhoneStart } from "./FirstPhoneStart";
import { FirstRun } from "./FirstRun";
import { ViewerProvider } from "./viewer";
import { MapHome } from "./MapHome";
import styles from "./household.module.css";

export function HouseholdApp({ baseSchema, syncOn = false, syncPaused = false, corrections = false }: { baseSchema: MemberSchema; syncOn?: boolean; syncPaused?: boolean; corrections?: boolean }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready, message, update } = useMember(schema);
  const [justMade, setJustMade] = useState(false);
  // With household sharing on, whether this browser shares and which person on the map its adult is (null: "you").
  // While sharing is paused, still look, so a browser that joined can be told its changes would be sent on resume.
  const here = useSharingHere(syncOn || syncPaused);
  // The viewer (which person on the map is "you") is kept while paused too, so edits still go to the right person.
  const shared = syncOn && here.shared; const viewer = syncOn || syncPaused ? here.viewer : null; const loaded = here.loaded;
  // Paused, and this browser is confirmed to be in a household: its changes would be sent if sharing resumes.
  const pausedHere = syncPaused && here.loaded && here.shared;
  // Sharing is on or paused and we can't confirm yet (still checking, or the check failed) whether this browser shares:
  // never promise local-only, and never accept a replacement map.
  const unknownHere = (syncOn || syncPaused) && (!here.loaded || !!here.unknown);
  // This browser joined (or recovered) and its adult hasn't said yet which person they are: until they do, the map
  // isn't shown, or the adult who made it would read as "You" and their details could be changed by mistake.
  const unchosen = (syncOn || syncPaused) && here.loaded && !here.unknown && here.shared && !here.cleared && !!here.unchosen;
  // Joined, but the household's plan hasn't arrived: the map here may be an older one, so nothing is shown to edit or
  // choose from until it has (a person on the old map may be someone else in the household).
  const waitingHere = unchosen && !!here.waiting;
  // Another window of this browser is starting to share the plan: nothing here is local-only any more, and the
  // plan it is reading must not change under it, so nothing is shown to edit until it finishes (Astra, PR 76 r6).
  const startingHere = (syncOn || syncPaused) && here.loaded && !here.unknown && !here.shared && !!here.starting;
  // Still enrolled, but the plan was cleared here: nothing is merged or sent until sharing stops on this browser.
  const clearedHere = here.loaded && !here.unknown && here.shared && !!here.cleared;
  const [choosing, setChoosing] = useState<string | null>(null);
  async function choose(value: string): Promise<void> {
    if (value !== "maker" && value !== "outside" && !isPersonId(value)) return;
    try { await setViewer(value === "maker" ? null : value === "outside" ? OUTSIDE_VIEWER : value); setChoosing(null); }
    catch { setChoosing("That couldn’t be saved. Reload and try again, or choose on the Sharing page."); }
  }
  const [cleared, setCleared] = useState<string | null>(null);
  // A browser that stopped sharing but couldn't tell the household (offline): its id, to try again.
  const [unlisted, setUnlisted] = useState<string | null>(null);
  const slices = state.version === 2 ? state.slices : {};
  const stored = slices[SLICE] === undefined ? null : readHouseholdMap(slices[SLICE]);
  const map = stored && joinHousehold(stored, slices[MARKS_SLICE] === undefined ? null : readHouseholdMarks(slices[MARKS_SLICE]));
  // The person this adult chose was taken off the map (another adult can remove them): choose again, or the map's
  // maker would read as "You" and changes meant for this adult would land on them (Astra, PR 76 r6).
  const viewerGone = (syncOn || syncPaused) && here.loaded && !here.unknown && here.shared && !here.cleared && !here.unchosen && !here.waiting &&
    !!map && !viewerStands(map, here.viewer);

  /** Store a new map, dropping marks for actions that no longer apply. Returns true once saved. */
  function save(next: HouseholdMap | null): boolean {
    // This page still says "kept in this browser only", but another window has started sharing: look again, and
    // keep nothing made under that promise (it would be sent).
    if ((syncOn || syncPaused) && !here.shared && sharingHint() !== null) {
      recheckSharing();
      setCleared("This change wasn’t saved: this browser has started sharing the household plan in another window, so changes here are now sent to the other adults. Check the map, then make the change again.");
      return false;
    }
    setCleared(null);
    return update((member) => {
      if (member.version !== 2) return member;
      // Another tab may have created the map since the first-run preview was shown.
      if (!map && next && member.slices[SLICE] !== undefined) throw new Error("Household already started");
      const slices = storeHousehold(member.slices, next);
      return { ...member, slices };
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
      // Recorded in any old sharing record first (also with sharing switched off), so a refill is never merged later.
      if (await markClearedHere().catch(() => "unknown" as const) === "unknown") {
        setCleared("Couldn’t check whether this browser shares the plan, so nothing was cleared. Try again, or open the Sharing page.");
        return;
      }
      save(null); return;
    }
    const result = await stopSharing(schema, false, clearPlan);
    setUnlisted(result.local !== "failed" && result.server === "failed" ? result.device ?? null : null);
    setCleared(stopReport(result, clearPlan));
  }
  async function retry(): Promise<void> {
    if (!unlisted) return;
    if (await retryLeave(unlisted, false) === "done") { setUnlisted(null); setCleared("Done. This browser is off the household list."); }
    else setCleared("Still couldn’t reach the household list. Try again when you’re online, or ask another adult to remove this browser.");
  }

  function start(made: HouseholdMap) {
    if (ready && loaded && !shared && !pausedHere && !clearedHere && !unknownHere && save(made)) setJustMade(true);
  }

  return <div className={styles.root} data-household>
    {/* Until this browser's record is read, the first question shows (most visitors start there), so the page
        paints its main content at once (LCP) and nothing below moves when it loads (CLS). */}
    {ready && startingHere ? <section className={styles.glass} aria-labelledby="starting-here">
        <h2 id="starting-here" className={styles.h2}>Sharing is being set up in another window</h2>
        <p>This browser is starting to share the household plan with the other adults. Nothing here can be changed until that finishes; this page updates by itself. If it doesn’t, open <a href="/library/household/sharing">Sharing</a>.</p>
      </section>
      : ready && map && unknownHere ? <section className={styles.glass} aria-labelledby="checking-here" aria-busy={!loaded}>
        {/* Who "you" are on a shared map, and whether edits are sent, depend on this browser's sharing record:
            nothing is shown to edit until it is read. */}
        <h2 id="checking-here" className={styles.h2}>{loaded ? "We couldn’t open this browser’s sharing details" : "Checking this browser’s sharing…"}</h2>
        {loaded && <p>Your household is still here, but it can’t be shown or changed until we know whether this browser shares it, and as which person. Reload to try again, or open <a href="/library/household/sharing">Sharing</a>.</p>}
      </section>
      : ready && waitingHere ? <section className={styles.glass} aria-labelledby="waiting-here">
        <h2 id="waiting-here" className={styles.h2}>Waiting for the household plan</h2>
        <p>This browser has asked to join a shared household plan. Once an adult in the household lets it in and you’ve checked the numbers on the <a href="/library/household/sharing">Sharing</a> page, the plan arrives here and you choose which person you are. Until then, nothing here can be changed.</p>
      </section>
      : ready && map && (unchosen || viewerGone) ? <section className={styles.glass} aria-labelledby="choose-you">
        <h2 id="choose-you" className={styles.h2}>Which one is you on the map?</h2>
        <p>{viewerGone ? "The person you chose is no longer on the household map. Choose again" : "Choose which person you are on the household map"}, so the plan shows your own steps as yours and nobody else’s details read as “You”. This is kept on this browser only.</p>
        <label htmlFor="choose-you-select" className={styles.small}>I am</label>{" "}
        <select id="choose-you-select" key={viewerGone ? "again" : "first"} className={styles.select} defaultValue="" onChange={(e) => { void choose(e.target.value); }}>
          <option value="" disabled>Choose…</option>
          <option value="maker">The person who made the map</option>
          <option value="outside">I’m not on this map</option>
          {map.people.filter((p) => p.role === "adult" || p.role === "older").map((p) => <option key={p.id} value={p.id}>
            {RELATIONS[p.relation ?? (p.role === "older" ? "other-relative" : "other-adult")]} ({p.id.slice(1)})
          </option>)}
        </select>
        {choosing && <p role="alert">{choosing}</p>}
      </section>
      : ready && map ? <ViewerProvider viewer={viewer} flags={{ syncOn, shared, pausedHere, unknownHere, clearedHere, corrections }}>
      <MapHome map={map} today={todayLocal()} justMade={justMade} save={save} clear={clear} />
    </ViewerProvider>
      : ready && (shared || pausedHere || clearedHere || (unknownHere && loaded)) ? <section className={styles.glass} aria-labelledby="cleared-here">
        {/* Never the first questions while this browser still shares: a new map would be merged over everyone's. */}
        <h2 id="cleared-here" className={styles.h2}>{shared || pausedHere || clearedHere ? "The plan was cleared in this browser" : "Can’t start a map yet"}</h2>
        <p>{shared || clearedHere ? "This browser still shares the household plan, so nothing is sent or brought back until you choose."
          : pausedHere ? "Sharing is paused, but this browser is still in a shared household. Leave first, before you start a new map, or it would replace everyone’s plan if sharing comes back on. Leaving deletes this browser’s sharing keys and takes it off the household list; the other adults will see it go."
          : "We couldn’t check whether this browser shares the household plan. Reload to try again, or stop sharing on the Sharing page before you start a new map."}{shared || pausedHere || clearedHere ? " The other adults keep their copy." : ""}</p>
        <div className={styles.row}>
          {(shared || pausedHere || clearedHere) && <button type="button" className={`button button-primary ${styles.button}`} onClick={() => { void clear(false); }}>{pausedHere ? "Leave the household on this browser" : "Stop sharing on this browser"}</button>}
          <a className={`button button-secondary ${styles.button}`} href="/library/household/sharing">Open Sharing</a>
        </div>
      </section>
      : <div className={styles.root} aria-busy={!ready || !loaded}>
        {ready && loaded && <FirstPhoneStart schema={schema} today={todayLocal()} onDone={start} />}
        <FirstRun today={todayLocal()} onDone={start} />
      </div>}
    <p role="status" aria-live="polite" className={styles.small}>
      {cleared ?? (message !== "Saved in this browser only." ? message
        : clearedHere ? "Saved here only: sharing is paused on this browser because the plan was being cleared."
        : shared ? "Saved here. While sharing works, it’s sent to the shared plan."
        : pausedHere ? "Saved in this browser. Sharing is paused, but this browser is still in a shared household: if sharing comes back on, this change is sent to the other adults. Leave first if you don’t want that."
        : unknownHere ? "Saved in this browser. We can’t confirm yet whether this browser shares the household plan, so this change may be sent to the other adults."
        : message)}
    </p>
    {unlisted && <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => { void retry(); }}>Try again to take this browser off the list</button>}
  </div>;
}

/** What stopping did, each part said separately and never claimed when it didn't happen (as on the Sharing page). */
function stopReport(result: StopResult, clearPlan: boolean): string {
  const keys = result.local === "done" ? "This browser stopped sharing: its keys are deleted, so it can’t read or send anything new."
    : result.local === "unconfirmed" ? "This tab’s sharing keys are deleted, but browser storage couldn’t tell your other KeepWise tabs, so one that is joining or recovering could still save new keys. Close every other KeepWise tab, then open Sharing and use Stop sharing again."
    : "This browser’s keys couldn’t be deleted, perhaps because another KeepWise tab is open, so it still holds them. Close other KeepWise tabs, then open Sharing and use Stop sharing again.";
  const plan = !clearPlan ? "The plan stays in this browser." : result.plan === "cleared" ? "The plan is removed from this browser."
    : result.local === "done" ? "The plan couldn’t be removed from this browser: use “Clear saved household choices” below." : "The plan was kept in this browser.";
  const list = result.server === "done" ? "This browser is off the household list, so other adults may see it leave straight away."
    : result.server === "failed" ? "We couldn’t confirm that this browser is off the household list (the request failed or its answer was lost), so other adults may still see it listed until you try again or they remove it."
    : result.server === "unknown" ? "This browser’s sharing record couldn’t be read, so we couldn’t ask for it to be taken off the household list. If it was in a household, other adults may still see it listed until one of them removes it."
    : "";
  const tabs = result.othersTold === false && result.local !== "unconfirmed" ? "Browser storage couldn’t record the stop for other KeepWise tabs: close any other KeepWise tabs now, in case one of them is joining or recovering." : "";
  return `${keys} ${tabs} ${plan} ${list} Other adults’ copies of the plan stay.`.replace(/ +/g, " ");
}
