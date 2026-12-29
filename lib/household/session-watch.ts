import { carryOnOffline, confirmOpened, extendOpened, forgetOffline, offlineAllowed, type CheckSession } from "./browser-privacy";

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
  /**
   * Hands over a way to ask the server now, such as after this page was refreshed. True only when the server itself has
   * answered that this is still the same adult, never for the app's leave to stay open offline (roll-44 Q03 J01-5).
   */
  ask?: (now: () => Promise<boolean>) => void;
  /**
   * The page is hidden because the server did not answer. again asks once more; null once the page is back. kept is
   * false when only a fresh page can ask, so nothing typed here can come back.
   */
  offer?: (again: (() => void) | null, kept?: boolean) => void;
  /** The server has just said that this is still the same adult, whoever asked. */
  confirmed?: () => void;
  /** This sign-in stops within ENDING_MS, or no longer does. */
  ending?: (soon: boolean) => void;
};

/**
 * Closes an open page when its account check runs out, also after a sleep, when timers stand still. First it asks the
 * server once more: a kept sign-in ("Keep me signed in") is renewed and the page carries on, so nobody loses what they
 * are typing to a reload. A sign-in without it stops after its hour. When the server says the adult has signed out,
 * changed or lost library access, the page closes at once. It is asked on every return to the page too, and afresh when
 * a question was already on its way (Q12 J01-4). With no answer then, or at the end, the page is hidden but kept, and
 * comes back once the same adult is confirmed (R73 J01-4, J01-8). A plan opened offline is checked with the server as soon as the phone reconnects. It stays open only for the same adult with
 * library access, so nobody loses what they are typing. Returns the clean-up.
 */
