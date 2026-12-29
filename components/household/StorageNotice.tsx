"use client";
/**
 * Plan reminders' notes (lib/household/storage-keep.ts), only once the adult has turned reminders on and only while
 * they can be offered (lib/household/reminders-open.ts):
 * - saved choices for this account are missing from this browser, and the cookie says it held some: say so, in words
 *   that allow for a clear the adult made themselves (Astra A08 J06-7), and point to the backup restore;
 * - in a browser tab with saved choices: what Safari's storage rule does, without saying which browser this is
 *   (J06-11, J06-13), when a backup was last prepared here (J06-9), and how a separate web app helps (J06-12).
 * It also tidies up: saved choices gone while the marker is still here were cleared on purpose, so the cookie goes,
 * then the marker; leftovers of reminders that are off, lapsed or switched off go too (J06-7, J06-8).
 * Nothing is restored from here. Restoring stays on the household page, where it asks first.
 */
import React, { useEffect, useState } from "react";
import NextLink from "next/link";
import { readBackup, MEMBER_CHANGE_EVENT, withHouseholdLock } from "../../lib/member/browser";
import { answersKept } from "../../lib/first-phone/browser";
import { emptyBackup } from "../../lib/member/state";
import type { MemberSchema } from "../../lib/member/types";
import { checkMember } from "../../lib/household/browser-privacy";
import { remindersAvailable } from "../../lib/household/reminders-open";
import { PLAN_HERE_KEY, REMINDERS_EVENT, browserTab, cookieHere, dropMarkerHeld, dropRecordsHeld, forgetCookie, lastBackup,
  notePlanHereHeld, notifyReminders, offRecords, planHereNoted, reminderRecords, remindersOn, setCookie } from "../../lib/household/storage-keep";
import { REMINDER_WORDS as W } from "../../lib/household/reminder-words";

type View = { kind: "none" } | { kind: "gone" } | { kind: "tip"; on: string | null };

/**
 * "Empty" only when every saved choice reads as the empty backup. Unreadable choices are not empty. First-phone answers
 * count only when the parent ticked to keep them: answers held for this tab alone are not a saved plan (A08 F2).
 */
export function planSaved(schema: MemberSchema): boolean | null {
  try {
    const backup = readBackup(schema);
    const kept = backup.choices !== null && answersKept() ? backup.choices : null;
    return JSON.stringify({ ...backup, choices: kept }) !== JSON.stringify(emptyBackup(schema));
  }
  catch { return null; }
}

/** The household page's Download and restore: the fold's id where the page folds its sections, the section's id where it doesn't. */
const RESTORE_IDS = ["keep-a-copy", "backup"];

/**
 * A same-page link to Download and restore (A08 F1). A Next link to a hash fires no hashchange, so a closed fold would
 * stay closed: open every fold around the target (as revealFolds in components/household/Fold.tsx does), scroll to it
 * and move focus there. Returns false, leaving the link to the browser, for another page or a missing target.
 */
export function goToRestore(href: string): boolean {
  if (!href.startsWith("#")) return false;
  const id = href.slice(1);
  const ids = RESTORE_IDS.includes(id) ? [id, ...RESTORE_IDS.filter((other) => other !== id)] : [id];
  let target: HTMLElement | null = null;
  for (const each of ids) if ((target = document.getElementById(each))) break;
  if (!target) return false;
  for (let at = target.parentElement?.closest("details") ?? null; at; at = at.parentElement?.closest("details") ?? null) at.open = true;
  const fold = target.tagName === "DETAILS" ? target as HTMLDetailsElement : null;
  if (fold) fold.open = true;
  if (window.location.hash !== "#" + target.id) window.history.pushState(window.history.state, "", "#" + target.id);
  target.scrollIntoView({ block: "start" });
  let focus: HTMLElement | null = fold ? fold.querySelector("summary") : target.querySelector("h2, h3");
  if (!focus) focus = target;
  if (!fold && focus.getAttribute("tabindex") === null) focus.tabIndex = -1;
  focus.focus({ preventScroll: true });
  return true;
}

function RestoreLink({ href }: { href: string }) {
  if (!href.startsWith("#")) return <NextLink prefetch={false} href={href}>{W.goToRestore}</NextLink>;
  return <a href={href} onClick={(event) => { if (goToRestore(href)) event.preventDefault(); }}>{W.goToRestore}</a>;
}

/** What one look at this browser found, read in one step with the household lock held. */
export type Seen = { on: boolean; saved: boolean | null; noted: boolean; kept: boolean; leftovers: boolean; tab: boolean; backup: string | null };
/** What to do about it: the note to show, and the writes and removals that go with it. */
export type Step = { view: View; note: boolean; mark: boolean; drop: boolean; forget: boolean; dropMarker: boolean };
const NOTHING: Step = { view: { kind: "none" }, note: false, mark: false, drop: false, forget: false, dropMarker: false };

/**
 * Unreadable choices are never an empty browser. On: the marker and the cookie follow saved choices; saved choices gone
 * while the marker is still here were cleared on purpose (a Safari wipe takes the marker too), so the cookie goes, then
 * the marker. Off (never on, turned off, lapsed, or another adult's): anything left goes, the cookie first. With nothing
 * left here but the cookie, the browser lost reminders and saved choices together: say so once, until the adult acts.
 */
