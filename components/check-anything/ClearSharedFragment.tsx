"use client";

import { useEffect } from "react";

/**
 * Signed-out shares to /library/check are redirected to /library, and browsers keep the "#share=" fragment
 * across that redirect. This clears it from the address bar there. It reads nothing and sends nothing.
 */
export function ClearSharedFragment() {
  useEffect(() => {
    if (window.location.hash.startsWith("#share=")) window.history.replaceState(null, "", window.location.pathname);
  }, []);
  return null;
}
