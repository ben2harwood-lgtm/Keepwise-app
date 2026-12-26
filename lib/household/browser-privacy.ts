"use client";

import type { browserSession } from "./browser-session";
import { isStoreApp } from "../store-app";
import { OFFLINE_KEPT_WINDOW_MS } from "./offline-window";

type Checked = NonNullable<Awaited<ReturnType<typeof browserSession>>>;
// member and offline (A4) are optional: without them nothing is kept for offline opening.
// kept: whether the server remembers a saved plan in this browser (unknown offline, so absent there).
type Account = Omit<Checked, "member" | "offline" | "kept" | "ends"> & Partial<Pick<Checked, "member" | "offline" | "kept" | "ends">>;
export type CheckSession = () => Promise<Account | null>;
export const OWNER_KEY = "keepwise:member-owner:v1";
/**
 * Store app only (A4): the last checked account digest, when offline opening ends, when it was checked and the
 * latest time the app has seen. Never the download key.
 */
export const OFFLINE_KEY = "keepwise:member-offline:v1";
const CLEARING = "clearing";
/** When "Sign out everywhere" was pressed here. Unlike a plain sign-out it can fail, so nothing is cleared until the session has gone. */
export const PENDING_KEY = "keepwise:sign-out-pending:v1";
/** Longer than the server can take to answer. */
export const PENDING_MS = 30_000;
/**
 * The adult who signed out or confirmed deleting their account in this tab, kept in sessionStorage so another tab that
 * is still signed in can't remove it. Their plans go once the server sends this tab to a page saying they have gone.
 */
export const LEAVING_KEY = "keepwise:leaving:v1";
/** Longer than a slow phone needs. After this the page offers "Try again" instead of staying unusable. */
export const CHECK_MS = 15_000;

/** No answer in time counts as no connection. The server may still answer later, so a late answer is dropped. */
export function inTime(check: CheckSession): CheckSession {
  return async () => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([check(), new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new TypeError("The account check did not answer")), CHECK_MS);
      })]);
    } finally { clearTimeout(timer); }
  };
}
const owner = () => window.localStorage.getItem(OWNER_KEY);
const inApp = () => typeof navigator !== "undefined" && isStoreApp(navigator.userAgent);
type OfflinePass = { owner: string; expires: number; issued: number; seen: number };

/**
 * Only for a member, for the window the server measured; anything else (signed out, membership over) removes it.
 * The window starts when the check was asked for, however long the answer waited (a sleeping phone, an open question).
 */
function rememberOffline(account: Account | null, asked = 0) {
  try {
    const now = Date.now();
    const window_ = Math.min(account?.offline ?? 0, OFFLINE_KEPT_WINDOW_MS);
    if (account && account.member === true && now >= asked && now < asked + window_ && inApp()) {
      const pass: OfflinePass = { owner: account.owner, expires: asked + window_, issued: asked, seen: now };
      window.localStorage.setItem(OFFLINE_KEY, JSON.stringify(pass));
    } else window.localStorage.removeItem(OFFLINE_KEY);
  } catch { /* Offline opening is optional. */ }
}

/** The server's answer no longer allows it. Done before anything else, in case the connection drops again. */
export function forgetOffline() {
  try { window.localStorage.removeItem(OFFLINE_KEY); } catch { /* Nothing is kept without storage. */ }
}

type LockBridge = { householdUnlocked?: () => Promise<{ unlocked?: unknown } | undefined> };

/**
 * The native household lock (A3) must be set up and passed in this app session. Missing, unavailable,
 * switched off or failing: no. A page's own clock can be wound back, so offline opening never rests on it alone.
 */
export async function householdLockPassed(): Promise<boolean> {
  const bridge = (window as Window & { Capacitor?: { Plugins?: { StoreRules?: LockBridge } } })
    .Capacitor?.Plugins?.StoreRules;
  if (typeof bridge?.householdUnlocked !== "function") return false;
  try {
    return (await bridge.householdUnlocked())?.unlocked === true;
  } catch {
    return false;
  }
}

/**
 * With no connection the account can't be checked. In the store app only, reopen the same adult's plan
 * when the device lock has just been passed, until the window from that check ends, and never when the
 * clock reads earlier than the check or the latest time seen (a wound-back clock). Any other failure,
 * owner, a pending clear or an ended window still blocks. The download key is never available offline,
 * so backups need a connection.
 */
