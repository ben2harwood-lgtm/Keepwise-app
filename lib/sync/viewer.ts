"use client";
/**
 * Which person on the household map this adult is, when the plan is shared (G3-SYNC). Null when sharing is off
 * or the adult is the map's "you" entry, so the household screens behave exactly as before.
 */
import { useEffect, useState } from "react";
import type { PersonId } from "../household/state";
import { MEMBER_CHANGE_EVENT } from "../member/change-event";
import { RECORD_CHANNEL, SHARING_HINT, STOP_MARK, VIEWER_EVENT, firstDownloadPending, forgetStaleHint, loadDevice, sharingHint, sharingState } from "./client";

export function useViewer(): PersonId | null {
  const [viewer, setViewer] = useState<PersonId | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => { loadDevice().then((me) => { if (live) setViewer(me?.key ? me.viewer : null); }).catch(() => { if (live) setViewer(null); }); };
    const channel = listen(load);
    load(); window.addEventListener(VIEWER_EVENT, load);
    return () => { live = false; channel.close(); window.removeEventListener(VIEWER_EVENT, load); };
  }, []);
  return viewer;
}

/**
 * Told when another tab or window of this browser starts, changes or stops sharing (lib/sync/client.ts): by
 * BroadcastChannel where there is one, and by the "storage" event on the sharing note and the stop mark either way
 * (a Stop or Clear changes the mark first, before its keys are gone).
 */
export function listen(onChange: () => void): { close(): void } {
  const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(RECORD_CHANNEL);
  if (channel) channel.onmessage = onChange;
  const storage = (event: StorageEvent) => { if (event.key === SHARING_HINT || event.key === STOP_MARK || event.key === null) onChange(); };
  window.addEventListener("storage", storage);
  return { close() { channel?.close(); window.removeEventListener("storage", storage); } };
}
/** How often an open, visible page looks again anyway, in case a message from another window was missed. */
export const RECHECK_MS = 15_000;

/**
 * Whether this browser shares the household plan now, and as which person. Only looks (opens IndexedDB) when
 * sharing is switched on for the site, so a visit with sync dark leaves nothing behind. Also rechecks when the
 * tab comes back, since sharing may have been stopped or the viewer changed in another tab.
 */
type Here = { shared: boolean; viewer: PersonId | null; loaded: boolean; unknown?: boolean;
  /** Shares, but its adult hasn't said yet which person on the map they are (a browser that joined or recovered). */
  unchosen?: boolean;
  /** Shares, but the household's plan hasn't arrived yet (joined, not yet approved, confirmed or synced once). */
  waiting?: boolean;
  /** Not sharing yet, but another window of this browser is starting to share (or has just shared) the plan. */
  starting?: boolean;
  /** Shares, but the plan was cleared here: nothing is merged or sent until sharing is stopped on this browser. */
  cleared?: boolean };
export function useSharingHere(enabled: boolean): Here {
  const [here, setHere] = useState<Here>({ shared: false, viewer: null, loaded: !enabled });
  useEffect(() => {
    if (!enabled) { setHere({ shared: false, viewer: null, loaded: true }); return; }
    let live = true;
    let generation = 0;
    const load = () => {
      const attempt = ++generation;
      const began = Date.now();
      // Looked up without creating the sharing database; a record that exists but can't be read is "unknown".
      sharingState().then(async (state) => {
        if (state === "unknown") throw new Error("sync_unreadable");
        return state === "shared" ? loadDevice() : undefined;
      }).then((me) => {
        if (!live || attempt !== generation) return;
        // No record yet, but the note says another window is starting to share (or has just shared): not local-only.
        if (!me) forgetStaleHint(began);
        const starting = !me && sharingHint() !== null;
        setHere({ shared: !!me, viewer: me?.key ? me.viewer : null, loaded: true, unchosen: !!me && me.viewerChosen === false,
          waiting: !!me && !me.cleared && (!me.key || me.base === null || firstDownloadPending(me)), starting, cleared: !!me?.cleared });
      })
        .catch(() => { if (live && attempt === generation) setHere({ shared: false, viewer: null, loaded: true, unknown: true }); });
    };
    // The answer may have changed in another tab or window: unknown until read again, so nothing is shown to edit
    // under the old answer. Back in the tab, when another window says so, and every RECHECK_MS while visible.
    const recheck = () => { setHere((h) => ({ ...h, loaded: false })); load(); };
    const visible = () => { if (document.visibilityState === "visible") recheck(); };
    const channel = listen(recheck);
    const timer = setInterval(() => { if (document.visibilityState === "visible") load(); }, RECHECK_MS);
    load(); window.addEventListener(VIEWER_EVENT, recheck); window.addEventListener(MEMBER_CHANGE_EVENT, load);
    document.addEventListener("visibilitychange", visible);
    return () => {
      live = false; channel.close(); clearInterval(timer); window.removeEventListener(VIEWER_EVENT, recheck);
      window.removeEventListener(MEMBER_CHANGE_EVENT, load); document.removeEventListener("visibilitychange", visible);
    };
  }, [enabled]);
  return here;
}
