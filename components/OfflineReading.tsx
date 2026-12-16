"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { workerPath } from "../lib/pwa/config";
import { isStoreApp } from "../lib/store-app";

export function OfflineReading() {
  const path = usePathname();
  useEffect(() => {
    if (!("serviceWorker" in navigator) || isStoreApp(navigator.userAgent)) return;
    void navigator.serviceWorker.register(workerPath, { scope: "/", updateViaCache: "none" })
      .catch(() => { /* Online reading still works without service workers. */ });
  }, []);

  // Next links normally load a component payload, not an HTML document. Ask
  // for a clean public copy after a visit, including the first uncontrolled load.
  useEffect(() => {
    if (!("serviceWorker" in navigator) || isStoreApp(navigator.userAgent) || location.search) return;
    if (!/^\/guides(\/[a-z0-9-]+)?$/.test(path) && path !== "/library/household") return;
    let current = true;
    void navigator.serviceWorker.ready.then(({ active }) => {
      if (current && active?.scriptURL === location.origin + workerPath) active.postMessage(path);
    }).catch(() => {});
    return () => { current = false; };
  }, [path]);

  return null;
}
