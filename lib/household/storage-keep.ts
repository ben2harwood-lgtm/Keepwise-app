"use client";
/**
 * Safari's seven-day rule (webkit.org/?p=10218): Safari deletes a site's browser storage after seven days of Safari
 * use without a visit. Home Screen web apps keep their own count. Nothing here sends the plan anywhere.
 */
import { currentAccount } from "./browser-privacy";
import { isStoreApp } from "../store-app";

/** When this adult last downloaded a backup in this browser. Owner-bound, so another adult never sees it. */
export const BACKUP_AT_KEY = "keepwise:backup-at:v1";

/** Ask the browser to keep this site's storage. Safari grants it mainly to Home Screen web apps; elsewhere harmless. */
let asked = false;
export function keepStorage(): void {
  if (asked) return;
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
  return !/(Chrome|Chromium|CriOS|FxiOS|EdgiOS|Edg|OPR|OPiOS|SamsungBrowser|Android)\b/.test(userAgent);
}
function isStandalone(): boolean {
  try {
    return (navigator as Navigator & { standalone?: boolean }).standalone === true ||
      window.matchMedia?.("(display-mode: standalone)").matches === true;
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
  const who = owner();
  if (!who) return;
  try { window.localStorage.setItem(BACKUP_AT_KEY, JSON.stringify({ owner: who, on })); } catch { /* Storage blocked. */ }
}

/** Whether the server remembers a saved plan in this browser for this adult (unknown offline: false). */
export function serverRemembersPlan(): boolean {
  try { return currentAccount().kept === true; } catch { return false; }
}
