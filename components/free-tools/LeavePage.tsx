"use client";
import React, { useEffect } from "react";
import { LEAVE_TO, leaveNow } from "./leave";

declare global {
  interface Window { kwEarlyLeave?: (event: MouseEvent) => void }
}

/** A jump within the page, from an ordinary click. */
const jumpTarget = (event: MouseEvent) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null;
  return link?.getAttribute("href") ?? null;
};

/**
 * Clears the screen and leaves for a neutral page, which takes this one's place in the tab. While it is on a page,
 * that page's own jump links don't add steps to the tab either. Otherwise Back would return here.
 * On a slow connection EarlyLeave (EarlyLeave.tsx) does the same until this takes over.
 *
 * It is an ordinary link first, so it still leaves when scripts don't run, though Back then returns here.
 * It doesn't clear the browser history, and the card says so. `to` is for a page whose words name where it goes, in the apps too. It is on the link as well, so EarlyLeave goes there.
 */
export function LeavePage({ className, to, children }: { className?: string; to?: string; children: React.ReactNode }) {
  useEffect(() => {
    if (window.kwEarlyLeave) document.removeEventListener("click", window.kwEarlyLeave);
    const jump = (event: MouseEvent) => {
      // A link the page has already dealt with itself, such as one that only moves the focus, is left alone.
      const target = event.defaultPrevented ? null : jumpTarget(event);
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
      data-leave={to ?? ""}
      onClick={(event) => {
        event.preventDefault();
        leaveNow(to);
      }}
    >
      {children}
    </a>
  );
}
