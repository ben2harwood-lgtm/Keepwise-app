"use client";
/**
 * KW-RECHECK: this browser's re-check record (lib/recheck/schedule.ts), kept on the device only. Written only when the
 * adult presses "Done for this year", "Stop these reminders" or "Turn them back on"; removed when the household is cleared from this browser.
 */
import { readRecheckRecord, type RecheckRecord } from "./schedule";

export const RECHECK_KEY = "keepwise:yearly-recheck:v1";

export function loadRecheck(): RecheckRecord | null {
  try {
    const raw = window.localStorage.getItem(RECHECK_KEY);
    return raw === null ? null : readRecheckRecord(JSON.parse(raw));
  } catch { return null; }
}

export function saveRecheck(record: RecheckRecord | null): boolean {
  try {
    if (record === null) window.localStorage.removeItem(RECHECK_KEY);
    else window.localStorage.setItem(RECHECK_KEY, JSON.stringify(record));
    return true;
  } catch { return false; }
}
