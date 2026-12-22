"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { readCourseProgress } from "../../lib/course/progress";
import { offlineCoursePaths } from "../../lib/course/resume";
import { workerPath } from "../../lib/pwa/config";
import { isStoreApp } from "../../lib/store-app";

/**
 * Store app only (A6): asks the offline worker (app/kw-offline.js) to keep the course session to resume and the
 * next one, so they can be read with no connection. Public course pages only; nothing about the family is sent.
 */
export function CourseOffline() {
  const path = usePathname();
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !isStoreApp(navigator.userAgent) || location.search) return;
    const paths = offlineCoursePaths(readCourseProgress(), path);
    if (!paths.length) return;
    const workers = navigator.serviceWorker;
    const visit = new AbortController();
    const { signal } = visit;
    let target: ServiceWorker | null = null;

    // Same order as OfflineReading: save once per worker, after its activation has cleared older copies.
    function saveWith(worker: ServiceWorker | null) {
      if (signal.aborted || !worker || worker === target || worker.scriptURL !== location.origin + workerPath) return;
      target = worker;
      const save = () => {
        if (worker === target && worker.state === "activated") paths.forEach(p => worker.postMessage(p));
      };
      if (worker.state === "activating") worker.addEventListener("statechange", save, { once: true, signal });
      else save();
    }

    workers.addEventListener("controllerchange", () => saveWith(workers.controller), { signal });
    void workers.register(workerPath, { scope: "/", updateViaCache: "none" })
      .then(() => workers.ready)
      .then(({ active }) => { if (!target) saveWith(active); })
      .catch(() => { /* Online reading still works without the worker. */ });
    return () => visit.abort();
  }, [path]);
  return null;
}
