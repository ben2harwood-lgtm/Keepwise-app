"use client";
/**
 * Safari's seven-day rule (webkit.org/?p=10218): Safari deletes a site's browser storage after seven days of Safari
 * use without a visit. Home Screen web apps keep their own count. Nothing here sends the plan anywhere.
 */
import { currentAccount } from "./browser-privacy";
import { isStoreApp } from "../store-app";
import { PLAN_REMINDERS } from "./reminders-switch";

/** When this adult last downloaded a backup in this browser. Owner-bound, so another adult never sees it. */
export const BACKUP_AT_KEY = "keepwise:backup-at:v1";

/**
 * Set beside the saved plan. A Safari wipe removes it with the plan; a deliberate clear (Clear everything, clearing
 * only the map, unticking, another adult signing in) leaves it. So "the plan has gone" is said only when it is missing.
 */
export const PLAN_HERE_KEY = "keepwise:plan-here:v1";
export function notePlanHere(): void {
  if (!PLAN_REMINDERS) return;
  try { window.localStorage.setItem(PLAN_HERE_KEY, "1"); } catch { /* Storage blocked. */ }
}
export function planHereNoted(): boolean {
  try { return window.localStorage.getItem(PLAN_HERE_KEY) !== null; } catch { return true; }
}

/**
 * Ask the browser to keep this site's storage. Only where Safari's rule applies (a Safari tab) or a Home Screen web
 * app: other browsers may show a permission prompt for it.
 */
let asked = false;
export function keepStorage(userAgent = navigator.userAgent, standalone = isStandalone()): void {
  if (asked || !(standalone || safariTab(userAgent, standalone))) return;
  asked = true;
  try { void navigator.storage?.persist?.().catch(() => false); } catch { /* Not offered: nothing to ask. */ }
}

/**
 * A Safari tab, where the seven-day rule applies: Safari on iPhone, iPad or Mac, not the KeepWise app, not a Home
 * Screen web app, and not Chrome, Firefox or Edge (on iPhone those use WebKit, but count days of their own use).
 */
export function safariTab(userAgent = navigator.userAgent, standalone = isStandalone()): boolean {
  if (standalone || isStoreApp(userAgent)) return false;
  if (!/Safari\//.test(userAgent) || !/AppleWebKit\//.test(userAgent)) return false;
  // The Google app and DuckDuckGo show the same user agent shape as Safari but keep their own storage counts.
  return !/(Chrome|Chromium|CriOS|FxiOS|EdgiOS|Edg|OPR|OPiOS|SamsungBrowser|Android|GSA|DuckDuckGo|Ddg)\b/.test(userAgent);
}
function isStandalone(): boolean {
  try {
    return (navigator as Navigator & { standalone?: boolean }).standalone === true ||
      ["standalone", "fullscreen", "minimal-ui"].some((mode) => window.matchMedia?.(`(display-mode: ${mode})`).matches === true);
  } catch { return false; }
}

function owner(): string | null {
  try { return currentAccount().owner; } catch { return null; }
}
/** The day of the last backup download here, as YYYY-MM-DD, for this adult only. */
export function lastBackup(): string | null {
  const who = owner();
  if (!who) return null;
  try {
    const value = JSON.parse(window.localStorage.getItem(BACKUP_AT_KEY) ?? "null") as { owner?: unknown; on?: unknown } | null;
    return value?.owner === who && typeof value.on === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.on) ? value.on : null;
  } catch { return null; }
}
export function recordBackup(on: string): void {
  // Never written before reminders are on (Astra A08 J06-5, A16 J01-19): approval of the words is not consent.
  if (!PLAN_REMINDERS) return;
  const who = owner();
  if (!who) return;
  try { window.localStorage.setItem(BACKUP_AT_KEY, JSON.stringify({ owner: who, on })); } catch { /* Storage blocked. */ }
}

/** Whether the server remembers a saved plan in this browser for this adult (unknown offline: false). */
export function serverRemembersPlan(): boolean {
  try { return currentAccount().kept === true; } catch { return false; }
}
