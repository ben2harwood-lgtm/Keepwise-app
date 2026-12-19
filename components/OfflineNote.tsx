"use client";

import React, { useEffect, useState } from "react";

/**
 * Red-team 18 Dec 2026 (first-phone D7): there is no offline copy of /plan, so a reload with no connection shows the
 * browser's own error page. While this tab is offline, say so plainly and keep the parent on the page they have.
 */
export const OFFLINE_PLAN =
  "You're offline. Your plan stays on this screen: don't reload or close this tab until you're back online. You can still print it.";
export const OFFLINE_QUESTIONS =
  "You're offline. Your answers are still here. When you're back online, tap the last button again to see your plan.";

/** True while the browser reports no connection. Starts online so the server and first render agree. */
export function useOffline(): boolean {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return offline;
}

export function OfflineNote({ text = OFFLINE_PLAN }: { text?: string }) {
  const offline = useOffline();
  return offline ? <p className="fp-problem" role="status" data-offline>{text}</p> : null;
}
