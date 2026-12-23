"use client";
import React, { useEffect } from "react";

/** The same neutral page as the sharing tool's quick exit (components/sync/HelpIfWorried.tsx). */
const LEAVE_TO = "https://www.bbc.co.uk/weather";

/** The store apps open other sites in the phone's browser and leave this page showing, so there we go to KeepWise's first page. */
const leaveTo = () => (document.documentElement.dataset.app === "1" ? "/" : LEAVE_TO);

/** A jump within the page, from an ordinary click. */
const jumpTarget = (event: MouseEvent) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null;
  return link?.getAttribute("href") ?? null;
};

/**
 * Clears the screen and leaves for a neutral page, which takes this one's place in the tab. While it is on a page,
 * that page's own jump links don't add steps to the tab either. Otherwise Back would return here.
 *
 * It is an ordinary link first, so it still leaves when scripts don't run, though Back then returns here.
 * It doesn't clear the browser history, and the card says so.
 */
export function LeavePage({ className, children }: { className?: string; children: React.ReactNode }) {
  useEffect(() => {
    const jump = (event: MouseEvent) => {
      const target = jumpTarget(event);
      if (!target) return;
      event.preventDefault();
      // Replacing the address clears the state Next keeps for this page. Without it, Back from another page changes only the address.
      const state = window.history.state;
      window.location.replace(target);
      window.history.replaceState(state, "");
    };
    document.addEventListener("click", jump);
    return () => document.removeEventListener("click", jump);
  }, []);

  return (
    <a
      className={className}
      href={LEAVE_TO}
      rel="noreferrer"
      onClick={(event) => {
        event.preventDefault();
        document.documentElement.style.display = "none";
        window.location.replace(leaveTo());
      }}
    >
      {children}
    </a>
  );
}
