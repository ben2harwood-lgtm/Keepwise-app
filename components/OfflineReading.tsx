"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { workerPath } from "../lib/pwa/config";
import { isStoreApp } from "../lib/store-app";

/**
 * web: the installable website's offline guides (KW161). app: the member pages the store app keeps so the
 * household plan opens with no connection (A4). Each side registers the worker only when its own flag is on.
 */
const PLAN = "/library/household";
const APP_CACHE = "kw-offline-app-v1";

async function retireWorker() {
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    const ours = registrations.filter(registration => [registration.active, registration.waiting, registration.installing]
      .some(worker => worker?.scriptURL === location.origin + workerPath));
    if (!ours.length) return;
    await Promise.all(ours.map(registration => registration.unregister()));
    if (typeof caches !== "undefined") {
      const names = await caches.keys();
      await Promise.all(names.filter(name => name.startsWith("kw-offline-")).map(name => caches.delete(name)));
    }
  } catch { /* Nothing to retire. */ }
}

type PlanBridge = { setPlanSaved?: (options: { saved: boolean }) => Promise<void> };

async function reportPlanSaved(kept: boolean) {
  const bridge = (window as Window & { Capacitor?: { Plugins?: { StoreRules?: PlanBridge } } }).Capacitor?.Plugins?.StoreRules;
  if (typeof bridge?.setPlanSaved !== "function") return;
  let saved = false;
  try {
    saved = kept && typeof caches !== "undefined" &&
      !!(await caches.match(location.origin + PLAN, { cacheName: APP_CACHE }));
  } catch { /* Unknown means no. */ }
  try {
    await bridge.setPlanSaved({ saved });
  } catch { /* Older app builds. */ }
}

export function OfflineReading({ web = true, app = [] }: { web?: boolean; app?: readonly string[] }) {
  const path = usePathname();
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const inApp = isStoreApp(navigator.userAgent);
    // Web rollback (KW161): with the web flag off, a browser that installed the worker earlier drops it,
    // even while the app flag keeps the worker script live for the apps.
    // Likewise inside the app with the app flag off (KEEPWISE_APP_OFFLINE rollback), even while the web flag is on.
    // In the app with the web flag still on, the worker also keeps A6's public course sessions (CourseOffline
    // registers it there), so an app-flag rollback drops only the app's member copies and leaves the worker.
    if (inApp && !app.length && web) {
      if (typeof caches !== "undefined") void caches.delete(APP_CACHE).catch(() => {});
      return;
    }
    if (inApp ? !app.length : !web) {
      void retireWorker();
      return;
    }
    void navigator.serviceWorker.register(workerPath, { scope: "/", updateViaCache: "none" })
      .catch(() => { /* Online reading still works without service workers. */ });
  }, [web, app.length]);

  // A4: tell the app whether a saved plan exists, so its home keeps the Plan link live offline only then.
  useEffect(() => {
    // Always in the app, flags on or off, so a rollback also turns the home's offline Plan link off.
    if (!isStoreApp(navigator.userAgent)) return;
    let stop = false;
    const kept = app.includes(PLAN);
    const report = () => { if (!stop) void reportPlanSaved(kept); };
    report();
    const later = window.setTimeout(report, 5_000); // After this visit's save has had time to finish.
    return () => {
      stop = true;
      window.clearTimeout(later);
    };
  }, [path, app]);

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
