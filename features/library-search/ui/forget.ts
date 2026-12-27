"use client";

import { useEffect, useRef } from "react";

/**
 * Calls `forget` when the page is left (pagehide) and again when the browser brings it back from its back-forward cache
 * (pageshow with persisted), so a person returning to the tab doesn't find a search still typed (Astra B02, J02-7).
 * Nothing is stored or sent either way. Returns the clean-up.
 */
export function forgetOnLeave(target: EventTarget, forget: () => void): () => void {
  const onHide = () => forget();
  const onShow = (event: Event) => { if ((event as PageTransitionEvent).persisted) forget(); };
  target.addEventListener("pagehide", onHide);
  target.addEventListener("pageshow", onShow);
  return () => {
    target.removeEventListener("pagehide", onHide);
    target.removeEventListener("pageshow", onShow);
  };
}

/** forgetOnLeave on this window, for as long as the component is shown. */
export function useForgetOnLeave(forget: () => void): void {
  const latest = useRef(forget);
  useEffect(() => { latest.current = forget; });
  useEffect(() => forgetOnLeave(window, () => latest.current()), []);
}
