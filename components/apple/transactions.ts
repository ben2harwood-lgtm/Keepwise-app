/**
 * The iPhone app's side of Apple purchases (A7 client, roll-46 J01-5, J01-7, J01-10), against membership's contract:
 *  - POST /api/billing/apple/start {productId, attempt, account, appTransaction?} before Apple's sheet: 200 {accountToken, account} gives the
 *    appAccountToken, 409 {reason} means no sheet, 401 means sign in. {attempt, cancelled: true, accountToken?} after
 *    the sheet was closed without buying gives the household's place back. {productId, attempt, account, waiting: true} says Apple is waiting
 *    for somebody's approval, so the place is held longer.
 *  - POST /api/billing/apple/transaction {signedTransaction, restore, account?}: 200 {recorded: true, access, until, account}
 *    means finish it, 409 {recorded: false, reason: "over"} means finish it and carry on (it has ended, and its account has
 *    gone), any other 409 means keep it and say so, 401 means sign in, 5xx means keep it, say confirmation is outstanding
 *    and retry later.
 * The app finishes a StoreKit transaction only on 200 {recorded: true} with a well-formed account, or on "over". The server records a
 * purchase only for the account the request is signed in as, and compares Apple's token itself. Only the purchase
 * screen, which knows who is signed in, also compares the account with its own. Nothing is kept in the browser's
 * storage, so a sign-out and sign-in never leave an old account behind. Nothing here ever offers another purchase.
 */
import { APPLE_TRANSACTION_PATH, isIosStoreApp } from "../../lib/apple-iap/config";
import { APPLE_START_PATH } from "../../lib/apple-iap/paths";

/** What the iPhone app's StoreKit plugin returns (mobile/ios/App/App/AppleStore.swift). monthlyPrice: a yearly plan's only. */
export type StoreProduct = {
  id: string; displayName: string; displayPrice: string; monthlyPrice?: string; periodUnit: string; periodValue: number;
};
/** J01-6: distinct outcomes. "failed" is all but certainly no purchase, and surely none when the app says sheetOpened is false. */
export type PurchaseOutcome = "purchased-verified" | "purchased-unverified" | "pending" | "cancelled" | "failed";
type Purchase = { status: PurchaseOutcome; signedTransaction?: string; sheetOpened?: boolean };
type ListenerHandle = { remove(): Promise<void> | void };
export type AppleStore = {
  products(options: { ids: readonly string[] }): Promise<{ products: StoreProduct[] }>;
  /** account: the start answer's mark, kept only with an Ask to Buy note, so the note says whose it is. */
  purchase(options: { productId: string; appAccountToken: string; account: string; testShopOnly?: boolean }): Promise<Purchase>;
  /** unverified (roll-85 Q02 J01-5): current subscriptions the phone couldn't verify; older app builds: absent. */
  restore(): Promise<{ signedTransactions: string[]; unverified?: number }>;
  /** waiting: products bought with Ask to Buy that no parent has answered yet (at most 24 hours; older app builds: absent). */
  unfinished(): Promise<{ signedTransactions: string[]; unverified: number; waiting?: { productId: string; account: string }[] }>;
  finish(options: { signedTransaction: string }): Promise<{ finished: boolean }>;
  manageSubscriptions(): Promise<void>;
  /** The App Store's signed record of this app (AppTransaction.shared). Missing from app builds made before it. */
  appTransaction?(): Promise<{ appTransaction?: string }>;
  // J01-10: Capacitor's registered plugin returns a Promise, the raw native bridge returns the handle itself.
  addListener(event: "transaction", listener: (event: { signedTransaction: string }) => void): Promise<ListenerHandle> | ListenerHandle;
  /** Roll-85 Q02 J01-5: a renewal, approval or redelivery arrived that the phone couldn't verify (never sent on). */
  addListener(event: "unverified", listener: () => void): Promise<ListenerHandle> | ListenerHandle;
};

/** The plugin only inside the iPhone app. Android and browsers get nothing, so nothing can be bought there. */
export function appleStore(): AppleStore | null {
  if (typeof window === "undefined" || !isIosStoreApp(navigator.userAgent)) return null;
  const plugins = (window as Window & { Capacitor?: { Plugins?: { AppleStore?: AppleStore } } }).Capacitor?.Plugins;
  return plugins?.AppleStore ?? null;
}

/** J01-10: removes a listener whichever shape addListener returned, and never throws. */
export function removeListener(listening: Promise<ListenerHandle> | ListenerHandle): void {
  void Promise.resolve(listening).then(handle => handle.remove()).catch(() => {});
}

