/** A neutral page to leave to. Leaving does not clear browser history or call logs, and each screen says so. */
export const LEAVE_TO = "https://www.bbc.co.uk/weather";

/**
 * Clears the screen, then puts a neutral page in this one's place in the tab, so Back doesn't return here.
 * The store apps open other sites in the phone's browser and leave this page showing, so there we go to KeepWise's first page.
 */
export function leaveNow() {
  const app = document.documentElement.dataset.app === "1";
  document.documentElement.style.display = "none";
  window.location.replace(app ? "/" : LEAVE_TO);
}
