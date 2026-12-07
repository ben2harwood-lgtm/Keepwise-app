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
import { MARKS_SLICE, SLICE, joinHousehold, prune, readHouseholdMap, readHouseholdMarks, splitHousehold, type HouseholdMap } from "../../lib/household/state";
import { FirstRun } from "./FirstRun";
import { MapHome } from "./MapHome";
import styles from "./household.module.css";

export function HouseholdApp({ baseSchema }: { baseSchema: MemberSchema }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready, message, update } = useMember(schema);
  const [justMade, setJustMade] = useState(false);
  const slices = state.version === 2 ? state.slices : {};
  const stored = slices[SLICE] === undefined ? null : readHouseholdMap(slices[SLICE]);
  const map = stored && joinHousehold(stored, slices[MARKS_SLICE] === undefined ? null : readHouseholdMarks(slices[MARKS_SLICE]));

  /** Store a new map, dropping marks for actions that no longer apply. Returns true once saved. */
  function save(next: HouseholdMap | null): boolean {
    return update((member) => {
      if (member.version !== 2) return member;
      const slices = { ...member.slices };
      if (next) {
        const [map, marks] = splitHousehold(prune(next, new Set(allActions(next).map(({ key }) => key))));
        slices[SLICE] = map;
        if (Object.keys(marks.marks).length) slices[MARKS_SLICE] = marks; else delete slices[MARKS_SLICE];
      } else {
        delete slices[SLICE];
        delete slices[MARKS_SLICE];
      }
      return { ...member, slices };
    });
  }

  return <div className={styles.root} data-household>
    {!ready ? <>
      {/* Hold the first question's space while this browser's record loads, so nothing below jumps (CLS). */}
      <p className="visually-hidden" role="status">Loading your household from this browser…</p>
      <div aria-hidden="true" style={{ visibility: "hidden" }}>
        <FirstRun today={todayLocal()} onDone={() => undefined} />
      </div>
    </>
      : map ? <MapHome map={map} today={todayLocal()} justMade={justMade} save={save} />
        : <FirstRun today={todayLocal()} onDone={(made) => { if (save(made)) setJustMade(true); }} />}
    <p role="status" aria-live="polite" className={styles.small}>{message}</p>
  </div>;
}
