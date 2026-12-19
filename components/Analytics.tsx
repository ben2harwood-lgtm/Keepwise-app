"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { measurementEnabled, track } from "../lib/events";
import { funnelEnabled } from "../lib/funnel";
import { watchTool } from "../lib/funnel-client";
import { isStoreApp } from "../lib/store-app";

function ToolCounts() {
  const pathname = usePathname();
  useEffect(() => watchTool(pathname), [pathname]);
  return null;
}

/** Analytics stays inert while the event route is outside the launch list. */
export function Analytics() {
  const domain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;
  const storeApp = typeof window !== "undefined" && isStoreApp(window.navigator.userAgent);

  useEffect(() => {
    if (storeApp || !measurementEnabled() || funnelEnabled()) return;
    let sessionId: string | undefined;
    try {
      sessionId = sessionStorage.getItem("bsid") ?? undefined;
      if (!sessionId) {
        sessionId =
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : String(Math.random()).slice(2);
        sessionStorage.setItem("bsid", sessionId);
        // First page of the session → a single visit event.
        void track({ type: "visit", sessionId });
      }
    } catch {
      // sessionStorage unavailable (private mode etc.) — skip silently.
    }
  }, [storeApp]);

  if (storeApp || !measurementEnabled()) return null;
  if (funnelEnabled()) return <ToolCounts />;
  // Next can preload afterInteractive scripts during SSR, before we know the app user agent.
  if (!domain || typeof window === "undefined") return null;

  return (
    <Script
      defer
      data-domain={domain}
      src="https://plausible.io/js/script.js"
      strategy="afterInteractive"
    />
  );
}
