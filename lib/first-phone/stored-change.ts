/**
 * Runs `forget` as the page goes, before the browser may set it aside whole for Back or Forward. Switching to another app
 * or tab doesn't count. Returns what stops it.
 */
export function onLeaving(forget: () => void): () => void {
  window.addEventListener("pagehide", forget);
  return () => window.removeEventListener("pagehide", forget);
}

/**
 * Runs `look` whenever something saved in this browser may have changed behind an open page: another tab wrote or cleared
 * it, or the page came back from the browser's history, where it heard nothing (Astra Q18 J01-11). With `keys`, only for
 * those records, or when everything was cleared at once. Returns what stops it.
 */
export function onStoredChange(look: () => void, keys?: readonly string[]): () => void {
  const changed = (event: StorageEvent) => { if (!keys || event.key == null || keys.includes(event.key)) look(); };
  const back = (event: PageTransitionEvent) => { if (event.persisted) look(); };
  window.addEventListener("storage", changed);
  window.addEventListener("pageshow", back);
  return () => {
    window.removeEventListener("storage", changed);
    window.removeEventListener("pageshow", back);
  };
}
