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

const WORDS = {
  apps: {
    offer: "We can use your household map to put your children’s apps first in this comparison. Anyone who can see this screen will see which ones they are.",
    found: "In this comparison, apps listed for your children on your household map come first.",
    none: "We didn’t find any matching apps for a child on a household map in this browser.",
    unread: "We couldn’t read your household map in this browser, so we couldn’t check for matching apps.",
  },
  devices: {
    offer: "We can put guides and tools that match your children’s devices first. Anyone who can see this screen may be able to tell which devices your children use.",
    found: "We’ve put guides and tools that match your children’s devices first.",
    none: "We didn’t find any matching devices for a child on a household map in this browser.",
    unread: "We couldn’t read your household map in this browser, so we couldn’t check for matching devices.",
  },
};

/**
 * Someone else may be able to see this screen, so nothing from the household map shows until it's asked for, and leaving hides it again.
 * Show this whatever the map holds, and when it can't be read: a missing button or an early message would give that away.
 */
export function MapChoice({ what, shown, found, unread, onChange }: { what: keyof typeof WORDS; shown: boolean; found: boolean; unread: boolean; onChange: (shown: boolean) => void }) {
  useEffect(() => shown ? whenLeft(() => onChange(false)) : undefined, [shown, onChange]);
  const words = WORDS[what];
  return <div className="no-print">
    <p role="status">{!shown ? words.offer
      : unread ? words.unread
        : found ? <>{words.found} We read the map saved in this browser. This page doesn’t send it anywhere.</>
          : words.none}</p>
    <button type="button" className="button button-secondary" style={memberButton} onClick={() => onChange(!shown)}>{shown ? "Hide my household details" : "Use my household map"}</button>
  </div>;
}
