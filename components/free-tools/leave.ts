/** A neutral page to leave to. Leaving does not clear browser history or call logs, and each screen says so. */
export const LEAVE_TO = "https://www.bbc.co.uk/weather";

/** How long the blank screen waits for the next page before it offers a link instead. */
export const STALLED_AFTER = 4000;
export const STALLED_LINK = "Open another page";

/**
 * Clears the screen, then puts a neutral page in this one's place in the tab, so Back doesn't return here.
 * The store apps open other sites in the phone's browser and leave this page showing, so there we go to KeepWise's first page.
 *
 * If the next page never comes, the screen would stay blank. After a wait it shows one plain link and nothing else: the
 * words that were here are taken off the page. If the page's own scripts arrive late and draw them again, they are taken off
 * before the screen changes. EarlyLeave.tsx does the same before the scripts load.
 */
export function leaveNow() {
  const root = document.documentElement;
  const to = root.dataset.app === "1" ? "/" : LEAVE_TO;
  root.style.display = "none";
  window.setTimeout(() => {
    const link = document.createElement("a");
    link.href = to;
    link.rel = "noreferrer";
    link.textContent = STALLED_LINK;
    link.onclick = (event) => {
      event.preventDefault();
      window.location.replace(to);
    };
    const show = () => {
      if (document.title !== STALLED_LINK) document.title = STALLED_LINK;
      if (document.body.childNodes.length !== 1 || document.body.firstChild !== link) {
        document.body.replaceChildren(link);
        link.focus();
      }
    };
    show();
    new MutationObserver(show).observe(document, { childList: true, subtree: true });
    root.style.display = "";
    link.focus();
  }, STALLED_AFTER);
  window.location.replace(to);
}
