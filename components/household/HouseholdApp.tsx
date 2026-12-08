"use client";
/**
 * The member home for the household: the first-run questions, then the map and this week's plan.
 * Everything is kept in this browser through the member record (lib/member/browser.ts). Nothing is sent anywhere.
 */
import React, { useMemo, useState } from "react";
import { sliceReaders } from "../../features/_shell/generated-state";
import { todayLocal } from "../../lib/first-phone/progress";
import { useMember } from "../../lib/member/browser";
import type { MemberSchema } from "../../lib/member/types";
import { MARKS_SLICE, SLICE, joinHousehold, readHouseholdMap, readHouseholdMarks, type HouseholdMap } from "../../lib/household/state";
import { storeHousehold } from "../../lib/household/store";
import { useViewer as useSyncViewer } from "../../lib/sync/viewer";
import { FirstRun } from "./FirstRun";
import { ViewerProvider } from "./viewer";
import { MapHome } from "./MapHome";
import styles from "./household.module.css";

export function HouseholdApp({ baseSchema }: { baseSchema: MemberSchema }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready, message, update } = useMember(schema);
  const [justMade, setJustMade] = useState(false);
  // With household sharing on, which person on the map this browser's adult is (null: the "you" entry).
  const viewer = useSyncViewer();
  const slices = state.version === 2 ? state.slices : {};
  const stored = slices[SLICE] === undefined ? null : readHouseholdMap(slices[SLICE]);
  const map = stored && joinHousehold(stored, slices[MARKS_SLICE] === undefined ? null : readHouseholdMarks(slices[MARKS_SLICE]));

  /** Store a new map, dropping marks for actions that no longer apply. Returns true once saved. */
  function save(next: HouseholdMap | null): boolean {
    return update((member) => {
      if (member.version !== 2) return member;
      const slices = storeHousehold(member.slices, next);
      return { ...member, slices };
    });
  }

  return <div className={styles.root} data-household>
    {/* Until this browser's record is read, the first question shows (most visitors start there), so the page
        paints its main content at once (LCP) and nothing below moves when it loads (CLS). */}
    {ready && map ? <ViewerProvider viewer={viewer}><MapHome map={map} today={todayLocal()} justMade={justMade} save={save} /></ViewerProvider>
      : <div aria-busy={!ready}>
        <FirstRun today={todayLocal()} onDone={(made) => { if (ready && save(made)) setJustMade(true); }} />
      </div>}
    <p role="status" aria-live="polite" className={styles.small}>{message}</p>
  </div>;
}
