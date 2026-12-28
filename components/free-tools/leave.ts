declare global {
  interface Window { kwLeaving?: boolean }
}

/** A neutral page to leave to. Leaving does not clear browser history or call logs, and each screen says so. */
export const LEAVE_TO = "https://www.bbc.co.uk/weather";

export const STALLED_LINK = "Open another page";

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
  window.location.replace(to ?? next);
}
