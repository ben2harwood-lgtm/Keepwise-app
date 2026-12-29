"use client";
import React from "react";
import Link from "next/link";
import { stillCurrent, useCheckState } from "./still-current";

export { stillCurrent };

/**
 * The footer's "Sources checked [date]" (lib/trust/check-rule.ts). The footer is on pages built ahead of time, which
 * can't know when a check goes overdue, so the date is drawn in the reader's browser and only while the check is
 * current there. It is looked at again when the check runs out and when the reader comes back to an open tab or a
 * page from history (useCheckState). Without JavaScript, or once overdue, nothing shows (fails closed).
 */
export function FooterCheckDate({ on, dueOn, label }: { on: string; dueOn: string; label: string }) {
  if (useCheckState(on, dueOn) !== "current") return null;
  return <> · <Link href="/trust/freshness">Sources checked <time dateTime={on}>{label}</time></Link></>;
}
