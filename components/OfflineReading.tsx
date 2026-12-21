"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { workerPath } from "../lib/pwa/config";
import { isStoreApp } from "../lib/store-app";

/**
 * web: the installable website's offline guides (KW161). app: the member pages the store app keeps so the
 * household plan opens with no connection (A4). Each side registers the worker only when its own flag is on.
 */
export function OfflineReading({ web = true, app = [] }: { web?: boolean; app?: readonly string[] }) {
  const path = usePathname();
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (isStoreApp(navigator.userAgent) ? !app.length : !web) return;
    void navigator.serviceWorker.register(workerPath, { scope: "/", updateViaCache: "none" })
      .catch(() => { /* Online reading still works without service workers. */ });
  }, [web, app.length]);

  // Next links normally load a component payload, not an HTML document. Ask
  // for a clean public copy after a visit, including the first uncontrolled load.
  useEffect(() => {
    if (!("serviceWorker" in navigator) || location.search) return;
    const inApp = isStoreApp(navigator.userAgent);
    let message: string | { app: string };
    if (inApp) {
      if (!app.includes(path)) return;
      message = { app: path };
    } else {
      if (!web || (!/^\/guides(\/[a-z0-9-]+)?$/.test(path) && path !== "/library/household")) return;
      message = path;
    }
    const workers = navigator.serviceWorker;
    const visit = new AbortController();
    const { signal } = visit;
    let target: ServiceWorker | null = null;

    // ready can resolve to the old worker. Save once per worker, after its
    // activation has finished clearing copies from the previous release.
    function saveWith(worker: ServiceWorker | null) {
      if (signal.aborted || !worker || worker === target || worker.scriptURL !== location.origin + workerPath) return;
      target = worker;
      const save = () => {
        if (worker === target && worker.state === "activated" && !location.search) worker.postMessage(message);
      };
      if (worker.state === "activating") worker.addEventListener("statechange", save, { once: true, signal });
      else save();
    }

    workers.addEventListener("controllerchange", () => saveWith(workers.controller), { signal });
    void workers.ready.then(({ active }) => {
      if (!target) saveWith(active);
    }).catch(() => {});
    return () => visit.abort();
  }, [path, web, app]);

  return null;
}
