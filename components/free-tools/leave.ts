declare global {
  interface Window { kwLeaving?: boolean; kwToHelp?: boolean; kwNext?: string; kwBefore?: { state: unknown; url: string } }
}

/** A neutral page to leave to. Leaving does not clear browser history or call logs, and each screen says so. */
export const LEAVE_TO = "https://www.bbc.co.uk/weather";

export const STALLED_LINK = "Open another page";

/**
 * The history state key a page uses when it adds steps to the tab for its own screens: how many there are below this one.
 * Leaving goes back over them first. Otherwise Back, or Forward, from the neutral page would return to one of them.
 */
export const STEPS_KEY = "kwSteps";

/** How long the browser has to get back to the first step. It can be slow, and it can ignore the call altogether. */
const BACK_MS = 1500;

/**
 * Goes back to the page's first step, gives it the address of KeepWise's first page, and opens `next` after it. That clears
 * the steps ahead too, which replacing the address can't do. Called on the prototype, because Next changes its own copy.
 * Only the first step is cleared this way: clearing another by mistake would leave the ones behind it. If the browser never
 * gets there, this leaves from where it is, and still does it properly if the browser arrives late.
 * Two presses never go back twice, which would pass the first step: the second only changes where the first one ends up.
 */
export function leaveOver(steps: number, next: string) {
  if (window.kwNext) { window.kwNext = next; return; }
  window.kwNext = next;
  const out = () => {
    next = window.kwNext ?? next;
    window.kwNext = undefined;
    // If `next` never comes, a page that is still in use can put its own step back.
    if (window.history.state) window.kwBefore = { state: window.history.state, url: window.location.href };
    // Opening the address a page already has replaces it and keeps the steps ahead, so in the apps this one differs by "?".
    History.prototype.replaceState.call(window.history, null, "", next === "/" ? "/?" : "/");
    window.location.assign(next);
  };
  // Back may bring this cleared page out of the browser's memory. It then loads what its address says.
  window.addEventListener("pageshow", (event) => { if (event.persisted) window.location.reload(); });
  if (!steps) { out(); return; }
  const arrived = () => {
    if (window.history.state?.[STEPS_KEY]) return;
    window.removeEventListener("popstate", arrived);
    clearTimeout(late);
    out();
  };
  const late = setTimeout(() => {
    out();
    // If `next` never comes, a press of Back much later is the reader's own.
    setTimeout(() => window.removeEventListener("popstate", arrived), BACK_MS);
  }, BACK_MS);
  window.addEventListener("popstate", arrived);
  window.history.go(-steps);
}

/**
 * Emergency help has its own way out, and Back from wherever that goes must not find the page before it. So on a page with
 * a quick exit, going there leaves that page's steps behind first. A new tab or window leaves the page where it is.
 * EarlyLeave.tsx does the same before the scripts load.
 */
export function toHelp(event: MouseEvent) {
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
  if (!link || link.target === "_blank" || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (link.origin !== window.location.origin || link.pathname.replace(/\/$/, "") !== "/emergency") return;
  event.preventDefault();
  window.kwToHelp = true;
  leaveOver(Number(window.history.state?.[STEPS_KEY] ?? 0), link.href);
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
