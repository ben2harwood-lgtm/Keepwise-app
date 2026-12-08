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
import { stopSharing } from "../../lib/sync/client";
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
  const { shared, viewer } = useSharingHere(syncOn);
  const [cleared, setCleared] = useState<string | null>(null);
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
  async function clear(): Promise<void> {
    if (!shared) { save(null); return; }
    const result = await stopSharing(schema, false, true);
    setCleared(result.local === "done" && result.plan === "cleared"
      ? `Cleared from this browser, and this browser stopped sharing the plan.${result.server === "done" ? "" : " The household will see it leave next time this browser is online."} Other adults keep their copy.`
      : "Couldn’t clear everything. Open Sharing and use Stop sharing, with “also remove the household plan from this browser”.");
  }

  return <div className={styles.root} data-household>
    {/* Until this browser's record is read, the first question shows (most visitors start there), so the page
        paints its main content at once (LCP) and nothing below moves when it loads (CLS). */}
    {ready && map ? <ViewerProvider viewer={viewer} flags={{ syncOn, shared, corrections }}>
      <MapHome map={map} today={todayLocal()} justMade={justMade} save={save} clear={clear} />
    </ViewerProvider>
      : <div aria-busy={!ready}>
        <FirstRun today={todayLocal()} onDone={(made) => { if (ready && save(made)) setJustMade(true); }} />
      </div>}
    <p role="status" aria-live="polite" className={styles.small}>
      {cleared ?? (shared && message === "Saved in this browser only." ? "Saved. Sharing is on, so it’s sent to the shared plan." : message)}
    </p>
  </div>;
}
