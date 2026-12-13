"use client";

import type { browserSession } from "./browser-session";

export type CheckSession = typeof browserSession;
type Account = NonNullable<Awaited<ReturnType<CheckSession>>>;
export const OWNER_KEY = "keepwise:member-owner:v1";
const CLEARING = "clearing";
const owner = () => window.localStorage.getItem(OWNER_KEY);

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
/** Invalidate other tabs at sign-out, even if the redirect never finishes loading. */
export function beginSignOut() {
  lockBrowser();
  try {
    if (owner()) window.localStorage.setItem(OWNER_KEY, CLEARING);
  } catch { /* Signing out at the server must still work. */ }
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
export async function verifyAccount() {
  const account = currentAccount();
  if ((await verify?.())?.owner !== account.owner || currentAccount() !== account) throw new Error("Account changed");
  return account;
}
export function currentAccount() {
  checkBrowser();
  if (!active) throw new Error("Sign in first");
  return active;
}

// Only an adoption or clear needs the first-phone and course storage keys.
async function choiceKeys() {
  const [{ STORAGE_KEY }, { PROGRESS_KEY }, { COURSE_PROGRESS_KEY }] = await Promise.all([
    import("../first-phone/choices"), import("../first-phone/progress"), import("../course/progress"),
  ]);
  return [STORAGE_KEY, PROGRESS_KEY, COURSE_PROGRESS_KEY];
}

function savedKeys(choices: string[]): string[] {
  const storage = window.localStorage;
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key && (key.startsWith("member:") || choices.includes(key))) keys.push(key);
  }
  return keys;
}

async function hasAnonymousChoices() {
  if (window.localStorage.length && savedKeys(await choiceKeys()).length) return true;
  // A fresh browser needs no sync client. Recheck for a sharing start while IndexedDB was listing databases.
  if (window.localStorage.length === 0 && typeof indexedDB !== "undefined" && typeof indexedDB.databases === "function") {
    const databases = await indexedDB.databases().catch(() => null);
    if (databases?.length === 0 && window.localStorage.length === 0) return false;
  }
  // A sharing record can outlive its localStorage keys.
  const { sharingState } = await import("../sync/client");
  const sharing = await sharingState();
  if (sharing === "unknown") throw new Error("Sharing unavailable");
  return sharing === "shared";
}

async function clearSavedChoices() {
  // A failed or interrupted clear must never turn the remaining keys into anonymous choices.
  window.localStorage.setItem(OWNER_KEY, CLEARING);
  const [{ markClearedHere, forgetDevice }, choices] = await Promise.all([import("../sync/client"), choiceKeys()]);
  const marked = await markClearedHere();
  if (marked === "unknown") throw new Error("Sharing unavailable");
  // The sharing database also holds a readable merge base, a viewer and this browser's keys.
  if (marked === "marked") await forgetDevice();
  if (owner() !== CLEARING) throw new Error("Account changed");
  for (const key of savedKeys(choices)) window.localStorage.removeItem(key);
  if (savedKeys(choices).length) throw new Error("Could not clear saved choices");
}

type Choice = "attach" | "discard";
export async function openBrowser(check: CheckSession, choose: () => Promise<Choice>, signedOut = false) {
  lockBrowser();
  const started = generation;
  const previous = owner();
  const account = await check();
  const next = account?.owner ?? null;
  if (generation !== started || owner() !== previous) throw new Error("Account changed");
  // An expired session is not a request to erase a returning adult's work.
  if (!next && previous && previous !== CLEARING && !signedOut) return "expired" as const;

  let discard = previous !== null;
  if (!previous && next && await hasAnonymousChoices()) {
    discard = await choose() === "discard";
    if ((await check())?.owner !== next) throw new Error("Account changed");
  }

  async function enter() {
    if (generation !== started || owner() !== previous) throw new Error("Account changed");
    if (previous !== next) {
      if (discard) await clearSavedChoices();
      if (generation !== started) throw new Error("Account changed");
      if (next) window.localStorage.setItem(OWNER_KEY, next);
      else window.localStorage.removeItem(OWNER_KEY);
    }
    active = account;
    verify = check;
    locked = false;
    checkBrowser();
    return account;
  }
  // A tab awaiting consent must not keep another tab from signing out.
  return navigator.locks ? navigator.locks.request(OWNER_KEY, enter) : enter();
}