async function offlineAccount(previous: string | null, error: unknown): Promise<Account | null> {
  if (!inApp() || !previous || previous === CLEARING) return null;
  if (!(error instanceof TypeError) && navigator.onLine !== false) return null;
  let pass: Partial<OfflinePass> | null;
  try {
    pass = JSON.parse(window.localStorage.getItem(OFFLINE_KEY) ?? "null");
  } catch {
    return null; // A damaged record never opens anything.
  }
  const fresh = () => {
    const now = Date.now();
    return pass?.owner === previous && [pass.expires, pass.issued, pass.seen].every(Number.isFinite) &&
      pass.expires! - pass.issued! <= OFFLINE_KEPT_WINDOW_MS &&
      now >= pass.issued! && now >= pass.seen! && now < pass.expires!;
  };
  if (!fresh() || !(await householdLockPassed()) || !fresh()) return null;
  // A sign-out or another adult while the lock was asked: never write the record back.
  if (owner() !== previous || window.localStorage.getItem(OFFLINE_KEY) === null) return null;
  try {
    window.localStorage.setItem(OFFLINE_KEY, JSON.stringify({ ...pass, seen: Date.now() }));
  } catch {
    return null;
  }
  return { owner: previous, backup: "", expires: pass!.expires!, member: true, offline: 0 };
}

// A mounted document is bound to one adult. A queued callback from a previous document must
// fail even before its storage event arrives, and while a clear is awaiting IndexedDB.
// Undefined is the standalone, unclaimed local record. Once a session has been checked,
// null is an explicit signed-out state and member operations are unavailable.
let active: Account | null | undefined;
let verify: CheckSession | undefined;
let locked = false;
let generation = 0;
export function lockBrowser() {
  generation++;
  locked = true;
  active = null;
  verify = undefined;
}
/** Unlike signing out, deleting can be refused, so on its own this locks and clears nothing. */
export function beginLeaving() {
  try {
    const adult = owner();
    if (adult) window.sessionStorage.setItem(LEAVING_KEY, adult);
  } catch { /* Signing out or deleting at the server must still work. */ }
}
const leaving = () => { try { return window.sessionStorage.getItem(LEAVING_KEY); } catch { return null; } };
function stopLeaving() {
  try { window.sessionStorage.removeItem(LEAVING_KEY); } catch { /* Nothing is kept without storage. */ }
}
/** Whether a sign-out pressed now clears this browser: choices saved before any sign-in belong to nobody and stay. */
export function signOutClears(): boolean {
  try { return owner() !== null; } catch { return false; }
}
/** Invalidate other tabs at sign-out, even if the redirect never finishes loading. */
export function beginSignOut() {
  lockBrowser();
  try {
    window.localStorage.removeItem(OFFLINE_KEY);
    if (owner()) window.localStorage.setItem(OWNER_KEY, CLEARING);
  } catch { /* Signing out at the server must still work. */ }
}
/** Lock this page now. If the answer never arrives, the next check clears this browser once the session has gone. */
export function beginSignOutEverywhere() {
  lockBrowser();
  try {
    window.localStorage.removeItem(OFFLINE_KEY);
    if (owner()) window.localStorage.setItem(PENDING_KEY, String(Date.now()));
  } catch { /* Signing out at the server must still work. */ }
}
/** The server said it could not sign out everywhere, so this browser keeps its plans. */
export function signOutFailed() {
  window.localStorage.removeItem(PENDING_KEY);
}

function checkBrowser() {
  if (locked || owner() !== (active?.owner ?? null) || (active && active.expires <= Date.now())) {
    throw new Error("Browser account changed");
  }
  return active;
}
export function checkMember() {
  const account = checkBrowser();
  if (account === null) throw new Error("Sign in first");
  return account;
}
/**
 * The open page has just passed another check with the server. It takes the new end time and download key, and the
 * offline record is renewed or removed, as if it had been opened now. The same object stays bound, so work already
 * waiting on this account carries on. False when the page is locked, the browser has changed adult or their
 * membership has opened or closed: the page they have no longer fits.
 */
export function extendOpened(now: Account, asked: number): boolean {
  if (locked || !active || active.owner !== now.owner || active.member !== now.member || owner() !== now.owner) return false;
  Object.assign(active, now);
  rememberOffline(window.localStorage.getItem(PENDING_KEY) === null ? now : null, asked);
  return true;
}
/** The same for a plan opened offline, which needs library access to stay open. */
export function confirmOpened(now: Account, asked: number): boolean {
  return now.member === true && extendOpened(now, asked);
}
export async function verifyAccount() {
  const account = currentAccount();
  const asked = Date.now();
  const now = await verify?.();
  if (verify && (now?.owner !== account.owner || now.member !== true)) forgetOffline();
  if (now?.owner !== account.owner || currentAccount() !== account) throw new Error("Account changed");
  if (account.backup === "") confirmOpened(now, asked);
  return account;
}
export function currentAccount() {
  checkBrowser();
  if (!active) throw new Error("Sign in first");
  return active;
}

