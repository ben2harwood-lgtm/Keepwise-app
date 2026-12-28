"use client";

import React, { useEffect } from "react";
import { memberButton } from "../../lib/member/ui";

/** Calls back when someone switches tab or app, locks the screen or leaves the page. Returns a function that stops listening. */
export function whenLeft(callback: () => void) {
  const hidden = () => { if (document.visibilityState === "hidden") callback(); };
  document.addEventListener("visibilitychange", hidden);
  window.addEventListener("pagehide", callback);
  return () => {
    document.removeEventListener("visibilitychange", hidden);
    window.removeEventListener("pagehide", callback);
  };
}

/**
 * Someone else may be able to see this screen, so nothing from the household map shows until it's asked for, and leaving hides it again.
 * Show this whatever the map holds: a missing button would say that nothing matches.
 */
export function MapChoice({ what, shown, found, onChange }: { what: "apps" | "devices"; shown: boolean; found: boolean; onChange: (shown: boolean) => void }) {
  useEffect(() => shown ? whenLeft(() => onChange(false)) : undefined, [shown, onChange]);
  return <div className="no-print">
    <p role="status">{!shown
      ? what === "apps"
        ? <>We can put the apps on your household map first. Anyone who can see this screen will see which ones they are.</>
        : <>We can put guides and tools that match your children’s devices first. Anyone who can see this screen may be able to tell which devices your children use.</>
      : found
        ? <>{what === "apps" ? "The apps on your household map come first." : "We’ve put guides and tools that match your children’s devices first."} We read the map saved in this browser. This page doesn’t send it anywhere.</>
        : <>We didn’t find any matching {what} for a child on a household map in this browser.</>}</p>
    <button type="button" className="button button-secondary" style={memberButton} onClick={() => onChange(!shown)}>{shown ? "Hide my household details" : "Use my household map"}</button>
  </div>;
}
