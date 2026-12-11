"use client";
/**
 * Which person on the household map this adult is, when the plan is shared (G3-SYNC). Null when sharing is off
 * or the adult is the map's "you" entry, so the household screens behave exactly as before.
 */
import { useEffect, useState } from "react";
import type { PersonId } from "../household/state";
import { VIEWER_EVENT, loadDevice } from "./client";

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
type Here = { shared: boolean; viewer: PersonId | null; loaded: boolean; unknown?: boolean };
export function useSharingHere(enabled: boolean): Here {
  const [here, setHere] = useState<Here>({ shared: false, viewer: null, loaded: !enabled });
  useEffect(() => {
    if (!enabled) { setHere({ shared: false, viewer: null, loaded: true }); return; }
    let live = true;
    const load = () => {
      loadDevice().then((me) => { if (live) setHere({ shared: !!me, viewer: me?.key ? me.viewer : null, loaded: true }); })
        .catch(() => { if (live) setHere({ shared: false, viewer: null, loaded: true, unknown: true }); });
    };
    // Back in the tab: the answer may have changed in another tab, so it is unknown until read again.
    const visible = () => { if (document.visibilityState === "visible") { setHere((h) => ({ ...h, loaded: false })); load(); } };
    load(); window.addEventListener(VIEWER_EVENT, load); document.addEventListener("visibilitychange", visible);
    return () => { live = false; window.removeEventListener(VIEWER_EVENT, load); document.removeEventListener("visibilitychange", visible); };
  }, [enabled]);
  return here;
}
