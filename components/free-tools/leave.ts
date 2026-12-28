declare global {
  interface Window { kwLeaving?: boolean }
}

/** A neutral page to leave to. Leaving does not clear browser history or call logs, and each screen says so. */
export const LEAVE_TO = "https://www.bbc.co.uk/weather";

export const STALLED_LINK = "Open another page";

/**
 * The history state key a page uses when it adds steps to the tab for its own screens: how many there are below this one.
 * Leaving goes back over them first. Otherwise Back, or Forward, from the neutral page would return to one of them.
 */
export const STEPS_KEY = "kwSteps";

/**
 * Goes back to the page's first step, gives it the address of KeepWise's first page, and opens `next` after it. That clears
 * the steps ahead too, which replacing the address can't do. Called on the prototype, because Next changes its own copy.
 */
function leaveOver(steps: number, next: string) {
  let done = false;
  const out = () => {
    if (done) return;
    done = true;
    // Opening the address a page already has replaces it and keeps the steps ahead, so in the apps this one differs by "?".
    History.prototype.replaceState.call(window.history, null, "", next === "/" ? "/?" : "/");
    window.location.assign(next);
  };
  // Back may bring this cleared page out of the browser's memory. It then loads what its address says.
  window.addEventListener("pageshow", (event) => { if (event.persisted) window.location.reload(); });
  if (!steps) { out(); return; }
  window.addEventListener("popstate", out, { once: true });
  setTimeout(out, 500);
  window.history.go(-steps);
}

/**
 * Puts one plain link in place of everything on the screen, then a neutral page in this one's place in the tab, so Back
 * doesn't return here. The link is there in case that page is slow or never comes. The words that were here are taken off
 * the page: if the page's own scripts arrive late and draw them again, they are taken off before the screen changes.
 * The store apps open other sites in the phone's browser and leave this page showing, so there we go to KeepWise's first page.
 * When `to` opens there instead, the link still leads back into KeepWise.
 * EarlyLeave.tsx does the same before the scripts load. Both can hear the same press while the scripts take over, so the
 * first one to act says so on the window and the other does nothing. Otherwise each would keep replacing the other's link.
 */
export function leaveNow(to?: string) {
  const next = document.documentElement.dataset.app === "1" ? "/" : LEAVE_TO;
  if (window.kwLeaving) return;
  window.kwLeaving = true;
  const link = document.createElement("a");
  link.href = next;
  link.rel = "noreferrer";
  link.textContent = STALLED_LINK;
  // The first press tries the same way again, which keeps Back from returning here. If that fails too, it is an ordinary link.
  link.addEventListener("click", (event) => {
    event.preventDefault();
    window.location.replace(next);
  }, { once: true });
  const show = () => {
    if (document.title !== STALLED_LINK) document.title = STALLED_LINK;
    if (document.body.childNodes.length !== 1 || document.body.firstChild !== link) {
      document.body.replaceChildren(link);
      link.focus();
    }
  };
  show();
  new MutationObserver(show).observe(document, { childList: true, characterData: true, subtree: true });
  const steps: unknown = window.history?.state?.[STEPS_KEY];
  if (typeof steps === "number") leaveOver(steps, to ?? next);
  else window.location.replace(to ?? next);
}