/** The account hash is 16 lowercase hex characters, compared as plain text, exactly. */
const HASH = /^[0-9a-f]{16}$/;
/** appAccountToken is a UUID (lib/apple-iap/config.ts accountToken). Anything else opens no sheet. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Which purchase a signed transaction is: the transactionId in its payload, read as AppleStorePlugin.transactionId
 * does. StoreKit signs the same transaction afresh each time it hands it over, so the JWS text can't say this.
 * Unreadable: the text itself. Read only to tell deliveries apart; the server checks the signature.
 */
export function transactionKey(signedTransaction: string): string {
  const parts = signedTransaction.split(".");
  if (parts.length === 3) {
    try {
      const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(parts[1].length / 4) * 4, "=");
      const payload: unknown = JSON.parse(atob(b64));
      const id = payload && typeof payload === "object" ? (payload as { transactionId?: unknown }).transactionId : undefined;
      if (typeof id === "string" && /^\d+$/.test(id)) return `id:${id}`;
    } catch { /* Not a readable payload: told apart by its text. */ }
  }
  return `jws:${signedTransaction}`;
}

async function post(path: string, body: object): Promise<{ status: number; answer: Record<string, unknown> } | null> {
  try {
    const response = await fetch(path, {
      method: "POST", credentials: "same-origin",
      headers: { "content-type": "application/json" }, body: JSON.stringify(body),
      // Still sent when the screen is closed straight after Apple's sheet. Only for small ones: browsers limit its size.
      ...("cancelled" in body ? { keepalive: true } : {}),
    });
    let answer: Record<string, unknown> = {};
    try {
      const parsed: unknown = await response.json();
      if (parsed && typeof parsed === "object") answer = parsed as Record<string, unknown>;
    } catch { /* Not JSON: judged by status alone. */ }
    return { status: response.status, answer };
  } catch {
    return null;
  }
}

/**
 * What the start answer allows: open Apple's sheet with this token, ask to sign in, or no sheet. "failed" (no answer,
 * 5xx, a malformed account) is worth trying again; "unavailable" (a token that isn't a UUID) is not.
 */
export type Start = { kind: "go"; accountToken: string; account: string; testShopOnly?: boolean } | { kind: "sign-in" } |
  { kind: "refused"; reason: string } | { kind: "failed" } | { kind: "unavailable" };

/** How long the start request waits for the app's signed record before it goes without it. */
export const APP_RECORD_WAIT_MS = 3_000;

/**
 * The App Store's signed record of this app, as the plugin gives it, or undefined: not in this build, refused, empty,
 * or slower than APP_RECORD_WAIT_MS. Only the server reads it (to tell Apple's test shop apart); its absence never stops a
 * purchase.
 */
