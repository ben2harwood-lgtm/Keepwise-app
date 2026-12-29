"use client";
import React from "react";
import { useStillCurrent } from "./still-current";

/**
 * A per-guide check date on a page rendered when asked for: the guide page's own line, the member pages' recent
 * checks and the /trust/freshness list. It is current when sent, but a tab left open or a page brought back from
 * history could still show it after the check runs out. In the browser it is looked at again then (useStillCurrent)
 * and swapped for `fallback` once overdue: nothing, or the words the rule gives an overdue check (Astra roll-65 Q01
 * and Q02, J01-2, and their review).
 */
export function WhileCurrent({ on, dueOn, fallback = null, children }: { on: string; dueOn: string; fallback?: React.ReactNode; children: React.ReactNode }) {
  return <>{useStillCurrent(on, dueOn, true) ? children : fallback}</>;
}
