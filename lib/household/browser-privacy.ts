"use client";

import type { browserSession } from "./browser-session";
import { isStoreApp } from "../store-app";
import { OFFLINE_KEPT_WINDOW_MS } from "./offline-window";

type Checked = NonNullable<Awaited<ReturnType<typeof browserSession>>>;
// member and offline (A4) are optional: without them nothing is kept for offline opening.
// kept: whether the server remembers a saved plan in this browser (unknown offline, so absent there).
// now: the server's clock (lib/household/server-day.ts).
type Account = Omit<Checked, "member" | "offline" | "kept" | "ends" | "now"> & Partial<Pick<Checked, "member" | "offline" | "kept" | "ends" | "now">>;
export type CheckSession = () => Promise<Account | null>;
export const OWNER_KEY = "keepwise:member-owner:v1";
/**
 * Store app only (A4): the last checked account digest, when offline opening ends, when it was checked and the
 * latest time the app has seen. Never the download key.
 */
export const OFFLINE_KEY = "keepwise:member-offline:v1";
/**
 * What the owner becomes while their plans are being cleared: this, then who they were. A clear that was cut short
 * leaves it behind. It must never pass for permission to clear, or for nobody's choices, so the next visit reads the
 * owner back out of it and starts again from there (Astra Q12 J01-7).
 */
const CLEARING = "clearing:";
/**
 * One sign-out or deletion: what was pressed, for which adult, a random value for that press and when it lapses. Any of
 * them can fail, so on its own it never clears anything (Astra A06 J01-4, R73 J01-3 and J01-6). "clear" is a sign-out
 * button that says it clears the saved choices, pressed where nobody can be named: whoever uses this browser has asked
 * for that, so it needs only the server's word that nobody is signed in here (roll-44 Q03 J01-2).
 */
export type OperationType = "sign-out" | "everywhere" | "delete" | "clear";
type Operation = { type: OperationType; adult: string; press: string; expires: number };
/**
 * The operation as every tab sees it: they hide, and a new tab waits, until the server's answer is clear. The press ends
 * the name, so each press has a record of its own and one that is refused never ends another's wait (roll-44 Q03 J01-7).
 */
export const PENDING_KEY = "keepwise:sign-out-pending:v1:";
/** Longer than the server can take to answer. */
export const PENDING_MS = 30_000;
/** Asked again this often while a sign-out or deletion is on its way. */
export const ASK_MS = 2_000;
/**
 * The same operation as the tab that pressed it keeps it, in sessionStorage so another tab that is still signed in can't
 * remove it. The plans go once the server sends this tab to a page that answers this very press.
 */
export const LEAVING_KEY = "keepwise:leaving:v1";
const LEAVING_MS = 10 * 60_000;
/** Longer than a slow phone needs. After this the page offers "Try again" instead of staying unusable. */
export const CHECK_MS = 15_000;

/** No answer in time counts as no connection. It may still come later, so a late answer is dropped. */
export function inTime<T>(ask: () => Promise<T>): () => Promise<T> {
  return async () => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([ask(), new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new TypeError("The account check did not answer")), CHECK_MS);
      })]);
    } finally { clearTimeout(timer); }
  };
}
/** As stored, clearing mark included. */
const owner = () => window.localStorage.getItem(OWNER_KEY);
const ownerName = (stored: string | null) => stored?.startsWith(CLEARING) ? stored.slice(CLEARING.length) || null : stored;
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
  if (!inApp() || !previous || previous.startsWith(CLEARING)) return null;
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
const live = (operation: Operation | null, longest: number): operation is Operation => !!operation &&
  typeof operation.adult === "string" && Date.now() < operation.expires && operation.expires <= Date.now() + longest;