export function decide(seen: Seen): Step {
  const { on, saved, noted, kept, leftovers, tab, backup } = seen;
  if (saved === null) return NOTHING;
  if (on) {
    if (saved) return { ...NOTHING, note: true, mark: !kept, view: tab ? { kind: "tip", on: backup } : { kind: "none" } };
    return noted ? { ...NOTHING, forget: true, dropMarker: true } : NOTHING;
  }
  if (leftovers || noted) return { ...NOTHING, drop: leftovers, forget: kept || noted, dropMarker: noted };
  if (kept && !saved) return { ...NOTHING, view: { kind: "gone" } };
  // Reminders are off and saved choices are back: the cookie has nothing left to say.
  if (kept && saved) return { ...NOTHING, forget: true };
  return NOTHING;
}

function dayText(on: string) {
  return new Date(on + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/**
 * markKept and forgetKept are the server actions markPlanKept and forgetPlanKept (lib/household/plan-kept.ts), passed in
 * by the server page.
 */
export function StorageNotice({ baseSchema, markKept, forgetKept, restoreHref = "/library/household#backup" }: {
  baseSchema: MemberSchema; markKept: (seconds?: number) => Promise<boolean>; forgetKept: () => Promise<boolean>; restoreHref?: string;
}) {
  const [view, setView] = useState<View>({ kind: "none" });
  const [busy, setBusy] = useState(false);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    let live = true;
    let round = 0;
    const update = () => {
      const mine = ++round;
      const show = (next: View) => { if (live && mine === round) setView(next); };
      let who: string | undefined;
      try { who = checkMember()?.owner; } catch { /* Signed out, or another adult: nothing shows. */ }
      if (!who) { show({ kind: "none" }); return; }
      const adult = who;
      if (!remindersAvailable()) {
        // Switched off, or the words withdrawn: nothing shows, and anything reminders kept here goes.
        if (reminderRecords()) { try { dropRecordsHeld(); window.localStorage.removeItem(PLAN_HERE_KEY); } catch { /* Storage blocked. */ } }
        show({ kind: "none" });
        return;
      }
      void (async () => {
        // Reads and local writes in one step, in turn with saves, restores and clears in every tab.
        const step = await withHouseholdLock(() => {
          const on = remindersOn(adult);
          const step = decide({ on, saved: planSaved(baseSchema), noted: planHereNoted(), kept: cookieHere(),
            leftovers: !on && offRecords(),
            tab: browserTab(), backup: lastBackup(adult) });
          if (step.note) notePlanHereHeld(adult);
          if (step.drop) dropRecordsHeld();
          return step;
        });
        if (step.mark) await mark(markKept, forgetKept);
        if (step.forget && await forgetCookie(forgetKept) && step.dropMarker) {
          await withHouseholdLock(() => dropMarkerHeld(adult, planSaved(baseSchema)));
        } else if (!step.forget && step.dropMarker) await withHouseholdLock(() => dropMarkerHeld(adult, planSaved(baseSchema)));
        if (step.drop || step.dropMarker) notifyReminders();
        show(step.view);
      })().catch(() => show({ kind: "none" }));
    };
    update();
    // Another tab may save, restore or clear while this one shows a note: never leave a stale one up.
    window.addEventListener(MEMBER_CHANGE_EVENT, update);
    window.addEventListener(REMINDERS_EVENT, update);
    window.addEventListener("storage", update);
    return () => {
      live = false;
      window.removeEventListener(MEMBER_CHANGE_EVENT, update);
      window.removeEventListener(REMINDERS_EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, [baseSchema, markKept, forgetKept]);
  if (!remindersAvailable() || view.kind === "none") return null;
  if (view.kind === "gone") return <div className="kw-glass no-print" role="status" data-storage-notice="gone">
    <p><strong>{W.missing}</strong></p>
    <p>{W.ifSafari}</p>
    <p>{W.restore} <RestoreLink href={restoreHref} /></p>
    <p>{W.removedToo}</p>
    <button type="button" className="button button-secondary" disabled={busy} onClick={async () => {
      setBusy(true);
      // The adult has seen it: the cookie goes, and so does this note. If it can't, the note stays and says so.
      const gone = await forgetCookie(forgetKept);
      setBusy(false);
      setStuck(!gone);
      if (gone) { setView({ kind: "none" }); notifyReminders(); }
    }}>{W.stop}</button>
    {stuck && <p>{W.clearCookieLeft}</p>}
  </div>;
  return <div className="no-print" data-storage-notice="tip">
    <p>{W.ifSafari} {W.sevenDays}</p>
    <p>{view.on ? <>{W.lastBackup} {dayText(view.on)}. {W.checkFile}</> : W.noBackup} <RestoreLink href={restoreHref} /></p>
    <p>{W.homeScreen}</p>
    <p>{W.mac}</p>
  </div>;
}

/** One cookie request at a time in this tab; a failed one is tried again on the next change. */
let marking = false;
async function mark(markKept: (seconds?: number) => Promise<boolean>, forgetKept: () => Promise<boolean>) {
  if (marking) return;
  marking = true;
  try { await setCookie(markKept, false, forgetKept); } finally { marking = false; }
}
