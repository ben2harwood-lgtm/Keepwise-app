import { confirmOpened, extendOpened, forgetOffline, offlineAllowed, type CheckSession } from "./browser-privacy";

/** A plan opened offline (its download key is empty) is checked with the server at least this often once open. */
export const RECHECK_MS = 60 * 60 * 1000;
/** "Online" can be announced before requests get through. */
const RETRY_MS = 30_000;
/** After a check with no answer the hidden page asks again this many times by itself, then waits for the adult. */
const RETRIES_MS = [2_000, 5_000, 10_000];
/** Ask for more time this long before the end. middleware.ts renews a kept sign-in in its last minute, never sooner. */
export const RENEW_MS = 45_000;
/** How long before the end an adult is told this sign-in stops. */
export const ENDING_MS = 5 * 60_000;
type Opened = { owner: string; backup: string; expires: number; member?: boolean; ends?: boolean };
type Page = {
  /** Hide the page while asking, once the time is already up. */
  cover?: (hidden: boolean) => void;
  /** Hands over a way to ask the server now, such as after this page was refreshed. */
  ask?: (now: () => void) => void;
  /**
   * The page is hidden because the server did not answer. again asks once more; null once the page is back. kept is
   * false when only a fresh page can ask, so nothing typed here can come back.
   */
  offer?: (again: (() => void) | null, kept?: boolean) => void;
  /** This sign-in stops within ENDING_MS, or no longer does. */
  ending?: (soon: boolean) => void;
};

/**
 * Closes an open page when its account check runs out, also after a sleep, when timers stand still. First it asks the
 * server once more: a kept sign-in ("Keep me signed in") is renewed and the page carries on, so nobody loses what they
 * are typing to a reload. A sign-in without it stops after its hour. When the server says the adult has signed out,
 * changed or lost library access, the page closes at once. It is asked on every return to the page too. With no answer
 * then, or at the end, the page is hidden but kept, and comes back once the same adult is confirmed (R73 J01-4, J01-8).
 * A plan opened
 * offline is checked with the server as soon as the phone reconnects. It stays open only for the same adult with
 * library access, so nobody loses what they are typing. Returns the clean-up.
 */
