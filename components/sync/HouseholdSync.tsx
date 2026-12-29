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
import { SyncProblem, VIEWER_EVENT, loadDevice, syncNow, type SyncStatus } from "../../lib/sync/client";
import { listen } from "../../lib/sync/viewer";
import { noticeText } from "./notices";
import { WATCHED } from "./AbuseFirst";
import styles from "./sharing.module.css";

/**
 * Problems a retry won't fix: said plainly, with what to do, instead of "will be sent next time".
 * Anything else (offline, server busy) is temporary.
 */
const LASTING: Record<string, string> = {
  cleared_here: "Sharing is paused on this browser because the plan was being cleared or sharing changed in another tab. Check whether your plan is still here, then open Sharing to check what to do next. ",
  clear_incomplete: "You cleared the plan in this browser, but a copy that had just arrived couldn’t be removed, so it may still be here. Nothing more is sent or brought back. Clear it again, then stop sharing on this browser. ",
  sign_in_required: "Please sign in again to keep sharing. Changes stay in this browser until you do. ",
  key_unverified: "This browser couldn’t check the household’s new key, so it stopped sending changes. When you can, open Sharing to check what to do next. ",
  not_on_roster: "This browser isn’t on the household’s list of approved browsers, so it stopped sending changes. When you can, open Sharing to check what to do next. ",
  rollback: "The shared plan looked older than the copy here, so nothing was changed or sent. ",
  record_too_large: "The household plan is too large to share, so this change wasn’t sent. It is kept here. Remove something from the plan to send it. ",
  wrong_household: "This browser’s sharing record doesn’t match the household. KeepWise received a request to check sharing, but no plan changes were sent. Stop sharing here, then join again. ",
  no_locks: `This browser can’t stop two of its tabs from saving over each other. Changes aren’t being sent now, but saved changes may reach the other adults if sharing starts working again, for example after a browser update. ${WATCHED} When you can, stop sharing on this browser. Other adults may notice if you stop sharing. `,
};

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
      } catch (error) { if (!stopped) setFailed(error instanceof SyncProblem || (error instanceof Error && error.message === "record_too_large") ? error.message : ""); }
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
    // Another tab or window started, changed or stopped sharing: look again, so this line never claims sharing after a stop there.
    const others = listen(changed);
    document.addEventListener("visibilitychange", visible);
    return () => {
      stopped = true; clearTimeout(timer); others.close();
      window.removeEventListener(MEMBER_CHANGE_EVENT, soon);
      window.removeEventListener(VIEWER_EVENT, changed);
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
    {failed !== null ? LASTING[failed] ?? "We couldn’t finish sharing just now. Your changes may not have reached the other adults. Open Sharing to check. "
      : synced ? adults <= 1 ? `Sharing is on (${browsers} at the last check). No other adult accounts were active at that check. Changes here are sent automatically. `
      : `Shared with ${adults === 2 ? "1 other adult" : `${adults - 1} other adults`} (${browsers} in all). Changes here are sent automatically. `
      : status?.kind === "pending" ? "Waiting for an adult in the household to say yes. "
      : status?.kind === "confirm" ? "Almost there: check the digits with the adult who approved you on the Sharing page. "
      : "This account doesn’t share a household plan on this browser. If you shared a plan here with another account, sign in with that one to check. "}
    {waiting && <strong>A browser is asking to join. </strong>}
    <a href="/library/household/sharing">Sharing</a>
  </p></>;
}
