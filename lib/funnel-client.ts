"use client";

import { funnelEnabled, isBrowserMetric, tools } from "./funnel";

async function send(event: string) {
  if (!funnelEnabled() || !isBrowserMetric(event)) return;
  try {
    await fetch("/api/events", {
      method: "POST", credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", mode: "same-origin",
      body: new URLSearchParams({ event }),
    });
  } catch { /* Counts are best effort. Never queue or retry. */ }
}

/** Call once on activation of a free share control, before opening the share sheet. */
export function countShareTap() {
  const tool = tools.get(window.location.pathname);
  if (tool) void send("share_" + tool);
}

export function watchTool(pathname: string) {
  if (!funnelEnabled() || window.location.pathname !== pathname) return;
  const tool = tools.get(pathname);
  if (!tool) return;
  void send("view_" + tool);
  if (pathname !== "/code-word") return;
  const printed = () => {
    if (window.location.pathname === pathname) void send("card_printed");
  };
  window.addEventListener("afterprint", printed);
  return () => window.removeEventListener("afterprint", printed);
}