function read(storage: Storage, key: string, longest: number): Operation | null {
  let operation: Operation | null = null;
  try { operation = JSON.parse(storage.getItem(key) ?? "null") as Operation | null; } catch { /* Damaged counts as lapsed. */ }
  return live(operation, longest) ? operation : null;
}
/** The operations this browser still waits for. One that has lapsed failed, or was abandoned, and is removed. */
export function outstanding(): Operation[] {
  const storage = window.localStorage;
  const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((key) => key?.startsWith(PENDING_KEY)) as string[];
  return keys.flatMap((key) => {
    const operation = read(storage, key, PENDING_MS);
    if (!operation) storage.removeItem(key);
    return operation ?? [];
  });
}
function leaving(): Operation | null {
  try { return read(window.sessionStorage, LEAVING_KEY, LEAVING_MS); } catch { return null; }
}
/** Records what was pressed here, locks this page and tells the other tabs. adult is the one the page was made for. */
function begin(type: OperationType, adult?: string): { press: string; adult: string } {
  lockBrowser();
  forgetOffline();
  let here: string | null = null;
  try { here = ownerName(owner()); } catch { /* Signing out or deleting at the server must still work. */ }
  const press = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const operation = { type, adult: adult || here || "", press };
  try { if (here && here === operation.adult) window.localStorage.setItem(PENDING_KEY + press, JSON.stringify({ ...operation, expires: Date.now() + PENDING_MS })); } catch { /* Other tabs find out at their next check. */ }
  try { window.sessionStorage.setItem(LEAVING_KEY, JSON.stringify({ ...operation, expires: Date.now() + LEAVING_MS })); } catch { /* As above. */ }
  return { press, adult: operation.adult };
}
export const beginLeaving = (adult?: string) => begin("delete", adult);
export const beginSignOut = (adult?: string) => begin("sign-out", adult);
export const beginClear = (adult?: string) => begin("clear", adult);
export const beginSignOutEverywhere = (adult?: string) => begin("everywhere", adult);
/**
 * Whether this address says yes to what was pressed in this tab, not an old, copied or shared one, nor another kind. The
 * server names the adult too. When it can't, such as a deletion whose account row had already gone, the plans stay
 * hidden until someone clears them (Astra Q12 J01-6).
 */
