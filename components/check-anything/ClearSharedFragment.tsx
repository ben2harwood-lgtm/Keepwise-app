"use client";

import { useEffect } from "react";

/** True where a leftover "#share=" should be cleared: every library page except the checker, which reads it. */
export function shouldClearSharedFragment(pathname: string, hash: string): boolean {
  return hash.startsWith("#share=") && pathname.replace(/\/+$/, "") !== "/library/check";
}

/**
 * Signed-out shares to /library/check are redirected to /library, and browsers keep the "#share=" fragment
 * across that redirect. This clears it from the address bar there. It reads nothing and sends nothing.
 */
export function ClearSharedFragment() {
  useEffect(() => {
    if (shouldClearSharedFragment(window.location.pathname, window.location.hash)) {
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);
    }
  }, []);
  return null;
}