export function watchSession(account: Opened, check: CheckSession, reload: () => void, page: Page = {}): () => void {
  let expires = account.expires;
  let unchecked = account.backup === "";
  let stopped = false;
  // The question on its way, one at a time, and the one waiting to follow it.
  let busy: Promise<boolean> | undefined;
  let next: Promise<boolean> | undefined;
  // The server has answered about the current end time, so there is nothing more to ask until it is up.
  let answered = false;
  // No answer: not before this.
  let retryAt = 0;
  // The last question went unanswered for want of a connection: ask as soon as the device is back online, so a sign-out
  // made elsewhere meanwhile closes the page then, not at the next renewal (Astra roll-96 Q05 J01-3).
  let lost = false;
  // Hidden for want of an answer, and how often it has asked again by itself.
  let hidden = false;
  let tries = 0;
  let told = false;
  let covered = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function wait(longest = RECHECK_MS) {
    clearTimeout(timer);
    const left = expires - Date.now();
    const times = [left, longest];
    if (!unchecked && !answered) times.push(Math.max(left - RENEW_MS, retryAt - Date.now()));
    // Not while unchecked: look() asks the server then instead, so it would come straight back here (roll-80 Q07 J01-5).
    if (account.ends && !told && !unchecked) times.push(left - ENDING_MS);
    timer = setTimeout(look, Math.max(0, Math.min(...times)));
  }
  function cover(hide: boolean) {
    if (covered === hide) return;
    covered = hide;
    page.cover?.(hide);
  }
  /** Only the same adult, with the same access, keeps the page. */
  const kept = (now: Awaited<ReturnType<CheckSession>>) => now !== null && now.owner === account.owner &&
    (account.member === undefined || now.member === account.member);
  /** A new release no longer knows this page's question. Only a fresh page can ask. */
  const unknownQuestion = (failure: unknown) => failure instanceof Error && /was not found on the server/.test(failure.message);
  /** The server's answer. With none, whether only a fresh page can ask, and the app's leave to carry on without one. */
  async function question() {
    let failure: unknown;
    const now = await check().catch((error: unknown) => { failure = error; return undefined; });
    if (now !== undefined) return { now };
    if (unknownQuestion(failure)) return { stale: true };
    return { offline: await offlineAllowed(failure) };
  }
  /** One question at a time. */
  function run(work: () => Promise<boolean>): Promise<boolean> {
    const doing = work().finally(() => { busy = undefined; });
    busy = doing;
    return doing;
  }
  function close() { cover(true); reload(); return false; }
  /** The page is covered at its end even if the server never answers. */
  function hideAtEnd() {
    clearTimeout(timer);
    if (Date.now() >= expires) cover(true);
    else timer = setTimeout(() => cover(true), expires - Date.now());
  }
  function conceal(stale: boolean) {
    hidden = true;
    cover(true);
    page.offer?.(stale ? reload : () => void ask(), !stale);
    clearTimeout(timer);
    if (!stale && tries < RETRIES_MS.length) timer = setTimeout(look, RETRIES_MS[tries++]);
    return false;
  }
  /**
   * The page stays, or comes back. While someone who has just come back to it waits for a newer answer, only that one
   * may uncover it (roll-44 Q03 J01-4). sure: the server said so.
   */
  function stay(sure: boolean, longest?: number) {
    tries = 0;
    if (!next) {
      if (hidden) page.offer?.(null);
      hidden = false;
      // Nobody is looking, so it stays covered until they come back and the server has answered again.
      if (document.visibilityState !== "hidden") cover(false);
    }
    wait(longest);
    if (sure) page.confirmed?.();
    return sure;
  }
  /** The server's answer about a plan opened offline: the page is checked now, and ends when the sign-in does. */
  function checked(now: Awaited<ReturnType<CheckSession>>, asked: number) {
    if (now?.owner !== account.owner || now.member !== true) { forgetOffline(); reload(); return false; }
    // Locked, such as while a sign-out is on its way: nothing to renew, and a reload could cancel it.
    if (!confirmOpened(now, asked)) return stay(false, RETRY_MS);
    unchecked = false;
    answered = false;
    expires = now.expires;
    return stay(true);
  }
  /**
   * Asks the server, and says whether the page may stay. wanted: someone has come back to the page or it was refreshed,
   * so no answer hides it. Otherwise the time is nearly up and there is still time to ask again.
   */
  async function fresh(wanted: boolean): Promise<boolean> {
    // Nothing shows past the end while the answer is on its way.
    hideAtEnd();
    const asked = Date.now();
    const { now, stale = false, offline } = await question();
    if (stopped) return false;
    const over = Date.now() >= expires;
    lost = now === undefined && !stale;
    try {
      if (now === undefined) {
        // Not again at once: the app would ask without pause until the end (roll-44 Q03 J01-10).
        if (offline && !over && !hidden) {
          answered = false;
          retryAt = Date.now() + RENEW_MS / 3;
          return stay(false);
        }
        // The device lock has just been passed, so the page itself carries on: a reload would lose what is typed (Q12 J01-8).
        if (offline && carryOnOffline(offline)) {
          expires = offline.expires;
          unchecked = true;
          return stay(false, navigator.onLine ? RETRY_MS : RECHECK_MS);
        }
        if (over || hidden || wanted) return conceal(stale);
        // Ask again before the time is up. A clock that runs fast asks too early, so the last question is at the end.
        answered = false;
        retryAt = Date.now() + RENEW_MS / 3;
        return stay(false);
      }
      if (unchecked) return checked(now, asked);
      if (!kept(now)) return close();
      if (now!.expires > expires && now!.expires > Date.now() && extendOpened(now!, asked)) {
        expires = now!.expires;
        answered = false;
        if (told) { told = false; page.ending?.(false); }
        return stay(true);
      }
      if (over || (hidden && now!.expires > expires)) return close();
      answered ||= Date.now() >= expires - RENEW_MS;
      return stay(true);
    } catch {
      // The browser has stopped letting us read what is saved, so only a fresh page can tell whose this is (Q12 J01-9).
      return conceal(true);
    }
  }
  /**
   * The same for a plan opened offline, which stays open without a connection until its own window ends. Then, or
   * when the server is reached but can't say, the page is hidden and kept: neither is word that the adult has lost it
   * (roll-80 Q07 J01-4, roll-44 Q03 J01-9).
   */
  async function reconnect(): Promise<boolean> {
    hideAtEnd();
    const asked = Date.now();
    let failure: unknown;
    const now = await check().catch((error: unknown) => { failure = error; return undefined; });
    if (stopped) return false;
    if (now === undefined) {
      const offline = failure instanceof TypeError || !navigator.onLine;
      if (offline && Date.now() >= expires) return conceal(false);
      return offline ? stay(false, navigator.onLine ? RETRY_MS : RECHECK_MS) : conceal(unknownQuestion(failure));
    }
    try { return checked(now, asked); } catch { return conceal(true); }
  }
  /**
   * Ask without hiding anything first: the page was refreshed while the adult is reading, or it is covered already because
   * they had left it. Only a missing answer, or one that they no longer have this page, hides it. A question already on its way was asked before they came back, so another follows it.
   */
  function ask(): Promise<boolean> {
    // Timers stand still in a sleep, so on waking the time may be long up. Nothing shows while the server is asked.
    if (!stopped && Date.now() >= expires) cover(true);
    return next ??= (async () => {
      do await busy; while (busy);
      next = undefined;
      if (stopped) return false;
      tries = 0;
      return run(unchecked && !hidden ? reconnect : () => fresh(true));
    })();
  }
  function look() {
    if (stopped) return;
    const time = Date.now();
    if (busy) { if (time >= expires) cover(true); return; }
    if (hidden) return void run(() => fresh(true));
    if (unchecked) return void run(reconnect);
    if (time >= expires || (!answered && time >= Math.max(expires - RENEW_MS, retryAt))) return void run(() => fresh(false));
    if (account.ends && !told && time >= expires - ENDING_MS) { told = true; page.ending?.(true); }
    wait();
  }
  /** Covered from the moment the tab is out of sight, so whoever opens it next sees nothing until the server says that this
   * is still the same adult: a sign-out elsewhere may never have reached this tab (roll-106 Q05 J01-1). */
  const seen = () => { if (document.visibilityState === "visible") void ask(); else cover(true); };
  // Back online while a check is still on its way: once it ends, this runs again, so a check that then fails for want of
  // the old connection is asked again at once, not at the next renewal (Astra roll-109 Q02 J01-1).
  let onlineQueued = false;
  const online = () => {
    if (busy && !stopped) {
      if (!onlineQueued) { onlineQueued = true; void busy.catch(() => false).then(() => { onlineQueued = false; online(); }); }
      return;
    }
    if (lost && !stopped && !unchecked && !hidden) { lost = false; void run(() => fresh(false)); return; }
    look();
  };
  page.ask?.(ask);
  window.addEventListener("online", online);
  document.addEventListener("visibilitychange", seen);
  if (document.visibilityState === "hidden") cover(true);
  wait(unchecked && navigator.onLine ? RETRY_MS : RECHECK_MS);
  return () => {
    stopped = true;
    clearTimeout(timer);
    // The next page in this tab must not stay hidden.
    cover(false);
    window.removeEventListener("online", online);
    document.removeEventListener("visibilitychange", seen);
  };
}
