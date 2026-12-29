"use client";
/**
 * Plan reminders (Astra A08 J06-4 to J06-13). Off unless the adult turns them on (components/household/PlanReminders.tsx),
 * and never offered while the switch is off (lib/household/reminders-open.ts). Nothing here sends the plan anywhere.
 *
 * What is kept, and only after the adult turns reminders on:
 * - REMINDERS_KEY: that this adult turned them on here, and the day. Reminders turn off by themselves a year later.
 * - PLAN_HERE_KEY: "1", beside saved choices. Safari's storage rule removes it with them; a deliberate clear doesn't,
 *   so saved choices gone while it is still here were cleared on purpose: the cookie goes, then the marker (J06-7).
 * - BACKUP_AT_KEY: the day a backup was last prepared here, for this adult only.
 * - the kw_plan_kept cookie (lib/household/plan-kept-cookie.ts), once there are saved choices.
 * Turning reminders off, Clear everything, signing out here and another adult signing in remove them all (J06-8).
 * The marker goes only once the cookie has gone, so a cookie that couldn't be removed is never later read as a wipe.
 *
 * Every write happens with the household lock held (lib/household/lock.ts), as one synchronous step with its checks:
 * the callers below whose names end in Held must only be called inside withHouseholdLock.
 */
import { currentAccount } from "./browser-privacy";
import { isStoreApp } from "../store-app";
import { remindersAvailable } from "./reminders-open";

export const REMINDERS_KEY = "keepwise:plan-reminders:v1";
export const PLAN_HERE_KEY = "keepwise:plan-here:v1";
/** When this adult last prepared a backup in this browser. Owner-bound, so another adult never sees it. */
export const BACKUP_AT_KEY = "keepwise:backup-at:v1";
export const REMINDER_KEYS = [REMINDERS_KEY, PLAN_HERE_KEY, BACKUP_AT_KEY] as const;
/** Sent in this window when reminders or the backup date change: the storage event reaches only other windows (J06-9). */
export const REMINDERS_EVENT = "keepwise:plan-reminders";
/** How long reminders stay on, and the longest any of their records lasts. */
export const REMINDER_DAYS = 365;
const DAY_MS = 86_400_000;

type Owned = { owner: string; on: string };
function owner(): string | null {
  try { return currentAccount().owner; } catch { return null; }
}
/** The on record or the backup date, each read by its own name. */
function readOwned(which: "on" | "backup"): Owned | null {
  try {
    const stored = which === "on" ? window.localStorage.getItem(REMINDERS_KEY) : window.localStorage.getItem(BACKUP_AT_KEY);
    const value = JSON.parse(stored ?? "null") as Partial<Owned> | null;
    // A day more than one day ahead (a clock set wrong, or an edited record) is no day at all: otherwise the record
    // would never lapse. Unreadable records count as leftovers and are removed.
    const day = typeof value?.on === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.on) ? Date.parse(value.on + "T00:00:00Z") : NaN;
    return typeof value?.owner === "string" && Number.isFinite(day) && day <= Date.now() + DAY_MS ? value as Owned : null;
  } catch { return null; }
}
const ends = (on: string) => Date.parse(on + "T00:00:00Z") + REMINDER_DAYS * DAY_MS;
const lapsed = (on: string, now = Date.now()) => ends(on) <= now;

/** Whether this adult turned reminders on in this browser less than a year ago. */
export function remindersOn(who: string | null = owner()): boolean {
  if (!remindersAvailable() || !who) return false;
  const record = readOwned("on");
  return !!record && record.owner === who && !lapsed(record.on);
}
/** The reminder records as they stand, so Clear everything can tell they changed after it asked (Astra roll-96 Q06 J01-5). */
export function reminderRevision(): string {
  try { return JSON.stringify([window.localStorage.getItem(REMINDERS_KEY), window.localStorage.getItem(BACKUP_AT_KEY)]); } catch { return "unreadable"; }
}
/** Anything reminders keep here, for whoever kept it. */
export function reminderRecords(): boolean {
  try { return offRecords() || window.localStorage.getItem(PLAN_HERE_KEY) !== null; } catch { return false; }
}
/** The on record or a backup date, whoever kept them: leftovers once reminders are off for this adult. Not the marker. */
export function offRecords(): boolean {
  try { return window.localStorage.getItem(REMINDERS_KEY) !== null || window.localStorage.getItem(BACKUP_AT_KEY) !== null; } catch { return false; }
}
/** Seconds the cookie may last: never past the end of the year the adult turned reminders on for. */
export function cookieSeconds(now = Date.now()): number {
  const record = readOwned("on");
  return record ? Math.max(0, Math.floor((ends(record.on) - now) / 1000)) : 0;
}

