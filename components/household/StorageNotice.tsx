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
import { emptyBackup } from "../../lib/member/state";
import type { MemberSchema } from "../../lib/member/types";
import { checkMember } from "../../lib/household/browser-privacy";
import { approved } from "../../lib/household/copy";
import { keepStorage, lastBackup, notePlanHere, planHereNoted, safariTab, serverRemembersPlan } from "../../lib/household/storage-keep";

type View = { kind: "none" } | { kind: "gone" } | { kind: "safari"; on: string | null };

/** "Empty" only when every saved choice reads as the empty backup. Unreadable choices are not empty. */
function planSaved(schema: MemberSchema): boolean | null {
  try { return JSON.stringify(readBackup(schema)) !== JSON.stringify(emptyBackup(schema)); }
  catch { return null; }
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
      if (!approved("storage")) { setView({ kind: "none" }); return; }
      const saved = planSaved(baseSchema);
      const noted = planHereNoted();
      if (saved) { notePlanHere(); keepStorage(); void markKept(mark); }
      setView(storageView(saved, serverRemembersPlan(), safariTab(), lastBackup(), noted));
    };
    update();
    // Another tab may save or restore a plan while this one shows a note: never leave a stale "gone" up.
    const other = (event: StorageEvent) => { if (event.key === null || event.key.startsWith("member:") || event.key.includes("keepwise")) update(); };
    window.addEventListener(MEMBER_CHANGE_EVENT, update);
    window.addEventListener("storage", other);
    return () => { window.removeEventListener(MEMBER_CHANGE_EVENT, update); window.removeEventListener("storage", other); };
  }, [baseSchema, mark]);
  if (!approved("storage") || view.kind === "none") return null;
  if (view.kind === "gone") return <div className="kw-glass no-print" role="status" data-storage-notice="gone">
    <p><strong>Your saved household plan is no longer in this browser.</strong></p>
    <p>Safari can delete what a website keeps in the browser after seven days of using Safari without using that site.</p>
    <p>If you downloaded a backup, you can restore it under Download and restore. <NextLink prefetch={false} href={restoreHref}>Go to Download and restore</NextLink></p>
  </div>;
  return <div className="no-print" data-storage-notice="safari">
    <p>In Safari, your saved plan can be deleted if you don’t open KeepWise for a week of using Safari. A downloaded backup keeps a copy of your household choices.{" "}
      {view.on ? <>Your last backup download here was on {dayText(view.on)}.</> : <>No backup has been downloaded in this browser yet.</>}{" "}
      <NextLink prefetch={false} href={restoreHref}>Go to Download and restore</NextLink></p>
    <p>KeepWise added to your Home Screen keeps its own saved copy, which this rule isn’t expected to clear. It starts empty, so restore a backup there first.</p>
  </div>;
}
