"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";

/** Whether a check dated `on`, due again on `dueOn`, is still current on `today` (all YYYY-MM-DD). */
export function stillCurrent(on: string, dueOn: string, today: string): boolean {
  return on <= today && today <= dueOn;
}

/**
 * The footer's "Sources checked [date]" (lib/trust/check-rule.ts). The footer is on pages built ahead of time, which
 * can't know when a check goes overdue, so the date is drawn in the reader's browser and only while the check is
 * current there. Without JavaScript, or once overdue, nothing shows (fails closed).
 */
export function FooterCheckDate({ on, dueOn, label }: { on: string; dueOn: string; label: string }) {
  const [current, setCurrent] = useState(false);
  useEffect(() => setCurrent(stillCurrent(on, dueOn, new Date().toISOString().slice(0, 10))), [on, dueOn]);
  if (!current) return null;
  return <> · <Link href="/trust/freshness">Sources checked <time dateTime={on}>{label}</time></Link></>;
}
