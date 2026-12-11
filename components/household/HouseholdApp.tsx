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
import { markClearedHere, retryLeave, stopSharing, type StopResult } from "../../lib/sync/client";
import { useSharingHere } from "../../lib/sync/viewer";
import { FirstRun } from "./FirstRun";
import { ViewerProvider } from "./viewer";
import { MapHome } from "./MapHome";
import styles from "./household.module.css";

export function HouseholdApp({ baseSchema, syncOn = false, corrections = false }: { baseSchema: MemberSchema; syncOn?: boolean; corrections?: boolean }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready, message, update } = useMember(schema);
  const [justMade, setJustMade] = useState(false);
  // With household sharing on, whether this browser shares and which person on the map its adult is (null: "you").
  // "checking" and "unknown" are never treated as private: no local-only promise, no refill, no plain clear.
  const { state: sharing, shared, viewer, loaded } = useSharingHere(syncOn);
  const [cleared, setCleared] = useState<string | null>(null);
  // A browser that stopped sharing but couldn't tell the household (offline): its id, to try again.
  const [unlisted, setUnlisted] = useState<string | null>(null);
  const slices = state.version === 2 ? state.slices : {};
  const stored = slices[SLICE] === undefined ? null : readHouseholdMap(slices[SLICE]);
  const map = stored && joinHousehold(stored, slices[MARKS_SLICE] === undefined ? null : readHouseholdMarks(slices[MARKS_SLICE]));

  /** Store a new map, dropping marks for actions that no longer apply. Returns true once saved. */
  function save(next: HouseholdMap | null): boolean {
    // Not until it's known whether this browser shares: an edit then could be sent where it was meant to stay here.
    if (sharing === "checking" || sharing === "unknown") {
      setCleared(sharing === "checking" ? "One moment: checking whether this browser shares the plan. Nothing was changed."
        : "Couldn’t check whether this browser shares the plan, so nothing was changed. Reload the page, or open Sharing.");
      return false;
    }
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
    if (sharing === "checking" || sharing === "unknown") {
      setCleared("Couldn’t check whether this browser shares the plan, so nothing was cleared. Try again, or open the Sharing page.");
      return;
    }
    if (sharing === "private") {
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

  return <div className={styles.root} data-household>
    {/* Until this browser's record is read, the first question shows (most visitors start there), so the page
        paints its main content at once (LCP) and nothing below moves when it loads (CLS). */}
    {ready && map ? <ViewerProvider viewer={viewer} flags={{ syncOn, shared, sharing, corrections }}>
      <MapHome map={map} today={todayLocal()} justMade={justMade} save={save} clear={clear} />
    </ViewerProvider>
      : ready && sharing === "unknown" ? <section className={styles.glass} aria-labelledby="sharing-unknown">
        <h2 id="sharing-unknown" className={styles.h2}>Couldn’t check sharing on this browser</h2>
        <p>This browser may share a household plan, so a new map can’t be made here until that’s known. Reload the page, or open Sharing.</p>
        <a className={`button button-secondary ${styles.button}`} href="/library/household/sharing">Open Sharing</a>
      </section>
      : ready && (shared || sharing === "paused") ? <section className={styles.glass} aria-labelledby="cleared-here">
        {/* Never the first questions while this browser still shares: a new map would be merged over everyone's. */}
        <h2 id="cleared-here" className={styles.h2}>The plan was cleared in this browser</h2>
        <p>This browser is still set up to share the household plan, so nothing is sent or brought back until you choose. The other adults keep their copy.</p>
        <p style={{ marginBottom: 0 }}>If you stop sharing on this browser:</p>
        <ul className={styles.steps}>
          <li>Its keys are deleted first, so it can’t read or send anything new.</li>
          <li>No one is emailed, but the other adults will see this browser leave the household list the next time their screen checks, which can be straight away.</li>
          <li>The shared plan, its history and other adults’ copies stay.</li>
        </ul>
        <div className={styles.row}>
          <button type="button" className={`button button-primary ${styles.button}`} onClick={() => { void clear(false); }}>Stop sharing on this browser</button>
          <a className={`button button-secondary ${styles.button}`} href="/library/household/sharing">Open Sharing</a>
        </div>
      </section>
      : <div aria-busy={!ready || !loaded}>
        <FirstRun today={todayLocal()} onDone={(made) => { if (ready && loaded && sharing === "private" && save(made)) setJustMade(true); }} />
      </div>}
    <p role="status" aria-live="polite" className={styles.small}>
      {cleared ?? (sharing !== "private" && message === "Saved in this browser only."
        ? shared ? "Saved here. While sharing works, it’s sent to the shared plan." : sharing === "paused" ? "Saved here only: sharing is paused on this browser." : "Saved here." : message)}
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
