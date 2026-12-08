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
import { loadDevice, syncNow, type SyncStatus } from "../../lib/sync/client";
import { noticeText } from "./notices";
import styles from "./sharing.module.css";

export function HouseholdSync({ baseSchema, enabled }: { baseSchema: MemberSchema; enabled: boolean }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [failed, setFailed] = useState(false);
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
        if (!(await loadDevice())) { if (!stopped) setStatus({ kind: "off" }); return; }
        const next = await syncNow(schema);
        if (!stopped) {
          setStatus(next); setFailed(false);
          if (next.kind === "synced" && next.notices.length) {
            const added = next.notices.map(noticeText);
            setNotes((old) => [...new Set([...old, ...added])]);
          }
        }
      } catch { if (!stopped) setFailed(true); }
      finally {
        running.current = false;
        if (again.current && !stopped) { again.current = false; void run(); }
      }
    }
    const soon = () => { clearTimeout(timer); timer = setTimeout(() => { void run(); }, 1500); };
    const visible = () => { if (document.visibilityState === "visible") void run(); };
    void run();
    window.addEventListener(MEMBER_CHANGE_EVENT, soon);
    document.addEventListener("visibilitychange", visible);
    return () => {
      stopped = true; clearTimeout(timer);
      window.removeEventListener(MEMBER_CHANGE_EVENT, soon);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [enabled, schema]);

  if (!enabled || !status || status.kind === "off") return null;
  // One grouping rule with the sharing page: adults by account, and every browser counted on its own.
  const active = status.kind === "synced" ? status.members.filter((m) => m.status === "active") : [];
  const adults = new Set(active.map((m) => m.adultId)).size;
  const browsers = active.length === 1 ? "1 browser" : `${active.length} browsers`;
  const waiting = status.kind === "synced" && status.members.some((m) => m.status === "pending");
  return <>{notes.length > 0 && <div role="alert">
    {notes.map((note) => <p key={note} className={styles.small}>{note}</p>)}
    <button type="button" className={styles.linkButton} onClick={() => setNotes([])}>OK, hide this</button>
  </div>}<p className={styles.small} role="status" aria-live="polite">
    {failed ? "Couldn’t reach the shared plan just now. Your changes are kept here and will be sent next time. "
      : status.kind === "synced" ? adults <= 1 ? `Sharing is on (${browsers}). No other adults have joined yet. Changes here are sent automatically. `
      : `Shared with ${adults === 2 ? "1 other adult" : `${adults - 1} other adults`} (${browsers} in all). Changes here are sent automatically. `
      : status.kind === "pending" ? "Waiting for an adult in the household to say yes. "
      : "This browser no longer shares the plan. "}
    {waiting && <strong>A browser is asking to join. </strong>}
    <a href="/library/household/sharing">Sharing</a>
  </p></>;
}
