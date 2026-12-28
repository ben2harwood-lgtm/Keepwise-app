"use client";

import React, { useEffect } from "react";
import { memberButton } from "../../lib/member/ui";

/** Someone else may be able to see this screen, so nothing from the household map shows until it's asked for, and leaving hides it again. */
export function MapChoice({ what, shown, onChange }: { what: "apps" | "devices"; shown: boolean; onChange: (shown: boolean) => void }) {
  useEffect(() => {
    if (!shown) return;
    const hide = () => onChange(false);
    window.addEventListener("pagehide", hide);
    return () => window.removeEventListener("pagehide", hide);
  }, [shown, onChange]);
  return <div className="no-print">
    <p role="status">{shown
      ? <>The {what} on your household map come first. We read the map saved in this browser. This page doesn’t send it anywhere.</>
      : <>We can put the {what} on your household map first. Anyone who can see this screen will see which ones they are.</>}</p>
    <button type="button" className="button button-secondary" style={memberButton} onClick={() => onChange(!shown)}>{shown ? "Hide my household details" : "Use my household map"}</button>
  </div>;
}