export function answersPress(type: OperationType, press: string | null, adult: string | null, nobody = false): boolean {
  const mine = leaving();
  if (!mine || !mine.adult || mine.press !== press) return false;
  // Nobody was named, so only a button that says it clears the choices may.
  if (mine.type === "clear" && type === "sign-out") return nobody || adult === mine.adult;
  return mine.type === type && adult === mine.adult;
}
/** The server's answer to this tab's own press. Any other address, or another tab's press, changes nothing (Q12 J01-3). */
export function pressRefused(press: string | null, unsure = false) {
  if (!press || leaving()?.press !== press) return;
  settled(press);
  // "retry" may have gone through, so the yes to the next try still counts.
  if (!unsure) stopLeaving();
}
function stopLeaving() {
  try { window.sessionStorage.removeItem(LEAVING_KEY); } catch { /* Nothing is kept without storage. */ }
}
/** Whether the last adult's plans are part-way through being cleared. */
export function signedOutHere(): boolean {
  try { return owner()?.startsWith(CLEARING) === true; } catch { return false; }
}
/** Whether a sign-out pressed now clears this browser: choices saved before any sign-in belong to nobody and stay. */
export function signOutClears(): boolean {
  try { return owner() !== null; } catch { return false; }
}
/** This press has its answer, so no tab need wait for it any longer. Another press is left to its own answer. */
function settled(press: string | undefined) {
  try { if (press) window.localStorage.removeItem(PENDING_KEY + press); } catch { /* It lapses by itself. */ }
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
  rememberOffline(outstanding().length ? null : now, asked);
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

/** Whether a page whose check just failed may stay on show: the app's own offline opening, under the same rules. */
export async function offlineAllowed(error: unknown): Promise<Account | null> {
  try { return await offlineAccount(owner(), error); } catch { return null; }
}
/** The open page carries on under the app's offline opening, so nothing typed is lost to a reload (Astra Q12 J01-8). */
export function carryOnOffline(now: Account): boolean {
  if (locked || !active || active.owner !== now.owner || active.member !== true || owner() !== now.owner) return false;
  Object.assign(active, now);
  return true;
}

/** Choices that belong to nobody yet, exactly as they are now, or "" for none. Compared to tell whether they changed. */
async function anonymousChoices(): Promise<string> {
  // A fresh browser needs no sync client. Recheck for a sharing start while IndexedDB was listing databases.
  if (window.localStorage.length === 0 && typeof indexedDB !== "undefined" && typeof indexedDB.databases === "function") {
    const databases = await indexedDB.databases().catch(() => null);
    if (databases?.length === 0 && window.localStorage.length === 0) return "";
  }
  const records = await import("./browser-records");
  // A sharing record can outlive its localStorage keys.
  const sharing = await records.sharingState();
  if (sharing === "unknown" && !savedKeys(records).length) throw new Error("Sharing unavailable");
  return savedNow(records, sharing);
}
function savedNow(records: typeof import("./browser-records"), sharing: string): string {
  const saved = savedKeys(records).sort().map((key) => [key, window.localStorage.getItem(key)]);
  return saved.length || sharing === "shared" ? JSON.stringify([saved, sharing === "shared"]) : "";
}
/**
 * Marks choices that belong to nobody as this adult's, or as being cleared, if they are still the ones the adult was
 * asked about. In turn with everything that saves them, and nothing may save for nobody once the mark is there, so what
 * they agreed to is what happens (Astra Q12 J01-5). False when the choices have changed: ask again.
 */
async function claim(mark: string, seen: string, check: () => void): Promise<boolean> {
  if (!seen && window.localStorage.length === 0) {
    window.localStorage.setItem(OWNER_KEY, mark);
    return true;
  }
  const records = await import("./browser-records");
  const sharing = await records.sharingState();
  return records.withHouseholdLock(() => records.inTurn(() => {
    check();
    if (owner() !== null || savedNow(records, sharing) !== seen) return false;
    window.localStorage.setItem(OWNER_KEY, mark);
    return true;
  }));
}

/** check throws once this clear is no longer wanted: it ran out of time, or the browser moved on. Asked before every removal. */
async function clearSavedChoices(mark: string, check: () => void) {
  const still = () => {
    check();
    if (owner() !== mark) throw new Error("Account changed");
  };
  still();
  window.localStorage.removeItem(OFFLINE_KEY);
  const records = await import("./browser-records");
  still();
  const marked = await records.markClearedHere();
  still();
  if (marked === "unknown") throw new Error("Sharing unavailable");
  // The sharing database also holds a readable merge base, a viewer and this browser's keys.
  if (marked === "marked") await records.forgetDevice();
  still();
  // In turn with household choices and ticks being saved, so none is written just after its record has gone. Asked again
  // once it is our turn.
  await records.withHouseholdLock(() => records.inTurn(() => records.withIncidentLock(() => {
    still();
    for (const key of savedKeys(records)) window.localStorage.removeItem(key);
  })));
  // The last adult's plan reminders go with their choices: the choice to have them, the plan-here marker and the backup
  // date (lib/household/storage-keep.ts; Astra A08 J06-8). Their cookie goes at sign-out (lib/auth/policy.ts
  // clearSession), and another adult's check removes one that isn't theirs (lib/household/browser-session.ts).
  window.localStorage.removeItem("keepwise:plan-reminders:v1");
  window.localStorage.removeItem("keepwise:plan-here:v1");
  window.localStorage.removeItem("keepwise:backup-at:v1");
  // Answers never saved to this browser live in this tab's memory. They belong to the last adult too.
  records.restoreTemporaryAnswers(null);
  if (savedKeys(records).length) throw new Error("Could not clear saved choices");
}

export type Choice = "attach" | "discard";
/**
 * An address alone never clears anything: an old "signed out" or "deleted" page can be reopened long after another
 * sign-in. left is the server's answer to what was pressed in this tab (answersPress), and it counts only for that
 * adult. Nothing else clears a plan: not a sign-out still on its way, nor one whose answer never came (Q12 J01-6).
 */
export async function openBrowser(check: CheckSession, choose: () => Promise<Choice>, left = false): Promise<Account | null | "expired"> {
  lockBrowser();
  const started = generation;
  const stored = owner();
  const previous = ownerName(stored);
  const moved = () => { if (generation !== started || owner() !== stored) throw new Error("Account changed"); };
  let account: Account | null;
  let checked = true;
  let asked: number;
  for (;;) {
    asked = Date.now();
    try {
      account = await check();
    } catch (error) {
      account = await offlineAccount(stored, error);
      if (!account) throw error;
      checked = false;
    }
    moved();
    const pressed = outstanding();
    // This adult's sign-out or deletion is still on its way, perhaps from another tab. Nothing opens until it is settled.
    if (left || !account || account.owner !== previous || !pressed.some(({ adult }) => adult === previous)) break;
    await new Promise((resolve) => setTimeout(resolve, ASK_MS));
    moved();
  }
  const next = account?.owner ?? null;
  // A server that says signed out, expired or no membership ends offline opening at once, whatever happens next.
  if (checked && account?.member !== true) rememberOffline(null);
  const gone = previous !== null && left && leaving()?.adult === previous;
  // An expired session is not a request to erase a returning adult's work.
  if (!next && previous && !gone) return "expired";

  let discard = previous !== null;
  // What belongs to nobody, as the adult was asked about it. Nobody is asked when it is already somebody's.
  let seen = "";
  if (previous === null && next && (seen = await inTime(anonymousChoices)())) {
    discard = await choose() === "discard";
    // The question may have stood for days, so only the new answer counts from here.
    asked = Date.now();
    account = await check();
    if (account?.owner !== next) throw new Error("Account changed");
  }

  let late = false;
  // Asked before anything is removed and after every wait: a clear out of time, or for a sign-in now over, goes no further.
  const wanted = () => {
    if (late || generation !== started) throw new Error("Account changed");
    if (account && account.expires <= Date.now()) throw new Error("Sign-in ended");
  };
  async function enter() {
    moved();
    wanted();
    // Another tab pressed sign out while this one waited its turn. Start again, outside the lock.
    if (!left && next && previous === next && outstanding().some(({ adult }) => adult === next)) return "again" as const;
    if (previous !== next) {
      const mark = CLEARING + (previous ?? "");
      if (previous !== null) window.localStorage.setItem(OWNER_KEY, mark);
      else if (stored !== null) window.localStorage.removeItem(OWNER_KEY);
      // Choices saved or changed since the question: ask again, about those.
      if (previous === null && !(await claim(discard ? mark : next!, seen, wanted))) return "again" as const;
      if (discard) await clearSavedChoices(mark, wanted);
      wanted();
    }
    if (next) window.localStorage.setItem(OWNER_KEY, next);
    else window.localStorage.removeItem(OWNER_KEY);
    // Still signed in, or already cleared: it was refused, or it is done. It must not clear anything later. Another
    // tab's press is left to its own answer, unless its plans have just gone.
    for (const { adult, press } of outstanding()) if (adult !== next) settled(press);
    settled(leaving()?.press);
    stopLeaving();
    active = account;
    verify = check;
    locked = false;
    checkBrowser();
    if (checked) rememberOffline(account, asked);
    return account;
  }
  // A tab awaiting consent must not keep another tab from signing out. A stuck tab must not keep this one waiting: once
  // the time is up a late turn does nothing.
  let result: Account | null | "again";
  try {
    result = await inTime<Account | null | "again">(async () => navigator.locks ? navigator.locks.request(OWNER_KEY, enter) : enter())();
  } catch (error) {
    late = true;
    throw error;
  }
  return result === "again" ? openBrowser(check, choose, left) : result;
}
