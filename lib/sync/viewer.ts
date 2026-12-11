"use client";
/**
 * Which person on the household map this adult is, when the plan is shared (G3-SYNC). Null when sharing is off
 * or the adult is the map's "you" entry, so the household screens behave exactly as before.
 */
import { useEffect, useState } from "react";
import type { PersonId } from "../household/state";
import { VIEWER_EVENT, loadDevice, sharingState } from "./client";

export function useViewer(): PersonId | null {
  const [viewer, setViewer] = useState<PersonId | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => { loadDevice().then((me) => { if (live) setViewer(me?.key ? me.viewer : null); }).catch(() => { if (live) setViewer(null); }); };
    load(); window.addEventListener(VIEWER_EVENT, load);
    return () => { live = false; window.removeEventListener(VIEWER_EVENT, load); };
  }, []);
  return viewer;
}

/**
 * Whether this browser shares the household plan now, and as which person. Only looks (opens IndexedDB) when
 * sharing is switched on for the site, so a visit with sync dark leaves nothing behind. Also rechecks when the
 * tab comes back, since sharing may have been stopped or the viewer changed in another tab.
 */
type Here = {
  /** "checking" until looked up; "unknown" when the record couldn't be read, which callers treat like shared. */
  state: "checking" | "private" | "shared" | "unknown";
  shared: boolean; viewer: PersonId | null; loaded: boolean;
};
const PRIVATE: Here = { state: "private", shared: false, viewer: null, loaded: true };
export function useSharingHere(enabled: boolean): Here {
  const [here, setHere] = useState<Here>(enabled ? { state: "checking", shared: false, viewer: null, loaded: false } : PRIVATE);
  useEffect(() => {
    if (!enabled) { setHere(PRIVATE); return; }
    let live = true;
    const load = () => {
      sharingState().then(async (state) => {
        const me = state === "shared" ? await loadDevice() : undefined;
        if (live) setHere({ state, shared: state === "shared", viewer: me?.key ? me.viewer : null, loaded: true });
      }).catch(() => { if (live) setHere({ state: "unknown", shared: false, viewer: null, loaded: true }); });
    };
    const visible = () => { if (document.visibilityState === "visible") load(); };
    load(); window.addEventListener(VIEWER_EVENT, load); document.addEventListener("visibilitychange", visible);
    return () => { live = false; window.removeEventListener(VIEWER_EVENT, load); document.removeEventListener("visibilitychange", visible); };
  }, [enabled]);
  return here;
}