export function watchSession(account: Opened, check: CheckSession, reload: () => void, page: Page = {}): () => void {
  let expires = account.expires;
  let unchecked = account.backup === "";
  let checking = false;
  let stopped = false;
  // The server has answered about the current end time, so there is nothing more to ask until it is up.
  let answered = false;
  // No answer: not before this.
  let retryAt = 0;
  let asked = Date.now();
  // Hidden for want of an answer, and how often it has asked again by itself.
  let hidden = false;
  let tries = 0;
  let told = false;
  let covered = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function wait(longest = RECHECK_MS) {
    clearTimeout(timer);
    const left = expires - Date.now();
    const next = [left, longest];
    if (!unchecked && !answered) next.push(Math.max(left - RENEW_MS, retryAt - Date.now()));
    if (account.ends && !told) next.push(left - ENDING_MS);
    timer = setTimeout(look, Math.max(0, Math.min(...next)));
  }
  function cover(hidden: boolean) {
    if (covered === hidden) return;
    covered = hidden;
    page.cover?.(hidden);
  }
  /** Only the same adult, with the same access, keeps the page. */
  const kept = (now: Awaited<ReturnType<CheckSession>>) => now !== null && now.owner === account.owner &&
    (account.member === undefined || now.member === account.member);
  /** The server's answer, or undefined for none. "offline" is none too, where the app may keep the plan open without one. */
  async function question() {
    checking = true;
    asked = Date.now();
    let failure: unknown;
    try {
      const now = await check().catch((error: unknown) => { failure = error; return undefined; });
      // A new release no longer knows this page's question. Only a fresh page can ask.
      if (now === undefined && failure instanceof Error && /was not found on the server/.test(failure.message)) return "stale" as const;
      return now === undefined && await offlineAllowed(failure) ? "offline" as const : now;
    } finally { checking = false; }
  }
  function close() { cover(true); reload(); }
  function conceal(stale: boolean) {
    hidden = true;
    cover(true);
    page.offer?.(stale ? reload : () => void again(), !stale);
    clearTimeout(timer);
    if (!stale && tries < RETRIES_MS.length) timer = setTimeout(again, RETRIES_MS[tries++]);
  }
  async function again() {
    if (stopped || checking) return;
    clearTimeout(timer);
    const now = await question();
    if (stopped) return;
    if (now === undefined || now === "stale" || now === "offline") return conceal(now === "stale");
    if (!now || !kept(now) || now.expires <= Date.now() || (now.expires > expires && !extendOpened(now, asked))) return close();
    expires = Math.max(expires, now.expires);
    hidden = answered = false;
    tries = 0;
    if (told) { told = false; page.ending?.(false); }
    cover(false);
    page.offer?.(null);
    wait();
  }
  async function renew() {
    const over = Date.now() >= expires;
    // Nothing shows past the end while the answer is on its way.
    clearTimeout(timer);
    if (over) cover(true);
    else timer = setTimeout(() => cover(true), expires - Date.now());
    const now = await question();
    if (stopped) return;
    const silent = now === undefined || now === "stale" || now === "offline";
    if (!silent && now && now.expires > expires && now.expires > Date.now() && extendOpened(now, asked)) {
      expires = now.expires;
      answered = false;
      if (told) { told = false; page.ending?.(false); }
      cover(false);
      wait();
      return;
    }
    // Only an answer closes the page. In the app a fresh page may still open offline, after the device lock.
    if (silent ? now === "offline" && over : over || !kept(now)) return close();
    if (silent && over) return conceal(now === "stale");
    // No answer: ask again before the time is up. A clock that runs fast asks too early, so the last question is at the end.
    answered = !silent;
    retryAt = Date.now() + RENEW_MS / 3;
    wait();
  }
  /** Ask without hiding anything: the adult is reading. Only a missing answer, or one that they no longer have this page, hides it. */
  async function ask() {
    if (stopped || checking) return void look();
    if (hidden) { tries = 0; return again(); }
    if (unchecked || Date.now() >= expires - RENEW_MS) return void look();
    const now = await question();
    if (stopped) return;
    if (now === undefined || now === "stale") return conceal(now === "stale");
    if (now !== "offline" && !kept(now)) return close();
    void look();
  }
  async function look() {
    if (stopped) return;
    if (hidden) { if (!checking) void again(); return; }
    const time = Date.now();
    if (!unchecked) {
      if (checking) { if (time >= expires) cover(true); return; }
      if (time >= expires || (!answered && time >= Math.max(expires - RENEW_MS, retryAt))) return renew();
    } else if (time >= expires) { reload(); return; }
    if (account.ends && !told && time >= expires - ENDING_MS) { told = true; page.ending?.(true); }
    if (unchecked && !checking) {
      checking = true;
      asked = Date.now();
      const now = await check().catch((error: unknown) => error instanceof TypeError || !navigator.onLine ? "offline" as const : "refused" as const);
      checking = false;
      if (stopped) return;
      if (now === "offline") { wait(navigator.onLine ? RETRY_MS : RECHECK_MS); return; }
      // The server answered but not with a check, such as after a new release. A fresh page asks properly.
      if (now === "refused") { reload(); return; }
      if (now?.owner !== account.owner || now.member !== true) { forgetOffline(); reload(); return; }
      // Locked, such as while a sign-out is on its way: nothing to renew, and a reload could cancel it.
      if (!confirmOpened(now, asked)) { wait(RETRY_MS); return; }
      unchecked = false;
      expires = now.expires;
    }
    wait();
  }
  const seen = () => { if (document.visibilityState === "visible") void ask(); };
  page.ask?.(() => { void ask(); });
  window.addEventListener("online", look);
  document.addEventListener("visibilitychange", seen);
  wait(unchecked && navigator.onLine ? RETRY_MS : RECHECK_MS);
  return () => {
    stopped = true;
    clearTimeout(timer);
    // The next page in this tab must not stay hidden.
    cover(false);
    window.removeEventListener("online", look);
    document.removeEventListener("visibilitychange", seen);
  };
}