function savedKeys({ STORAGE_KEY, PROGRESS_KEY, COURSE_PROGRESS_KEY }: typeof import("./browser-records")): string[] {
  const choices: string[] = [STORAGE_KEY, PROGRESS_KEY, COURSE_PROGRESS_KEY];
  const storage = window.localStorage;
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key && (key.startsWith("member:") || choices.includes(key))) keys.push(key);
  }
  return keys;
}

async function hasAnonymousChoices() {
  // A fresh browser needs no sync client. Recheck for a sharing start while IndexedDB was listing databases.
  if (window.localStorage.length === 0 && typeof indexedDB !== "undefined" && typeof indexedDB.databases === "function") {
    const databases = await indexedDB.databases().catch(() => null);
    if (databases?.length === 0 && window.localStorage.length === 0) return false;
  }
  const records = await import("./browser-records");
  if (savedKeys(records).length) return true;
  // A sharing record can outlive its localStorage keys.
  const sharing = await records.sharingState();
  if (sharing === "unknown") throw new Error("Sharing unavailable");
  return sharing === "shared";
}

async function clearSavedChoices() {
  // A failed or interrupted clear must never turn the remaining keys into anonymous choices.
  window.localStorage.setItem(OWNER_KEY, CLEARING);
  window.localStorage.removeItem(OFFLINE_KEY);
  const records = await import("./browser-records");
  const marked = await records.markClearedHere();
  if (marked === "unknown") throw new Error("Sharing unavailable");
  // The sharing database also holds a readable merge base, a viewer and this browser's keys.
  if (marked === "marked") await records.forgetDevice();
  if (owner() !== CLEARING) throw new Error("Account changed");
  for (const key of savedKeys(records)) window.localStorage.removeItem(key);
  // The last adult's backup date (lib/household/storage-keep.ts) goes with their choices. The plan-here mark stays:
  // this clear was on purpose, so no adult is later told their plan has gone.
  window.localStorage.removeItem("keepwise:backup-at:v1");
  // Answers never saved to this browser live in this tab's memory. They belong to the last adult too.
  records.restoreTemporaryAnswers(null);
  if (savedKeys(records).length) throw new Error("Could not clear saved choices");
}

export type Choice = "attach" | "discard";
/**
 * An address alone never clears anything: an old "signed out" or "deleted" page can be reopened long after another
 * sign-in. Signing out leaves its own marks (CLEARING or PENDING_KEY). left is the server's word that the adult has
 * signed out or their account has gone, and it counts only for the adult who pressed that in this tab.
 */
export async function openBrowser(check: CheckSession, choose: () => Promise<Choice>, left = false) {
  lockBrowser();
  const started = generation;
  const previous = owner();
  let account: Account | null;
  let checked = true;
  let asked = Date.now();
  try {
    account = await check();
  } catch (error) {
    account = await offlineAccount(previous, error);
    if (!account) throw error;
    checked = false;
  }
  const next = account?.owner ?? null;
  if (generation !== started || owner() !== previous) throw new Error("Account changed");
  // A server that says signed out, expired or no membership ends offline opening at once, whatever happens next.
  if (checked && account?.member !== true) rememberOffline(null);
  const gone = left && previous !== null && leaving() === previous;
  // An expired session is not a request to erase a returning adult's work.
  if (!next && previous && previous !== CLEARING && !gone &&
      window.localStorage.getItem(PENDING_KEY) === null) return "expired" as const;

  let discard = previous !== null;
  if (!previous && next && await hasAnonymousChoices()) {
    discard = await choose() === "discard";
    // The question may have stood for days, so only the new answer counts from here.
    asked = Date.now();
    account = await check();
    if (account?.owner !== next) throw new Error("Account changed");
  }

  async function enter() {
    if (generation !== started || owner() !== previous) throw new Error("Account changed");
    if (previous !== next) {
      if (discard) await clearSavedChoices();
      if (generation !== started) throw new Error("Account changed");
      if (next) window.localStorage.setItem(OWNER_KEY, next);
      else window.localStorage.removeItem(OWNER_KEY);
    }
    // Still signed in, or already cleared: it was refused, or it is done.
    stopLeaving();
    // Still signed in: the sign-out may be on its way, or it failed and must not clear anything later.
    const pressed = window.localStorage.getItem(PENDING_KEY);
    if (pressed !== null && (previous !== next || !next || !(Date.now() - Number(pressed) < PENDING_MS))) signOutFailed();
    active = account;
    verify = check;
    locked = false;
    checkBrowser();
    // While a "Sign out everywhere" may still be on its way, a check that passed just before it must not open the plan offline.
    if (checked) rememberOffline(window.localStorage.getItem(PENDING_KEY) === null ? account : null, asked);
    return account;
  }
  // A tab awaiting consent must not keep another tab from signing out.
  return navigator.locks ? navigator.locks.request(OWNER_KEY, enter) : enter();
}
