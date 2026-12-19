"use client";
import NextLink from "next/link";
import React from "react";
import type { PlannedAction } from "../../lib/household/plan";
import { markDone, type HouseholdMap } from "../../lib/household/state";
import { formatDay } from "./parts";
import { usePageFlags, useViewer } from "./viewer";
import styles from "./household.module.css";

export const withdrawn = (action: PlannedAction) => action.correction?.action === "withdrawn";
type Props = { map: HouseholdMap; action: PlannedAction; today: string };

/** Shared by the weekly cards, check-in, whole plan and printout. */
export function ActionState({ map, action, today }: Props) {
  const { me, label } = useViewer(map);
  const { shared, pausedHere, unknownHere, clearedHere, corrections } = usePageFlags();
  const owner = map.people.find(p => p.id === action.owner);
  const local = !shared && !pausedHere && !unknownHere && !clearedHere;
  const by = owner ? (me(owner) ? "you" : label(owner)) : local ? "you" : null;
  const again = action.status === "recheck" || action.status === "updated" || !!action.mapChange;
  const c = action.correction;
  const since = c && action.doneOn && action.doneOn < c.fixedOn;
  const practice = action.key.startsWith("practised:");
  return <span style={{ display: "block" }}>
    {practice && <strong>{label(map.people.find(p => p.id === action.people[0])!)} · </strong>}
    {action.status === "done" ? (by ? `Marked complete by ${by}` : "Marked complete on the shared plan") : "Still to check"}
    {action.answer && " · Not answered yet"}
    {again && <span style={{ display: "block" }}>
      <strong>Why we&apos;re asking again</strong>{" "}
      {action.swapped && `You changed this phone on ${formatDay(action.swapped)}. Check it again on the new one.`}
      {action.mapChange && action.doneOn && <>
        {action.swapped && " "}{action.mapChange}
        <span className={styles.small} style={{ display: "block" }}>Last marked complete{local ? " by you" : ""} on {formatDay(action.doneOn)}</span>
      </>}
      {action.status === "recheck" && !action.mapChange && `It has been ${Math.floor((Date.parse(today) - Date.parse(action.doneOn!)) / (30 * 86400000))} months since the last check.`}
      {action.status === "updated" && !action.swapped && !c && "The guidance has changed since the last check."}
    </span>}
    {c && <span style={{ display: "block" }}>
      <strong>{withdrawn(action)
        ? since ? "Since you did this, we withdrew the guide" : "We withdrew the guide for this"
        : "Since you did this, we corrected the guide"}</strong> ({formatDay(c.fixedOn)}): {c.what}
      {withdrawn(action) && " Don’t follow the old guide."}
      {corrections && <>{" "}<NextLink href="/trust/corrections">See every correction<span className="visually-hidden"> (to {action.title})</span></NextLink></>}
    </span>}
  </span>;
}

export function CompleteButton({ map, action, today, save, secondary }: Props & {
  save: (next: HouseholdMap) => unknown; secondary?: boolean;
}) {
  if (action.answer || withdrawn(action) || action.status === "done") return null;
  return <button type="button" className={`button ${secondary ? "button-secondary" : "button-primary"} ${styles.button}`}
    onClick={() => save(markDone(map, action.key, action.v, today))}>
    {action.key.startsWith("bedtime:") ? "I checked Downtime on the phone"
      : action.key.startsWith("practised:") ? "We practised together" : "Mark done"}
  </button>;
}
