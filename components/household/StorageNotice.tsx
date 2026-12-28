"use client";
/**
 * Safari's seven-day rule (lib/household/storage-keep.ts). Two notes, both only once Ben has approved their wording
 * (approval group "storage"), and never in the KeepWise app or a Home Screen web app:
 * - the plan has gone from a browser the server remembers it in: say so, and point to the backup restore;
 * - in a Safari tab with a saved plan: say what Safari does, and when this adult last downloaded a backup here.
 * Nothing is restored from here. Restoring stays on the household page, where it asks first.
 * Neither note shows in the KeepWise app or a Home Screen web app (safariTab is false there).
 */
import React, { useEffect, useState } from "react";
import NextLink from "next/link";
import { readBackup, MEMBER_CHANGE_EVENT } from "../../lib/member/browser";
import { answersKept } from "../../lib/first-phone/browser";
import { emptyBackup } from "../../lib/member/state";
import type { MemberSchema } from "../../lib/member/types";
import { checkMember } from "../../lib/household/browser-privacy";
import { approved } from "../../lib/household/copy";
import { PLAN_REMINDERS } from "../../lib/household/reminders-switch";
import { keepStorage, lastBackup, notePlanHere, planHereNoted, safariTab, serverRemembersPlan } from "../../lib/household/storage-keep";

type View = { kind: "none" } | { kind: "gone" } | { kind: "safari"; on: string | null };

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
  if (!href.startsWith("#")) return <NextLink prefetch={false} href={href}>Go to Download and restore</NextLink>;
  return <a href={href} onClick={(event) => { if (goToRestore(href)) event.preventDefault(); }}>Go to Download and restore</a>;
}

/**
 * "Gone" needs all four: nothing saved here, the server remembers a plan in this browser for this adult, the plan-here
 * mark has gone too (a wipe, not a deliberate clear), and a Safari tab (where the rule applies; clearing site data
 * elsewhere also removes the cookie).
 */
export function storageView(saved: boolean | null, remembered: boolean, safari: boolean, on: string | null, noted = true): View {
  if (saved === false && remembered && !noted && safari) return { kind: "gone" };
  if (saved === true && safari) return { kind: "safari", on };
  return { kind: "none" };
}

let marking = false;
async function markKept(mark: () => Promise<boolean>) {
  if (marking || serverRemembersPlan()) return;
  marking = true;
  // A failed mark is tried again on the next change; a missed one only means no note later.
  try { await mark(); } catch { /* Not marked. */ } finally { marking = false; }
}

function dayText(on: string) {
  return new Date(on + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** markKept is the server action markPlanKept (lib/household/plan-kept.ts), passed in by the server page. */
export function StorageNotice({ baseSchema, markKept: mark, restoreHref = "/library/household#backup" }: {
  baseSchema: MemberSchema; markKept: () => Promise<boolean>; restoreHref?: string;
}) {
  const [view, setView] = useState<View>({ kind: "none" });
  useEffect(() => {
    const update = () => {
      try { checkMember(); } catch { setView({ kind: "none" }); return; }
      if (!PLAN_REMINDERS || !approved("storage")) { setView({ kind: "none" }); return; }
      const saved = planSaved(baseSchema);
      const noted = planHereNoted();
      if (saved) { notePlanHere(); keepStorage(); void markKept(mark); }
      setView(storageView(saved, serverRemembersPlan(), safariTab(), lastBackup(), noted));
    };
    update();
    // Another tab may save or restore a plan while this one shows a note: never leave a stale "gone" up.
    const other = () => update();
    window.addEventListener(MEMBER_CHANGE_EVENT, update);
    window.addEventListener("storage", other);
    return () => { window.removeEventListener(MEMBER_CHANGE_EVENT, update); window.removeEventListener("storage", other); };
  }, [baseSchema, mark]);
  if (!PLAN_REMINDERS || !approved("storage") || view.kind === "none") return null;
  if (view.kind === "gone") return <div className="kw-glass no-print" role="status" data-storage-notice="gone">
    <p><strong>Your saved household plan is no longer in this browser.</strong></p>
    <p>Safari can delete what a website keeps in the browser after seven days of using Safari without using that site.</p>
    <p>If you downloaded a backup, you can restore it under Download and restore. <RestoreLink href={restoreHref} /></p>
  </div>;
  return <div className="no-print" data-storage-notice="safari">
    <p>In Safari, your saved plan can be deleted if you don’t open KeepWise for a week of using Safari. A downloaded backup keeps a copy of your household choices.{" "}
      {view.on ? <>Your last backup download here was on {dayText(view.on)}.</> : <>No backup has been downloaded in this browser yet.</>}{" "}
      <RestoreLink href={restoreHref} /></p>
    <p>KeepWise added to your Home Screen keeps its own saved copy, which this rule isn’t expected to clear. It starts empty, so restore a backup there first.</p>
  </div>;
}
