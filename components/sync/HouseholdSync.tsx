"use client";
/**
 * Keeps a shared household plan in step (G3-SYNC). Mount once on the household page with the same schema as the
 * plan. Does nothing unless sharing is on for this browser. Syncs on open, after each saved change (debounced),
 * and when the tab comes back. No polling, no notifications.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { sliceReaders } from "../../features/_shell/generated-state";
import { MEMBER_CHANGE_EVENT } from "../../lib/member/change-event";
import type { MemberSchema } from "../../lib/member/types";
import { RECORD_CHANNEL, SyncProblem, VIEWER_EVENT, detailsListed, loadDevice, syncNow, type SyncStatus } from "../../lib/sync/client";
import { householdLine } from "../../lib/sync/problems";
import { noticeText } from "./notices";
import styles from "./sharing.module.css";

export function HouseholdSync({ baseSchema, enabled }: { baseSchema: MemberSchema; enabled: boolean }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const [status, setStatus] = useState<SyncStatus | null>(null);
  // Why the last sync failed: a SyncProblem code, or "" for a temporary failure. Null when it worked.
  const [failed, setFailed] = useState<string | null>(null);
  // Overlap notices are kept until dismissed: the next sync (often seconds later) must not wipe them.
  const [notes, setNotes] = useState<string[]>([]);
  const running = useRef(false);
  const again = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    async function run() {
      if (running.current) { again.current = true; return; }
      running.current = true;
      try {
        // No sharing record here (or no IndexedDB at all): this browser isn't sharing, so there is nothing to say.
        if (!(await loadDevice().catch(() => undefined))) { if (!stopped) { setStatus({ kind: "off" }); setFailed(null); } return; }
        const next = await syncNow(schema);
        if (!stopped) {
          setStatus(next); setFailed(null);
          if (next.kind === "synced" && next.notices.length) {
            const added = next.notices.map(noticeText);
            setNotes((old) => [...new Set([...old, ...added])]);
          }
        }
      } catch (error) {
        const code = error instanceof SyncProblem ? error.message : "";
        // Stopped in another window meanwhile: say what this browser is now, not that a sync failed.
        if (code === "not_sharing" && !(await loadDevice().catch(() => undefined))) { if (!stopped) { setStatus({ kind: "off" }); setFailed(null); } return; }
        if (!stopped) setFailed(code);
      }
      finally {
        running.current = false;
        if (again.current && !stopped) { again.current = false; void run(); }
      }
    }
    const soon = () => { clearTimeout(timer); timer = setTimeout(() => { void run(); }, 1500); };
    const visible = () => { if (document.visibilityState === "visible") void run(); };
    void run();
    // Sharing stopped or changed (this tab): recheck at once, so the line never claims sharing after a stop.
    const changed = () => { void run(); };
    window.addEventListener(MEMBER_CHANGE_EVENT, soon);
    window.addEventListener(VIEWER_EVENT, changed);
    // Started, stopped or changed in another window of this browser: look again soon.
    let channel: BroadcastChannel | undefined;
    try { channel = new BroadcastChannel(RECORD_CHANNEL); channel.onmessage = soon; } catch { /* none here */ }
    document.addEventListener("visibilitychange", visible);
    return () => {
      stopped = true; clearTimeout(timer);
      window.removeEventListener(MEMBER_CHANGE_EVENT, soon);
      window.removeEventListener(VIEWER_EVENT, changed);
      channel?.close();
      document.removeEventListener("visibilitychange", visible);
    };
  }, [enabled, schema]);

  // A failure is shown even before any sync has worked, so a page that is sharing never looks local-only.
  if (!enabled || (failed === null && (!status || status.kind === "off"))) return null;
  // One grouping rule with the sharing page: adults by account, and every browser counted on its own.
  const synced = status?.kind === "synced" ? status : null;
  const active = synced ? synced.members.filter((m) => m.status === "active") : [];
  const adults = new Set(active.map((m) => m.adultId)).size;
  const browsers = active.length === 1 ? "1 browser" : `${active.length} browsers`;
  const waiting = !!synced && synced.members.some((m) => m.status === "pending");
  return <>{notes.length > 0 && <div role="alert">
    {notes.map((note) => <p key={note} className={styles.small}>{note}</p>)}
    <button type="button" className={styles.linkButton} onClick={() => setNotes([])}>OK, hide this</button>
  </div>}<p className={styles.small} role="status" aria-live="polite">
    {failed === "new_details" && detailsListed() ? "This browser has new child details to share that weren’t on the list when sharing started, so it holds them back until you agree. Open Sharing to read what’s new. "
      : failed !== null ? householdLine(failed)
      : synced ? adults <= 1 ? `Sharing is on (${browsers}). No other adults have joined yet. Changes here are sent automatically. `
      : `Shared with ${adults === 2 ? "1 other adult" : `${adults - 1} other adults`} (${browsers} in all). Changes here are sent automatically. `
      : status?.kind === "pending" ? "Waiting for an adult in the household to say yes. "
      : status?.kind === "confirm" ? "Almost there: check the digits with the adult who approved you on the Sharing page. "
      : "This browser no longer shares the plan. "}
    {waiting && <strong>A browser is asking to join. </strong>}
    <a href="/library/household/sharing">Sharing</a>
  </p></>;
}
