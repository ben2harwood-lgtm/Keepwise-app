"use client";
import React from "react";

/** The same neutral page as the sharing tool's quick exit (components/sync/HelpIfWorried.tsx). */
const LEAVE_TO = "https://www.bbc.co.uk/weather";

/**
 * Leaves for a neutral page and takes this one's place in the tab, so the Back button doesn't return to it.
 * It is an ordinary link first, so it still leaves when scripts don't run. It doesn't clear the browser history,
 * and the card says so.
 */
export function LeavePage({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <a
      className={className}
      href={LEAVE_TO}
      rel="noreferrer"
      onClick={(event) => {
        event.preventDefault();
        window.location.replace(LEAVE_TO);
      }}
    >
      {children}
    </a>
  );
}
