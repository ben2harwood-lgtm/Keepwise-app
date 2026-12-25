import { confirmOpened, extendOpened, forgetOffline, type CheckSession } from "./browser-privacy";

/** A plan opened offline (its download key is empty) is checked with the server at least this often once open. */
export const RECHECK_MS = 60 * 60 * 1000;
/** "Online" can be announced before requests get through. */
const RETRY_MS = 30_000;
/** Ask for more time this long before the end. middleware.ts renews a kept sign-in in its last minute, never sooner. */
export const RENEW_MS = 45_000;
/** How long before the end an adult is told this sign-in stops. */
export const ENDING_MS = 5 * 60_000;
type Opened = { owner: string; backup: string; expires: number; ends?: boolean };
type Page = {
  /** Hide the page while asking, once the time is already up. */
  cover?: (hidden: boolean) => void;
  /** This sign-in stops within ENDING_MS. */
  ending?: () => void;
};

/**
 * Closes an open page when its account check runs out, also after a sleep, when timers stand still. First it asks the
 * server once more: a kept sign-in ("Keep me signed in") is renewed and the page carries on, so nobody loses what they
 * are typing to a reload. A sign-in without it stops after its hour. A plan opened
 * offline is checked with the server as soon as the phone reconnects. It stays open only for the same adult with
 * library access, so nobody loses what they are typing. Returns the clean-up.
 */
export function watchSession(account: Opened, check: CheckSession, reload: () => void, page: Page = {}): () => void {
  let expires = account.expires;
  let unchecked = account.backup === "";
  let checking = false;
  let stopped = false;
  // The server has answered about the current end time, so there is nothing more to ask before it.
  let answered = false;
  let told = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function wait(longest = RECHECK_MS) {
    clearTimeout(timer);
    const left = expires - Date.now();
    const next = [left, longest];
    if (!unchecked && !answered) next.push(left - RENEW_MS);
    if (account.ends && !told) next.push(left - ENDING_MS);
    timer = setTimeout(look, Math.max(0, Math.min(...next)));
  }
  /** Only the same adult, with the same access, keeps the page. */
  async function renew() {
    checking = true;
    const over = Date.now() >= expires;
    if (over) page.cover?.(true);
    const asked = Date.now();
    const now = await check().catch(() => undefined);
    checking = false;
    if (stopped) return;
    if (now && now.expires > expires && now.expires > Date.now() && extendOpened(now, asked)) {
      expires = now.expires;
      if (over) page.cover?.(false);
      wait();
      return;
    }
    if (Date.now() >= expires) { reload(); return; }
    // No answer: ask again before the time is up.
    answered = now !== undefined;
    wait(RENEW_MS / 3);
  }
  async function look() {
    if (stopped) return;
    if (!unchecked && !answered && !checking && Date.now() >= expires - RENEW_MS) return renew();
    if (Date.now() >= expires) { if (unchecked || !checking) reload(); return; }
    if (account.ends && !told && Date.now() >= expires - ENDING_MS) { told = true; page.ending?.(); }
    if (unchecked && !checking) {
      checking = true;
      const asked = Date.now();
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
  const seen = () => { if (document.visibilityState === "visible") void look(); };
  window.addEventListener("online", look);
  document.addEventListener("visibilitychange", seen);
  wait(unchecked && navigator.onLine ? RETRY_MS : RECHECK_MS);
  return () => {
    stopped = true;
    clearTimeout(timer);
    window.removeEventListener("online", look);
    document.removeEventListener("visibilitychange", seen);
  };
}
