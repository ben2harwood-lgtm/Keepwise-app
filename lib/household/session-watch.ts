import { confirmOpened, extendOpened, forgetOffline, type CheckSession } from "./browser-privacy";

/** A plan opened offline (its download key is empty) is checked with the server at least this often once open. */
export const RECHECK_MS = 60 * 60 * 1000;
/** "Online" can be announced before requests get through. */
const RETRY_MS = 30_000;
/** Coming back to the page asks again when the last answer is older than this: another device may have signed out. */
export const SEEN_MS = 60_000;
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
  /** This sign-in stops within ENDING_MS, or no longer does. */
  ending?: (soon: boolean) => void;
};

/**
 * Closes an open page when its account check runs out, also after a sleep, when timers stand still. First it asks the
 * server once more: a kept sign-in ("Keep me signed in") is renewed and the page carries on, so nobody loses what they
 * are typing to a reload. A sign-in without it stops after its hour. When the server says the adult has signed out,
 * changed or lost library access, the page closes at once. A plan opened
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
  async function renew() {
    checking = true;
    asked = Date.now();
    const over = asked >= expires;
    // Nothing shows past the end while the answer is on its way.
    clearTimeout(timer);
    if (over) cover(true);
    else timer = setTimeout(() => cover(true), expires - asked);
    const now = await check().catch(() => undefined);
    checking = false;
    if (stopped) return;
    if (now && now.expires > expires && now.expires > Date.now() && extendOpened(now, asked)) {
      expires = now.expires;
      answered = false;
      if (told) { told = false; page.ending?.(false); }
      cover(false);
      wait();
      return;
    }
    if (over || (now !== undefined && !kept(now))) { cover(true); reload(); return; }
    // No answer: ask again before the time is up. A clock that runs fast asks too early, so the last question is at the end.
    answered = now !== undefined;
    retryAt = Date.now() + RENEW_MS / 3;
    wait();
  }
  /** Ask without hiding anything: the adult is reading. Only a clear answer that they no longer have this page closes it. */
  async function ask() {
    if (stopped || unchecked || checking || Date.now() >= expires - RENEW_MS) return void look();
    checking = true;
    asked = Date.now();
    const now = await check().catch(() => undefined);
    checking = false;
    if (stopped) return;
    if (now !== undefined && !kept(now)) { cover(true); reload(); return; }
    void look();
  }
  async function look() {
    if (stopped) return;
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
  const seen = () => { if (document.visibilityState === "visible") void (Date.now() - asked >= SEEN_MS ? ask() : look()); };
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
