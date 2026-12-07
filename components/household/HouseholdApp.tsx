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
import { allActions } from "../../lib/household/plan";
import { SLICE, prune, readHouseholdMap, type HouseholdMap } from "../../lib/household/state";
import { FirstRun } from "./FirstRun";
import { MapHome } from "./MapHome";
import styles from "./household.module.css";

export function HouseholdApp({ baseSchema }: { baseSchema: MemberSchema }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready, message, update } = useMember(schema);
  const [justMade, setJustMade] = useState(false);
  const stored = state.version === 2 ? state.slices[SLICE] : undefined;
  const map = stored === undefined ? null : readHouseholdMap(stored);

  /** Store a new map, dropping marks for actions that no longer apply. Returns true once saved. */
  function save(next: HouseholdMap | null): boolean {
    return update((member) => {
      if (member.version !== 2) return member;
      const slices = { ...member.slices };
      if (next) slices[SLICE] = prune(next, new Set(allActions(next).map(({ key }) => key)));
      else delete slices[SLICE];
      return { ...member, slices };
    });
  }

  return <div className={styles.root} data-household>
    {!ready ? <p className={styles.muted}>Loading your household from this browser…</p>
      : map ? <MapHome map={map} today={todayLocal()} justMade={justMade} save={save} />
        : <FirstRun today={todayLocal()} onDone={(made) => { if (save(made)) setJustMade(true); }} />}
    <p role="status" aria-live="polite" className={styles.small}>{message}</p>
  </div>;
}
