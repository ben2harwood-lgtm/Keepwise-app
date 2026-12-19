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
        if (worker === target && worker.state === "activated" && !location.search) worker.postMessage(path);
      };
      if (worker.state === "activating") worker.addEventListener("statechange", save, { once: true, signal });
      else save();
    }

    workers.addEventListener("controllerchange", () => saveWith(workers.controller), { signal });
    void workers.ready.then(({ active }) => {
      if (!target) saveWith(active);
    }).catch(() => {});
    return () => visit.abort();
  }, [path]);

  return null;
}
