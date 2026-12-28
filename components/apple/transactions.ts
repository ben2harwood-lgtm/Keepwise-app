/**
 * The iPhone app's side of Apple purchases (A7 client, roll-46 J01-5, J01-7, J01-10), against membership's contract:
 *  - POST /api/billing/apple/start {productId} before Apple's sheet: 200 {accountToken, account} gives the
 *    appAccountToken, 409 {reason} means no sheet, 401 means sign in.
 *  - POST /api/billing/apple/transaction {signedTransaction, restore}: 200 {recorded: true, access, until, account}
 *    means finish it, 409 {recorded: false, reason} means keep it and say so, 401 means sign in, 5xx means keep it,
 *    say confirmation is outstanding and retry later.
 * The app finishes a StoreKit transaction only on 200 {recorded: true} whose account is exactly the signed-in
 * account's hash (from the purchase screen, the start answer, or else the server's first answer in this session). Nothing here ever offers another purchase.
 */
import { APPLE_TRANSACTION_PATH, isIosStoreApp } from "../../lib/apple-iap/config";
import { APPLE_START_PATH } from "../../lib/apple-iap/paths";

/** What the iPhone app's StoreKit plugin returns (mobile/ios/App/App/AppleStore.swift). */
export type StoreProduct = { id: string; displayName: string; displayPrice: string; periodUnit: string; periodValue: number };
/** J01-6: distinct outcomes. Only "failed" means nothing was bought. */
export type PurchaseOutcome = "purchased-verified" | "purchased-unverified" | "pending" | "cancelled" | "failed";
type Purchase = { status: PurchaseOutcome; signedTransaction?: string };
type ListenerHandle = { remove(): Promise<void> | void };
export type AppleStore = {
  products(options: { ids: readonly string[] }): Promise<{ products: StoreProduct[] }>;
  purchase(options: { productId: string; appAccountToken: string }): Promise<Purchase>;
  restore(): Promise<{ signedTransactions: string[] }>;
  unfinished(): Promise<{ signedTransactions: string[]; unverified: number }>;
  finish(options: { signedTransaction: string }): Promise<{ finished: boolean }>;
  manageSubscriptions(): Promise<void>;
  // J01-10: Capacitor's registered plugin returns a Promise, the raw native bridge returns the handle itself.
  addListener(event: "transaction", listener: (event: { signedTransaction: string }) => void): Promise<ListenerHandle> | ListenerHandle;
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
const HASH_KEY = "kw-apple-account-hash";

/** The signed-in account's hash, from this session's start answer. Null when unknown. */
export function signedInHash(): string | null {
  try {
    const hash = window.sessionStorage?.getItem(HASH_KEY) ?? null;
    return hash !== null && HASH.test(hash) ? hash : null;
  } catch {
    return null;
  }
}

/** Forgets the hash (signed out, or the server said sign in): the next answer says who is signed in. */
export function forgetHash(): void {
  try { window.sessionStorage?.removeItem(HASH_KEY); } catch { /* No storage: nothing to forget. */ }
}

/** The signed-in account's hash, when the page knows it (the purchase screen) or a start answer gives it. */
export function rememberHash(hash: string): void {
  if (!HASH.test(hash)) return;
  try { window.sessionStorage?.setItem(HASH_KEY, hash); } catch { /* No storage: nothing will be finished. */ }
}

async function post(path: string, body: object): Promise<{ status: number; answer: Record<string, unknown> } | null> {
  try {
    const response = await fetch(path, {
      method: "POST", credentials: "same-origin",
      headers: { "content-type": "application/json" }, body: JSON.stringify(body),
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

/** What the start answer allows: open Apple's sheet with this token, ask to sign in, or no sheet. */
export type Start = { kind: "go"; accountToken: string } | { kind: "sign-in" } | { kind: "refused"; reason: string } | { kind: "unavailable" };

/** Asked before Apple's sheet. Only a 200 with a token and a well-formed hash opens it. */
export async function startPurchase(productId: string): Promise<Start> {
  const reply = await post(APPLE_START_PATH, { productId });
  if (!reply) return { kind: "unavailable" };
  if (reply.status === 401) {
    forgetHash();
    return { kind: "sign-in" };
  }
  if (reply.status === 409) return { kind: "refused", reason: typeof reply.answer.reason === "string" ? reply.answer.reason : "" };
  const { accountToken, account: accountHash } = reply.answer;
  if (reply.status === 200 && typeof accountToken === "string" && accountToken && typeof accountHash === "string" && HASH.test(accountHash)) {
    rememberHash(accountHash);
    return { kind: "go", accountToken };
  }
  return { kind: "unavailable" };
}

/**
 * What one send of a transaction came to:
 *  - recorded: 200 {recorded: true} for the signed-in account's hash, so the app may finish it;
 *  - kept: 409 {recorded: false, reason} (other_account, needs_support), or recorded for another hash: keep it;
 *  - unconfirmed: recorded, but the answer names no account: keep it, finish nothing;
 *  - sign-in: 401, or the server asks to sign in again: keep it and send the person to sign in;
 *  - retry: 5xx, the A7-1 stub's 404 or 501, offline: keep it and try again later.
 */
export type Sent = { kind: "recorded" } | { kind: "kept"; reason: string } | { kind: "unconfirmed" } | { kind: "sign-in" } |
  { kind: "retry" };

export async function sendTransaction(signedTransaction: string, restore = false): Promise<Sent> {
  const reply = await post(APPLE_TRANSACTION_PATH, { signedTransaction, restore });
  if (!reply) return { kind: "retry" };
  const reason = typeof reply.answer.reason === "string" ? reply.answer.reason : "";
  if (reply.status === 401 || (reply.status === 409 && reason === "sign_in_again")) {
    forgetHash();
    return { kind: "sign-in" };
  }
  if (reply.status === 409) return { kind: "kept", reason };
  if (reply.status === 200 && reply.answer.recorded === true) {
    const answered = reply.answer.account;
    const hash = signedInHash();
    if (typeof answered !== "string" || !HASH.test(answered)) return hash === null ? { kind: "unconfirmed" } : { kind: "kept", reason: "other_account" };
    // The server names whoever this request was signed in as. A new session, or a page that can't know, learns it here.
    rememberHash(answered);
    // Someone else was signed in when this page last knew. Kept this once, and finished the next time it is sent.
    return hash === null || hash === answered ? { kind: "recorded" } : { kind: "kept", reason: "other_account" };
  }
  return { kind: "retry" };
}

/** Retry delays: 2 s doubling to at most 5 minutes, for as long as the page is open. */
export const RETRY_FIRST_MS = 2_000;
export const RETRY_MAX_MS = 300_000;
const delivering = new Map<string, Promise<Sent>>();

/**
 * Delivers a transaction: retries with backoff while the answer is "retry" and the page is open, and finishes it in
 * StoreKit only once recorded for the signed-in account. One delivery per transaction at a time, whoever asks.
 */
export function deliverTransaction(store: AppleStore, signedTransaction: string, restore = false,
  stopped: () => boolean = () => false): Promise<Sent> {
  const running = delivering.get(signedTransaction);
  if (running) return running;
  const attempt = (async (): Promise<Sent> => {
    for (let wait = RETRY_FIRST_MS; ; wait = Math.min(wait * 2, RETRY_MAX_MS)) {
      const sent = await sendTransaction(signedTransaction, restore);
      if (sent.kind === "recorded") {
        try { await store.finish({ signedTransaction }); } catch { /* Left unfinished: redelivered and recorded again. */ }
        return sent;
      }
      if (sent.kind !== "retry" || stopped()) return sent;
      await new Promise(resolve => setTimeout(resolve, wait));
      if (stopped()) return sent;
    }
  })().finally(() => delivering.delete(signedTransaction));
  delivering.set(signedTransaction, attempt);
  return attempt;
}

/** J01-7: what one sweep found. Unverified transactions are counted and never sent. */
export type SweepResult = { found: number; recorded: number; unverified: number; signIn: boolean };

/** J01-7: sends every transaction StoreKit still holds unfinished (bought, renewed, approved after Ask to Buy). */
export async function sweepUnfinished(store: AppleStore, stopped: () => boolean = () => false): Promise<SweepResult> {
  try {
    const { signedTransactions, unverified } = await store.unfinished();
    const results = await Promise.all(signedTransactions.map(jws => deliverTransaction(store, jws, false, stopped)));
    return { found: signedTransactions.length, recorded: results.filter(r => r.kind === "recorded").length, unverified,
      signIn: results.some(r => r.kind === "sign-in") };
  } catch {
    return { found: 0, recorded: 0, unverified: 0, signIn: false }; // Switched off or unavailable: nothing held, nothing sent.
  }
}
