"use client";

import React, { useMemo } from "react";
import { sliceReaders } from "../../features/_shell/generated-state";
import { todayLocal } from "../../lib/first-phone/progress";
import { allActions, buildPlan, checkInState } from "../../lib/household/plan";
import { MARKS_SLICE, SLICE, joinHousehold, readHouseholdMap, readHouseholdMarks, viewerStands } from "../../lib/household/state";
import { useMember } from "../../lib/member/browser";
import type { MemberSchema } from "../../lib/member/types";
import { useSharingHere } from "../../lib/sync/viewer";
import { formatDay } from "../household/parts";

export function NextHouseholdTask({ baseSchema, sharingEnabled }: { baseSchema: MemberSchema; sharingEnabled: boolean }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready, message } = useMember(schema);
  const here = useSharingHere(sharingEnabled);
  const openPlan = <p><a href="/library/household">Open your household plan</a></p>;
  if (!ready || message || state.version !== 2 || !here.loaded || here.unknown || here.starting ||
      here.waiting || here.unchosen || here.cleared) return openPlan;

  const { slices } = state;
  if (slices[SLICE] === undefined && !here.shared) {
    return <p><a href="/library/household">Make your household map</a> to see your next task.</p>;
  }
  const stored = readHouseholdMap(slices[SLICE]);
  const marks = readHouseholdMarks(slices[MARKS_SLICE]);
  if (!stored || !viewerStands(stored, here.viewer) || (slices[MARKS_SLICE] !== undefined && !marks)) return openPlan;

  const map = joinHousehold(stored, marks);
  const today = todayLocal();
  const plan = buildPlan(map, today, allActions(map, here.viewer));
  const checkIn = checkInState(map, today);
  const first = plan.thisWeek[0];
  // A due check-in takes priority. With a clear week, compare the next check-in,
  // set-asides and reviews, including reviews beyond the plan’s 30-day preview.
  let next = { title: "Family check-in", day: checkIn.dueOn, section: "check-in" };
  if (first && !checkIn.due) {
    next = { title: first.title, day: first.status === "recheck" ? first.reviewOn ?? "" : "", section: "this-week" };
  } else if (!first) {
    for (const action of plan.actions) {
      const day = action.laterUntil ?? action.reviewOn;
      if (day && day < next.day) next = { title: action.title, day, section: "whole-plan" };
    }
  }

  return (
    <>
      <h3>Next household task</h3>
      <p>
        <a href={`/library/household#${next.section}`}>{next.title}</a><br />
        {next.day
          ? <>{next.day < today ? "Overdue since" : "Due on"} <time dateTime={next.day}>{formatDay(next.day)}</time></>
          : "Due this week"}
      </p>
    </>
  );
}
