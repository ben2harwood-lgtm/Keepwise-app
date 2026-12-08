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
