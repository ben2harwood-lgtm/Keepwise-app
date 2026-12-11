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
import { MARKS_SLICE, SLICE, joinHousehold, readHouseholdMap, readHouseholdMarks, type HouseholdMap } from "../../lib/household/state";
import { storeHousehold } from "../../lib/household/store";
import { retryLeave, stopSharing } from "../../lib/sync/client";
import { useSharingHere } from "../../lib/sync/viewer";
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
  const [cleared, setCleared] = useState<string | null>(null);
  // A browser that stopped sharing but couldn't tell the household (offline): its id, to try again.
  const [unlisted, setUnlisted] = useState<string | null>(null);
  const slices = state.version === 2 ? state.slices : {};
  const stored = slices[SLICE] === undefined ? null : readHouseholdMap(slices[SLICE]);
  const map = stored && joinHousehold(stored, slices[MARKS_SLICE] === undefined ? null : readHouseholdMarks(slices[MARKS_SLICE]));

  /** Store a new map, dropping marks for actions that no longer apply. Returns true once saved. */
  function save(next: HouseholdMap | null): boolean {
    setCleared(null);
    return update((member) => {
      if (member.version !== 2) return member;
      const slices = storeHousehold(member.slices, next);
      return { ...member, slices };
    });
  }

  /**
   * Clear the map from this browser. While it shares the plan, clearing alone would be undone by the next sync,
   * so sharing stops on this browser first (the other adults keep their copy) and the plan is cleared with it.
   */
  async function clear(clearPlan = true): Promise<void> {
    // Paused, or not confirmed either way: clearing alone would let a replacement map overwrite everyone's plan on
    // resume, and leaving here would be seen by the other adults without having been offered. Nothing is changed:
    // the adult leaves first, from Sharing or the account page, where what happens is shown step by step.
    if (pausedHere || unknownHere) {
      setCleared(pausedHere
        ? "Nothing was cleared. This browser is still in a shared household (sharing is paused). Leave first from Sharing or “Leave shared households” on your account page, then clear the map."
        : "Nothing was cleared. We couldn’t confirm whether this browser shares the household plan. Reload and try again, or stop sharing on the Sharing page first.");
      return;
    }
    if (!shared) { save(null); return; }
    const result = await stopSharing(schema, false, clearPlan);
    if (result.local !== "done") {
      setCleared(result.server === "done"
        ? "Nothing was cleared. This browser was taken off the household list, but its sharing keys couldn’t be deleted, perhaps because another KeepWise tab is open. Close other KeepWise tabs, then open Sharing and use Stop sharing."
        : "Nothing was cleared, and this browser still shares the plan: its keys couldn’t be deleted and the household list couldn’t be reached, so it may still read and send changes. Close other KeepWise tabs, then open Sharing and use Stop sharing, or use “Leave shared households” on your account page.");
      return;
    }
    const what = result.plan === "cleared" ? "Cleared from this browser, and this browser stopped sharing the plan." : "This browser stopped sharing the plan.";
    if (result.server === "done") { setUnlisted(null); setCleared(`${what} Other adults keep their copy.`); return; }
    // Said plainly, as on the Sharing page: the keys are gone, but the household list still shows this browser.
    setUnlisted(result.device ?? null);
    setCleared(`${what} It can’t read anything new, but the household list couldn’t be reached, so other adults still see this browser listed until you try again or they remove it.`);
  }
  async function retry(): Promise<void> {
    if (!unlisted) return;
    if (await retryLeave(unlisted, false) === "done") { setUnlisted(null); setCleared("Done. This browser is off the household list."); }
    else setCleared("Still couldn’t reach the household list. Try again when you’re online, or ask another adult to remove this browser.");
  }

  return <div className={styles.root} data-household>
    {/* Until this browser's record is read, the first question shows (most visitors start there), so the page
        paints its main content at once (LCP) and nothing below moves when it loads (CLS). */}
    {ready && map ? <ViewerProvider viewer={viewer} flags={{ syncOn, shared, pausedHere, unknownHere, corrections }}>
      <MapHome map={map} today={todayLocal()} justMade={justMade} save={save} clear={clear} />
    </ViewerProvider>
      : ready && (shared || pausedHere || (unknownHere && loaded)) ? <section className={styles.glass} aria-labelledby="cleared-here">
        {/* Never the first questions while this browser still shares: a new map would be merged over everyone's. */}
        <h2 id="cleared-here" className={styles.h2}>{shared || pausedHere ? "The plan was cleared in this browser" : "Can’t start a map yet"}</h2>
        <p>{shared ? "This browser still shares the household plan, so nothing is sent or brought back until you choose."
          : pausedHere ? "Sharing is paused, but this browser is still in a shared household. Leave first, from Sharing or “Leave shared households” on your account page, before you start a new map, or it would replace everyone’s plan if sharing comes back on."
          : "We couldn’t check whether this browser shares the household plan. Reload to try again, or stop sharing on the Sharing page before you start a new map."}{shared || pausedHere ? " The other adults keep their copy." : ""}</p>
        <div className={styles.row}>
          {shared && <button type="button" className={`button button-primary ${styles.button}`} onClick={() => { void clear(false); }}>Stop sharing on this browser</button>}
          <a className={`button button-secondary ${styles.button}`} href="/library/household/sharing">Open Sharing</a>
        </div>
      </section>
      : <div aria-busy={!ready || !loaded}>
        <FirstRun today={todayLocal()} onDone={(made) => { if (ready && loaded && !shared && !pausedHere && !unknownHere && save(made)) setJustMade(true); }} />
      </div>}
    <p role="status" aria-live="polite" className={styles.small}>
      {cleared ?? (message !== "Saved in this browser only." ? message
        : shared ? "Saved. Sharing is on, so it’s sent to the shared plan."
        : pausedHere ? "Saved in this browser. Sharing is paused, but this browser is still in a shared household: if sharing comes back on, this change is sent to the other adults. Leave first if you don’t want that."
        : unknownHere ? "Saved in this browser. We can’t confirm yet whether this browser shares the household plan, so this change may be sent to the other adults."
        : message)}
    </p>
    {unlisted && <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => { void retry(); }}>Try again to take this browser off the list</button>}
  </div>;
}
