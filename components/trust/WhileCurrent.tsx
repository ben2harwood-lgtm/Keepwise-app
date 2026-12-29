"use client";
import React from "react";
import { useCheckState } from "./still-current";

/**
 * A per-guide check date: the guide page's own line, the member pages' recent checks and next review, and the
 * /trust/freshness list. It starts hidden, as the footer date does, and shows only once the reader's browser has
 * confirmed the check is current (useCheckState), so a page read without JavaScript, or one whose script failed,
 * never shows a date that may since have run out (Astra roll-101 Q01 J01-2, Q02 J01-1). Until then it shows
 * `pending` (nothing, or neutral words); once overdue, `fallback` (nothing, or the words the rule gives an overdue
 * check). It is looked at again when the check runs out and when the reader comes back to the page.
 */
export function WhileCurrent({ on, dueOn, pending = null, fallback = null, children }: {
  on: string;
  dueOn: string;
  pending?: React.ReactNode;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}) {
  const state = useCheckState(on, dueOn);
  return <>{state === "current" ? children : state === "overdue" ? fallback : pending}</>;
}
