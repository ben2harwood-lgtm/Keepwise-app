"use client";

import { measurementEnabled, trackTool } from "./events";
import { funnelEnabled, toolFor } from "./funnel";

/** Call once on activation of a free share control, before opening the share sheet. */
export function countShareTap() {
  const tool = toolFor(window.location.pathname);
  if (tool) void trackTool(`share_${tool}`);
}

export function watchTool(pathname: string) {
  if (!measurementEnabled() || !funnelEnabled() || window.location.pathname !== pathname) return;
  const tool = toolFor(pathname);
  if (!tool) return;
  void trackTool(`view_${tool}`);
  if (pathname !== "/code-word") return;
  const printed = () => {
    if (window.location.pathname === pathname) void trackTool("card_printed");
  };
  window.addEventListener("afterprint", printed);
  return () => window.removeEventListener("afterprint", printed);
}
