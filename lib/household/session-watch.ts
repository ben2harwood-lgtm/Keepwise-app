import { confirmOpened, forgetOffline, type CheckSession } from "./browser-privacy";

/** A plan opened offline (its download key is empty) is checked with the server at least this often once open. */
export const RECHECK_MS = 60 * 60 * 1000;
/** "Online" can be announced before requests get through. */
const RETRY_MS = 30_000;
type Opened = { owner: string; backup: string; expires: number };

/**
 * Closes an open page when its account check runs out, also after a sleep, when timers stand still. A plan opened
 * offline is checked with the server as soon as the phone reconnects. It stays open only for the same adult with
 * library access, so nobody loses what they are typing. Returns the clean-up.
 */
export function watchSession(account: Opened, check: CheckSession, reload: () => void): () => void {
  let expires = account.expires;
  let unchecked = account.backup === "";
  let checking = false;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function wait(longest = RECHECK_MS) {
    clearTimeout(timer);
    timer = setTimeout(look, Math.min(expires - Date.now(), longest));
  }
  async function look() {
    if (stopped) return;
    if (Date.now() >= expires) { reload(); return; }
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