export async function appRecord(store: AppleStore | null | undefined): Promise<string | undefined> {
  if (typeof store?.appTransaction !== "function") return undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const record = await Promise.race([
      Promise.resolve(store.appTransaction()).then(answer => answer?.appTransaction),
      new Promise<undefined>(resolve => { timer = setTimeout(() => resolve(undefined), APP_RECORD_WAIT_MS); }),
    ]);
    return typeof record === "string" && record.length > 0 ? record : undefined;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Asked before Apple's sheet. Only a 200 with a UUID token and a well-formed hash opens it. For Apple's
 * reviewer the caller gives the plugin, and the app's signed record goes too. For everyone else the request is {productId, attempt, account}, where account is the mark of the adult the screen is for.
 */
export async function startPurchase(productId: string, attempt: string, mark: string | null, store: AppleStore | null = null): Promise<Start> {
  const appTransaction = await appRecord(store);
  const reply = await post(APPLE_START_PATH, { productId, attempt, account: mark, ...(appTransaction === undefined ? {} : { appTransaction }) });
  if (!reply) return { kind: "failed" };
  if (reply.status === 401) return { kind: "sign-in" };
  if (reply.status === 409) return { kind: "refused", reason: typeof reply.answer.reason === "string" ? reply.answer.reason : "" };
  const { accountToken, account } = reply.answer;
  if (reply.status !== 200 || typeof account !== "string" || !HASH.test(account)) return { kind: "failed" };
  if (typeof accountToken !== "string" || !UUID.test(accountToken)) return { kind: "unavailable" };
  // Roll-85 Q03 J01-5: the server says this is Apple's reviewer, so the phone must check it is in Apple's test shop
  // straight before the sheet opens (AppleStore.swift), and refuses the purchase otherwise.
  return reply.answer.testShopOnly === true ? { kind: "go", accountToken, account, testShopOnly: true } : { kind: "go", accountToken, account };
}

/** One press of Subscribe (a random UUID, about nobody). Older WebViews have no crypto.randomUUID. */
export function newAttempt(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const RELEASE_TRIES_MS = [0, 1_000, 3_000];
/** Nothing was bought (the sheet was closed or never opened): gives the attempt's place back. False when the server didn't hear, so the attempt goes on.
 * accountToken: the start answer's, so the place is always looked for on the account that held it, whoever is signed in by now. */
export async function releasePurchase(attempt: string, accountToken?: string): Promise<boolean> {
  // Awaited, so a late try can never reach the next press of Subscribe. A lost one would keep the household waiting for 26 hours.
  for (const wait of RELEASE_TRIES_MS) {
    if (wait) await new Promise(resolve => setTimeout(resolve, wait));
    const reply = await post(APPLE_START_PATH, { attempt, cancelled: true, ...(accountToken ? { accountToken } : {}) });
    if (reply && reply.status < 500) return reply.status === 200 && reply.answer.released === true;
  }
  return false;
}

/** The first tries after the approval was asked for. The place is already held (kwa_start), so this only starts its 26 hours again and stops this attempt being used twice. */
const WAITING_TRIES_MS = [0, 2_000, 10_000, 60_000, 300_000];
/** Roll-113 H04 J01-1: Apple waits for somebody's approval, which can take a day. Until then nobody at home can buy another way. */
export async function waitingPurchase(productId: string, attempt: string, mark: string | null): Promise<boolean> {
  for (const wait of WAITING_TRIES_MS) {
    if (wait) await new Promise(resolve => setTimeout(resolve, wait));
    const reply = await post(APPLE_START_PATH, { productId, attempt, account: mark, waiting: true });
    if (reply && reply.status < 500) return reply.status === 200 && reply.answer.held === true;
  }
  return false;
}

/**
 * What one send of a transaction came to:
 *  - recorded: 200 {recorded: true} with a well-formed account (and, where the caller knows who is signed in, that
 *    account), so the app may finish it;
 *  - over: 409 {reason: "over"}: it has ended and its account has gone, so the app may finish it. It opens nothing;
 *  - kept: 409 {recorded: false, reason} (other_account, needs_support), or recorded for another account than the
 *    purchase screen's, or for an account it can't read: keep it;
 *  - unconfirmed: recorded, but the answer names no well-formed account: keep it, finish nothing;
 *  - sign-in: 401, or the server asks to sign in again: keep it and send the person to sign in;
 *  - retry: 5xx, a 404 while the server has no Apple keys, offline: keep it and try again later.
 */
export type Sent = { kind: "recorded" } | { kind: "over" } | { kind: "kept"; reason: string } | { kind: "unconfirmed" } | { kind: "sign-in" } |
  { kind: "retry" };

/** expected: the signed-in account's hash, when the caller knows it (the purchase screen). The server refuses it for anyone else. Null: the server's word. */
export async function sendTransaction(signedTransaction: string, restore = false, expected: string | null = null): Promise<Sent> {
  const reply = await post(APPLE_TRANSACTION_PATH, { signedTransaction, restore, ...(expected === null ? {} : { account: expected }) });
  if (!reply) return { kind: "retry" };
  const reason = typeof reply.answer.reason === "string" ? reply.answer.reason : "";
  if (reply.status === 401 || (reply.status === 409 && reason === "sign_in_again")) return { kind: "sign-in" };
  if (reply.status === 409) return reason === "over" ? { kind: "over" } : { kind: "kept", reason };
  if (reply.status === 200 && reply.answer.recorded === true) {
    const answered = reply.answer.account;
    // Malformed: the purchase screen can't tell it is about this account, so it keeps it as someone else's.
    if (typeof answered !== "string" || !HASH.test(answered)) return expected === null ? { kind: "unconfirmed" } : { kind: "kept", reason: "other_account" };
    return expected === null || expected === answered ? { kind: "recorded" } : { kind: "kept", reason: "other_account" };
  }
  return { kind: "retry" };
}

/** Retry delays: 2 s doubling to at most 5 minutes, for as long as the page is open. */
export const RETRY_FIRST_MS = 2_000;
export const RETRY_MAX_MS = 300_000;
type Delivery = {
  promise: Promise<Sent>; restore: boolean; expected: string | null;
  /** One stop check per caller. Retrying ends only once every caller has stopped (left its page). */
  stops: Set<() => boolean>;
  /** Ends the current wait early: Restore was pressed during a backoff, or another account took over. */
  wake: () => void;
  /** Another account's page asked for the same transaction: this one sends nothing more. */
  replaced: boolean;
};
const delivering = new Map<string, Delivery>();

/**
 * Roll-85 Q02 J01-2: the every-page sync's own interest (AppleTransactionSync), while it is mounted. Every delivery, whoever
 * starts it, carries it, so a purchase made on the purchase screen keeps retrying after that screen closes.
 */
let keeper: (() => boolean) | null = null;
export function keepDeliveries(stopped: (() => boolean) | null): void {
  keeper = stopped;
}

/**
 * Delivers a transaction: retries with backoff while the answer is "retry" and someone still wants it, and finishes it in
 * StoreKit only once recorded, or over. One delivery per transaction (by transactionId) at a time, whoever asks: the purchase
 * screen and AppleTransactionSync never both send it. A later caller's restore and account join the running delivery
 * and go with its next send; a restore pressed during a wait sends it at once. The purchase screen closing stops only
 * its own interest: the every-page sync's keeps the delivery going. Two accounts never share one (roll-144 J01-6): the later one starts
 * its own, without the other's Restore.
 */
export function deliverTransaction(store: AppleStore, signedTransaction: string, restore = false,
  stopped: () => boolean = () => false, expected: string | null = null): Promise<Sent> {
  const key = transactionKey(signedTransaction);
  const running = delivering.get(key);
  if (running && running.expected !== null && expected !== null && running.expected !== expected) {
    running.replaced = true;
    running.wake();
  } else if (running) {
    running.stops.add(stopped);
    if (keeper) running.stops.add(keeper);
    running.expected ??= expected;
    if (restore && !running.restore) {
      running.restore = true;
      running.wake();
    }
    return running.promise;
  }
  const delivery: Delivery = { promise: Promise.resolve({ kind: "retry" }), restore, expected,
    stops: new Set(keeper ? [stopped, keeper] : [stopped]), wake: () => {}, replaced: false };
  const allStopped = () => delivery.replaced || [...delivery.stops].every(stop => stop());
  delivery.promise = (async (): Promise<Sent> => {
    for (let wait = RETRY_FIRST_MS; ; wait = Math.min(wait * 2, RETRY_MAX_MS)) {
      const restoring = delivery.restore;
      const sent = await sendTransaction(signedTransaction, restoring, delivery.expected);
      if (sent.kind === "recorded" || sent.kind === "over") {
        try { await store.finish({ signedTransaction }); } catch { /* Left unfinished: redelivered and recorded again. */ }
        return sent;
      }
      // Restore was pressed while this was on its way, and may be answered differently. Sent once more, as a restore.
      if (sent.kind !== "retry" && delivery.restore && !restoring && !delivery.replaced) continue;
      if (sent.kind !== "retry" || allStopped()) return sent;
      await new Promise<void>(resolve => {
        const timer = setTimeout(resolve, wait);
        delivery.wake = () => { clearTimeout(timer); resolve(); };
      });
      delivery.wake = () => {};
      if (allStopped()) return sent;
    }
  })().finally(() => { if (delivering.get(key) === delivery) delivering.delete(key); });
  delivering.set(key, delivery);
  return delivery.promise;
}

/** J01-7: what one sweep found. Unverified transactions are counted and never sent. */
export type SweepResult = { found: number; recorded: number; unverified: number; signIn: boolean };
let sweeping: { promise: Promise<SweepResult>; stops: Set<() => boolean> } | null = null;

/**
 * J01-7: sends every transaction StoreKit still holds unfinished (bought, renewed, approved after Ask to Buy). A sweep
 * asked for while one is running gets that one, and its stop check joins it: the sweep's deliveries stop only once every
 * caller has stopped.
 */
export function sweepUnfinished(store: AppleStore, stopped: () => boolean = () => false): Promise<SweepResult> {
  if (sweeping) {
    sweeping.stops.add(stopped);
    return sweeping.promise;
  }
  const stops = new Set([stopped]);
  const allStopped = () => [...stops].every(stop => stop());
  const promise = (async (): Promise<SweepResult> => {
    try {
      const { signedTransactions, unverified } = await store.unfinished();
      const results = await Promise.all(signedTransactions.map(jws => deliverTransaction(store, jws, false, allStopped)));
      return { found: signedTransactions.length, recorded: results.filter(r => r.kind === "recorded").length, unverified,
        signIn: results.some(r => r.kind === "sign-in") };
    } catch {
      return { found: 0, recorded: 0, unverified: 0, signIn: false }; // Switched off or unavailable: nothing held, nothing sent.
    }
  })().finally(() => { sweeping = null; });
  sweeping = { promise, stops };
  return promise;
}