/** The adult pressed Turn on. Held. `saved`: whether there are saved choices now, read in the same step. */
export function turnOnHeld(who: string, today: string, saved: boolean): boolean {
  if (!remindersAvailable() || !who || owner() !== who) return false;
  window.localStorage.setItem(REMINDERS_KEY, JSON.stringify({ owner: who, on: today } satisfies Owned));
  // Both or neither: a full storage that takes the first write but not the marker leaves reminders off, as the adult is
  // told (Astra roll-96 Q05 J01-5).
  if (saved) {
    try { window.localStorage.setItem(PLAN_HERE_KEY, "1"); }
    catch (error) { window.localStorage.removeItem(REMINDERS_KEY); throw error; }
  }
  return true;
}
/** Turned off, cleared or lapsed. Held. The marker stays until the cookie is known to be gone. True if anything was here. */
export function dropRecordsHeld(): boolean {
  const had = reminderRecords();
  window.localStorage.removeItem(REMINDERS_KEY);
  window.localStorage.removeItem(BACKUP_AT_KEY);
  return had;
}
/** Held: the cookie has gone, so the marker can go, unless reminders were turned on again meanwhile. */
export function dropMarkerHeld(who: string | null, saved: boolean | null): void {
  if (remindersOn(who) && saved === true) return;
  window.localStorage.removeItem(PLAN_HERE_KEY);
}
/** Held: saved choices are here and reminders are on. */
export function notePlanHereHeld(who: string): void {
  if (remindersOn(who)) window.localStorage.setItem(PLAN_HERE_KEY, "1");
}
export function planHereNoted(): boolean {
  try { return window.localStorage.getItem(PLAN_HERE_KEY) !== null; } catch { return true; }
}

/** The day this adult last prepared a backup here, as YYYY-MM-DD, while reminders are on. */
export function lastBackup(who: string | null = owner()): string | null {
  if (!remindersOn(who)) return null;
  const record = readOwned("backup");
  return record?.owner === who && !lapsed(record.on) ? record.on : null;
}
/**
 * Held. `who` is the adult who started the download, checked again now (J06-9): a download finished after another
 * adult signed in, or after reminders were turned off, records nothing. Never written before reminders are on (J06-5).
 */
export function recordBackupHeld(on: string, who: string | null): boolean {
  if (!who || owner() !== who || !remindersOn(who)) return false;
  window.localStorage.setItem(BACKUP_AT_KEY, JSON.stringify({ owner: who, on } satisfies Owned));
  return true;
}
export function notifyReminders(): void {
  try { window.dispatchEvent(new Event(REMINDERS_EVENT)); } catch { /* No window to tell. */ }
}

/** The cookie as this tab knows it: what the server said when the page opened, then what this tab has done since. */
let cookie: { owner: string; set: boolean } | null = null;
export function cookieHere(): boolean {
  const who = owner();
  if (!who) return false;
  if (cookie?.owner === who) return cookie.set;
  try { return currentAccount().kept === true; } catch { return false; }
}
/**
 * Set or renew the cookie for what is left of the year. mark is the server action markPlanKept. If reminders were turned off while the
 * answer was on its way, forget takes the cookie away again (Astra roll-102 Q08 W2.1).
 */
export async function setCookie(mark: (seconds: number) => Promise<boolean>, pressed = false, forget?: () => Promise<boolean | void>): Promise<boolean> {
  const who = owner();
  const seconds = cookieSeconds();
  if (!who || seconds <= 0 || !remindersOn(who)) return false;
  // A refusal (no server key in a preview, offline, signed out) is quiet, and not asked again from this tab for a while,
  // so a missing key never turns every saved change into another request.
  if (!pressed && Date.now() < refusedUntil) return false;
  let done = false;
  try { done = await mark(seconds) === true; } catch { /* Not set. */ }
  if (done && owner() === who) cookie = { owner: who, set: true };
  if (done && forget && owner() === who && !remindersOn(who)) { await forgetCookie(forget); return false; }
  if (!done) refusedUntil = Date.now() + RETRY_MS;
  return done;
}
const RETRY_MS = 10 * 60_000;
let refusedUntil = 0;
/** Remove the cookie. forget is the server action forgetPlanKept. False when it may still be there (J06-7). */
export async function forgetCookie(forget: () => Promise<boolean | void>): Promise<boolean> {
  const who = owner();
  let done = false;
  try { done = await forget() !== false; } catch { /* Offline, or the server didn't answer. */ }
  if (done && who) cookie = { owner: who, set: false };
  return done;
}

/**
 * Ask the browser to keep this site's storage. Only when the adult turns reminders on, in whatever browser: it is never
 * worked out from the user agent which browser this is (J06-13). Some browsers ask the adult first.
 */
export function askToKeepStorage(): void {
  try { void navigator.storage?.persist?.().catch(() => false); } catch { /* Not offered: nothing to ask. */ }
}

/**
 * A page in a browser tab: not the KeepWise app and not an installed web app, where advice to add KeepWise to the
 * Home Screen or Dock would make no sense. Only "standalone" counts as installed: fullscreen can be an ordinary page (J06-13).
 */
export function browserTab(userAgent = navigator.userAgent, installed = isInstalled()): boolean {
  return !installed && !isStoreApp(userAgent);
}
function isInstalled(): boolean {
  try {
    return (navigator as Navigator & { standalone?: boolean }).standalone === true ||
      window.matchMedia?.("(display-mode: standalone)").matches === true;
  } catch { return false; }
}
