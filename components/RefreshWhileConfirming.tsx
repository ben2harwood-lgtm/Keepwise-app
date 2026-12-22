"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const EVERY_MS = 5_000;
const TRIES = 24;

/** Calls refresh every few seconds, for two minutes, while the page is in view. Returns the way to stop. */
export function keepAsking(refresh: () => void, page: { visibilityState: string }, online = () => navigator.onLine !== false): () => void {
  let left = TRIES;
  const timer = setInterval(() => {
    // Next.js answers a failed refresh by loading the whole page, so never ask without a connection.
    if (page.visibilityState === "hidden" || !online()) return;
    refresh();
    if (--left <= 0) clearInterval(timer);
  }, EVERY_MS);
  return () => clearInterval(timer);
}

/** Asks the server again while a payment is being confirmed, so the next step shows by itself. Shows nothing. */
export function RefreshWhileConfirming() {
  const router = useRouter();
  useEffect(() => keepAsking(() => router.refresh(), document), [router]);
  return null;
}
