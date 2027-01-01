"use client";
import Link from "next/link";
import { memberButton } from "../lib/member/ui";
import { BodyPortal, Fold } from "./household/Fold";
import React, { useEffect, useRef, useState } from "react";
import { COURSE_PROGRESS_KEY, forgetCourseProgress } from "../lib/course/progress";
import { canHoldHouseholdLock } from "../lib/household/lock";
import { SHARING_HINT } from "../lib/sync/hint-key";
import { assemblePlan, type FactSet } from "../lib/first-phone/assemble";
import { EMPTY_PROGRESS, migrateProgress, progressFor, todayLocal } from "../lib/first-phone/progress";
import { MARKS_SLICE, SLICE } from "../lib/household/state";
import { approved } from "../lib/household/copy";
import { clearWithPlan, ticksRevision } from "../lib/household/check-in-ticks";
import { YEARLY } from "../lib/household/yearly-copy";
import { PROGRAMMES_SLICE } from "../lib/programmes/state";
import type { Course, MemberSchema, Tool } from "../lib/member/types";
import { checkMember, verifyAccount } from "../lib/household/browser-privacy";
import { MAX_DOWNLOAD_BYTES, openBackup } from "../lib/household/backup";
import { emptyBackup, parseBackupFile, type MemberBackup } from "../lib/member/state";
import { fileDone } from "../lib/files/output";
import { copyIsOlder } from "../lib/member/copy-date";
import { formatDay } from "../lib/first-phone/assemble";
import { keptOnDevice, mayRemove } from "../lib/first-phone/browser";
import { KEEP_ANSWERS } from "../lib/first-phone/keep-switch";
import { MEMBER_CHANGE_EVENT, NotPutBack, SavedChoicesChanged, downloadBackup, isUnreadable, readBackup, readBackupInTurn, restoreBackup, restorePlan, savedState, updateMemberHeld, withHouseholdLock } from "../lib/member/browser";
import { inTurn } from "../lib/first-phone/lock";
import { answersBelong } from "../lib/member/first-phone";
import { cookieHere, dropMarkerHeld, dropRecordsHeld, forgetCookie, notifyReminders, planHereNoted, recordBackupHeld, reminderRevision, remindersOn } from "../lib/household/storage-keep";
import { remindersAvailable } from "../lib/household/reminders-open";
import { REMINDER_WORDS } from "../lib/household/reminder-words";
import { PlanReminders } from "./household/PlanReminders";
import { planSaved } from "./household/StorageNotice";
import { deleteRecords, inIncidentTurn } from "../features/something-happened/browser";
import { INCIDENT_KEYS } from "../features/something-happened/key";
import { PairingNote } from "./FirstPhonePlan";
import { forgetSelections } from "../lib/household/concern";
import { CONVERSATION_STAGES, isTicked, keysFor, recheckFor, tickLine } from "./FirstPhoneWalkthrough";
import { COPY_ALSO, COPY_HOLDS, COPY_OTHERS, COPY_PARTS, PRACTICE_NONE, PRACTICE_SAVED, UPDATES_LINK } from "../lib/household/fold-words";

type ClearScope = "all" | "map";

/** A failed restore changes nothing, unless putting things back failed too. Then the parent is told to look. */
const restoreProblem = (error: unknown) => (error instanceof NotPutBack
  ? "Could not restore the file. We couldn’t verify your previous data. Reload to check your saved choices."
  : "Could not restore the file. Check that browser storage is available.");
/** Whether Something's happened records are kept here; null when storage can't be read (Astra B03 J03-2). */
function hasIncidents(): boolean | null {
  try { return INCIDENT_KEYS.some((key) => window.localStorage.getItem(key) !== null); } catch { return null; }
}

/** What Clear removes, and what it doesn't (Astra R58 J01-2, group clear-scope, CLM-422-467, 468). */
export const CLEAR_SCOPE = {
  title: "Clear the KeepWise choices saved in this browser",
  not: "This does not clear your browsing history or delete downloaded copies of your plan.",
} as const;

/**
 * Clear everything's line for Something's happened records. With clear-words open (CLM-422-309) it is listed whether or
 * not any exist, so opening the dialog never shows that a record was kept (Astra B03 J03-10). Closed: as before, only
 * when records exist. `unsure` is true after a clear that couldn't read storage: they are listed as possible, never as
 * there (Astra roll-157 E508, CLM-9868).
 */
export function incidentLine(records: boolean | null, unsure = false): string | null {
  if (approved("clear-words") || (records === null && unsure)) return "Any Something’s happened records, including dates and reference numbers. These are left out of the plan download.";
  return records ? "Your Something’s happened records, with their dates and reference numbers (the household download leaves this out)" : null;
}

/** Records are still here, or may be. Trying again lists them. */
const INCIDENTS_LEFT = "Household choices were cleared, but we couldn’t clear your Something’s happened records. Try again.";
/**
 * Storage couldn't be read, so nobody knows whether records remain (Astra final-29-dec F061, CLM-9868): said as that.
 * CLM-424-452. It has no group of its own, because the line above would be untrue here (roll-157 E508).
 */
export const INCIDENTS_UNKNOWN = "Household choices were cleared, but we couldn’t check whether any Something’s happened records remain. Try again.";
/**
 * Records found at confirmation that the dialog didn't list: kept, and the parent is told the clear was incomplete and
 * that starting again lists them (Astra Q17 J01-6). CLM-422-477, group clear-kept, pending; closed, INCIDENTS_LEFT.
 */
export const INCIDENTS_KEPT = "Household choices were cleared, but your Something’s happened records are still in this browser because they weren’t listed. Start the clear again to see them listed and confirm.";

/**
 * Clear everything's last two parts, each tried whatever happened to the other, so a course progress failure never
 * leaves Something's happened records behind (Astra B03 J03-2, B34 J03-8). An unreadable check counts as records that
 * may be there: deletion is tried and checked. Returns every part that may remain, in the existing words.
 */
export function clearRest(forgetCourses: () => boolean = forgetCourseProgress, incidents: () => boolean | null = hasIncidents,
  deleteIncidents: () => boolean = () => deleteRecords(), listed?: boolean): string[] {
  const left: string[] = [];
  if (!forgetCourses()) left.push("Household choices were cleared, but we couldn’t clear course progress. Try again.");
  const found = incidents();
  // Records are deleted only when the dialog listed them (Astra R40 J01-5): with clear-words closed and storage that
  // can't be read, the dialog leaves them out, so they stay. `listed` is what the dialog showed when it opened.
  const shown = listed ?? incidentLine(found) !== null;
  // Never left without a word: the next confirmation lists them (Q18 J01-14). Records the dialog didn't list are never
  // deleted, and the clear is never reported as complete while they stay (Astra Q17 J01-6).
  if (found !== false) {
    // Only records seen to be there are said to be there; unreadable storage says it couldn't check.
    const line = found === null ? INCIDENTS_UNKNOWN : INCIDENTS_LEFT;
    if (!shown) left.push(found === true && approved("clear-kept") ? INCIDENTS_KEPT : line);
    else if (!deleteIncidents()) left.push(line);
  }
  return left;
}

/** The note that sharing is starting or on, exactly as stored: written before a start reads the plan (lib/sync/client.ts). */
function sharingNote(): string | null {
  try { return window.localStorage.getItem(SHARING_HINT); } catch { return null; }
}

async function prepareClear(still: () => boolean) {
  const { sharingHint, markClearedHere } = await import("../lib/sync/client");
  // Never pause sharing for an adult who left while this was loading (Astra Q17 J01-2).
  if (!still()) return "unknown";
  if (sharingHint()?.state === "starting") return "unknown";
  // Pause sharing before either clear so the deletion stays on this browser.
  return markClearedHere();
}

function stepCount(progress: MemberBackup["progress"]) {
  const plans = progress.version === 3 ? Object.values(progress.completed) : [progress];
  return plans.reduce((count, plan) => count + Object.keys(plan.completed).length, 0);
}

/**
 * Everything a clear would delete, as one string (Astra Q17 J01-3): taken when the dialog opens and compared in the step
 * that deletes.
 */
export function clearRevision(schema: MemberSchema, scope: ClearScope): string {
  // Plan reminders go with Clear everything, so turning them on in another tab after the list was shown asks again
  // (Astra roll-96 Q06 J01-5).
  const others = scope === "all" ? [COURSE_PROGRESS_KEY, ...INCIDENT_KEYS] : [];
  // Check-in ticks go with the plan in both, so a tick saved after the list was shown asks again too (Astra H07 J01-3).
  return JSON.stringify([savedState(schema), ...others.map((key) => {
    try { return window.localStorage.getItem(key); } catch { return false; }
  }), scope === "all" ? reminderRevision() : null, ticksRevision()]);
}
/** Something was saved after the dialog opened (CLM-400-108). Until it is approved, the shorter line already in use. */
const changedSinceAsked = () => (approved("clear-changed")
  ? "Nothing was cleared. What’s saved here may have changed. Check the list again. The download leaves out course progress and Something’s happened records. If you still need anything listed, cancel until you’ve kept it safely. Otherwise, confirm again."
  : "Nothing was changed.");
/** This browser can't hold back a save in another tab (CLM-400-107). Until it is approved, the line already in use. */
const cannotReplace = () => (approved("restore-old-browser")
  ? "Nothing was replaced. We can’t safely replace saved choices in this browser. Try updating it or restoring your file in another browser you trust."
  : "Could not restore the file. Check that browser storage is available.");
const SHARING_UNSURE = "Couldn’t check whether this browser shares the household plan, so nothing was replaced. Try again, or open the Sharing page.";

/** What is saved in this browser right now, as one string to compare (Astra A08 J06-2). See savedState for unreadable records. */
export function savedNow(schema: MemberSchema): string {
  return savedState(schema);
}

/**
 * Whether saved choices are still as they were. An unreadable read is never evidence that nothing changed (Astra R40
 * J01-1): two failed reads don't compare equal. The only way past unreadable storage is the preview's explicit recovery.
 */
export function unchanged(before: string | null, now: string): boolean {
  return before !== null && !isUnreadable(before) && now === before;
}

/** The existing line for saved choices that can't be read: also shown when a restore can't be read back (R40 J01-3). */
export const UNREADABLE = "Saved choices could not be read. Download is unavailable until you restore a valid file or clear everything saved in this browser.";

/** The adult this page acts for: undefined on a page with no account, null once the account is unavailable. */
type Adult = ReturnType<typeof checkMember> | null;
export function accountNow(): Adult {
  try { return checkMember(); } catch { return null; }
}
/**
 * Still the adult who started the operation (Astra R40 J01-2): checked after every wait and just before a restore,
 * clear or download result. Never true once the account is unavailable.
 */
export function sameAdult(start: Adult, now: Adult = accountNow()): boolean {
  return start !== null && now === start;
}

/**
 * Saved choices changed after the adult last saw them (another tab, another window, a sync): never replace them on
 * the earlier press (Astra A08 J06-2). With CLM-3997 (group restore-recheck, pending) the preview stays and asks for a
 * fresh press. Closed: the preview closes with the existing "Preview closed." and nothing is replaced.
 */
export function changedSincePreview(): { keepPreview: boolean; message: string } {
  return approved("restore-recheck")
    ? { keepPreview: true, message: "Your saved choices may have changed since this preview opened. Check the preview, then press Replace saved choices again to go ahead." }
    : { keepPreview: false, message: "Preview closed." };
}

/**
 * The preview, when the restore will leave this browser's first-phone steps as they are: said whether or not the file
 * holds answers, from the decision the restore acts on (Astra H07 J01-2). CLM-424-410, group restore-kept, pending;
 * closed, nothing is added.
 */
export function keptStepsLine(plan: ReturnType<typeof restorePlan>): string | null {
  return plan !== "blocked" && plan.keepProgress && approved("restore-kept")
    ? "Your first-phone answers and dated steps in this browser stay as they are. The steps in this download won’t replace them."
    : null;
}

/** After a restore that kept this device's first-phone answers (Astra A08 J06-3; CLM-3998, group restore-kept, pending). */
export function restoredMessage(keptAnswers: boolean): string {
  return keptAnswers && approved("restore-kept")
    ? "Your existing first-phone answers and dated steps were kept. The other saved choices were restored from your file."
    : "Household choices restored in this browser.";
}

/**
 * Folded (household-page): the saved parts a download also holds, by the names a parent knows them by. The map and its
 * marks read as one sentence (COPY_ALSO); a part with no plain name is listed by its stored name, as before.
 */
export function alsoIncludes(slices: readonly string[]): string {
  const known = slices.filter((slug) => COPY_PARTS[slug]);
  const others = slices.filter((slug) => !COPY_PARTS[slug]).map((slug) => slug.replace(/-/g, " "));
  if (!others.length && known.length === 2) return COPY_ALSO;
  const parts = [...known.map((slug) => COPY_PARTS[slug]), ...(others.length ? [COPY_OTHERS + others.join(", ")] : [])];
  return `The download also includes ${parts.length > 1 ? parts.slice(0, -1).join(", ") + " and " + parts.at(-1) : parts[0]}.`;
}

/**
 * The restore preview's first-phone line. A household file holds no Keep tick (lib/first-phone/choices.ts), so restored
 * answers last only in this tab; CLM-3988 says so once its group (restore-answers) is open. Closed: as before.
 */
export function restoredAnswersLine(included: boolean, keptHere = false): string | null {
  if (!included) return "No first-phone answers in this download.";
  // This device keeps answers, so a restore leaves them as stored (lib/member/browser.ts): no claim the file's are included.
  if (keptHere) return null;
  return KEEP_ANSWERS && approved("restore-answers")
    ? "First-phone answers included. Restored answers disappear when you reload or close this tab unless you tick “Keep my answers on this device” on your plan."
    : "First-phone answers included.";
}
/**
 * B03 F4 (25 Dec): a copy older than changes saved here is never restored straight from the file picker; it always goes
 * through the preview and its "Replace saved choices" press. No new words: this is the existing confirm step.
 */
export function needsPreview(schema: MemberSchema, incoming: MemberBackup, current: MemberBackup): boolean {
  return !!schema.sliceReaders || copyIsOlder(incoming, current);
}

/**
 * The restore preview's date lines (CLM-3992, CLM-3993, group restore-date, pending): the day the copy was saved, and
 * a note when it is older than changes saved in this browser. Closed: no lines, as before.
 */
export function restoreDateLines(incoming: MemberBackup, current: MemberBackup): string[] {
  if (!approved("restore-date")) return [];
  const lines = incoming.savedOn ? [`Saved on ${formatDay(incoming.savedOn)}.`] : [];
  // An undated copy is compared by its last recorded activity, so "older" claimed more than is known (Astra B07 J02-3).
  if (copyIsOlder(incoming, current)) lines.push("This copy may be missing changes saved in this browser. If you’re not sure which to keep, download your saved plan first.");
  return lines;
}

/**
 * The preview's warning when the file has no household map and this browser has one: restoring removes it (Astra B03
 * J03-5; CLM-422-310, group restore-no-map, pending). Closed: no line, as before.
 */
export function noMapLine(incoming: MemberBackup, current: MemberBackup): string | null {
  const hasMap = (backup: MemberBackup) => backup.version === 2 && backup.member.slices[SLICE] !== undefined;
  return approved("restore-no-map") && hasMap(current) && !hasMap(incoming)
    ? "This file has no household map. Restoring it will remove the map and completed steps saved here." : null;
}
export function MemberHousehold({ schema, facts, courses, tools, forgetKept, markKept }: {
  schema: MemberSchema; facts: FactSet;
  courses: (Pick<Course, "id" | "title"> & { lessons: { title: string }[] })[]; tools: Pick<Tool, "id" | "title">[];
  /** The server action forgetPlanKept (lib/household/plan-kept.ts): after "Clear everything", no note that the plan has gone. */
  forgetKept?: () => Promise<boolean>;
  /** The server action markPlanKept, for plan reminders (components/household/PlanReminders.tsx). */
  markKept?: (seconds?: number) => Promise<boolean>;
}) {
  const [backup, setBackup] = useState<MemberBackup>(() => emptyBackup(schema));
  const [pendingBackup, setPendingBackup] = useState<MemberBackup | null>(null);
  // What was saved here when the adult last confirmed (the preview opening, or a fresh press after a change).
  const confirmed = useRef<string | null>(null);
  // The adult the open preview belongs to (Astra R40 J01-2). Null with no preview open.
  const previewFor = useRef<{ adult: Adult } | null>(null);
  // The preview opened on saved choices that can't be read: it says so, and Replace is the explicit recovery (R40 J01-1).
  const [recovering, setRecovering] = useState(false);
  // Clear everything's line for Something's happened records, fixed when the dialog opens (Astra R40 J01-5).
  const [incidents, setIncidents] = useState<string | null>(null);
  // Whether Clear everything's list names plan reminders: they were on for this adult when the dialog opened.
  const [reminders, setReminders] = useState(false);
  // The last clear may have left some: the next one names them even if the browser won't say (Astra Q18 J01-14).
  const incidentsLeft = useRef(false);
  // What was saved when the dialog opened, or when it last asked again.
  const revision = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [scope, setScope] = useState<ClearScope | null>(null);
  const [clearing, setClearing] = useState(false);
  // A download in progress: Confirm clear waits for it, and a result that lands after a clear is dropped (B03 J03-3).
  const [downloading, setDownloading] = useState(false);
  const confirmation = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const selection = useRef(0);
  // Which fold the last message belongs to, so it shows once: under "Keep a copy" or under "Clear everything".
  const [from, setFrom] = useState<"copy" | "clear">("copy");
  useEffect(() => {
    if (scope) confirmation.current?.showModal();
    else confirmation.current?.close();
  }, [scope]);
  useEffect(() => {
    function load() {
      // A preview opened by an adult who has since left goes, with anything still waiting on it (Astra R40 J01-2).
      if (previewFor.current && !sameAdult(previewFor.current.adult)) {
        selection.current += 1; confirmed.current = null; previewFor.current = null;
        setPendingBackup(null); setRecovering(false);
      }
      try { setBackup(readBackup(schema)); setReady(true); setMessage(""); }
      catch { setBackup(emptyBackup(schema)); setReady(false); setMessage(UNREADABLE); }
    }
    load(); window.addEventListener("storage", load); window.addEventListener(MEMBER_CHANGE_EVENT, load);
    return () => { window.removeEventListener("storage", load); window.removeEventListener(MEMBER_CHANGE_EVENT, load); };
  }, [schema]);
  const plan = backup.choices ? assemblePlan(facts, backup.choices, todayLocal()) : null;
  const slices = backup.version === 2 ? Object.keys(backup.member.slices) : [];
  const pendingSlices = pendingBackup?.version === 2 ? Object.keys(pendingBackup.member.slices) : [];
  const phone = backup.choices?.childPhone;
  const plans = backup.progress.version === 3 ? backup.progress : phone && migrateProgress(backup.progress, phone);
  // No child's number or ticks until an adult has said that these answers are for that child (R38 J01-1).
  const belong = !!plans && !!backup.choices && answersBelong(plans, backup.choices);
  const progress = plans && phone && belong ? progressFor(plans, phone) : EMPTY_PROGRESS;
  const stepsTitle = belong ? <>Your set-up and conversation steps for Child {plans?.child}</> : "Your set-up and conversation steps";
  const review = plan ? recheckFor(plan, progress) : null;
  /** A shared household plan is never replaced from a file: the next sync would read it as edits for every adult. */
  async function refusedWhileSharing(): Promise<boolean> {
    try { if (checkMember()) await verifyAccount(); }
    catch { setMessage("Sign in again before restoring a download."); return true; }
    const { sharingState } = await import("../lib/sync/client");
    const state = await sharingState().catch(() => "unknown" as const);
    if (state === "private") return false;
    setMessage(state === "shared"
      ? "This browser shares the household plan, so a file can’t replace it here. Stop sharing on the Sharing page first. Nothing was changed."
      : SHARING_UNSURE);
    return true;
  }
  /** Closes the preview and stops anything still waiting on it. */
  function dropPreview() {
    selection.current += 1;
    confirmed.current = null; previewFor.current = null;
    setPendingBackup(null); setRecovering(false);
  }
  /**
   * `expected` is what the adult confirmed: restoreBackup checks it in the step that writes, while this browser's other
   * tabs wait on the household lock (Astra R40 J01-1). `still` is checked again once the lock is held: a Cancel, a later
   * press or a change of adult while waiting writes nothing (R40 J01-2). False when nothing was written.
   */
  async function applyBackup(incoming: MemberBackup, expected: string, still: () => boolean): Promise<boolean> {
    // What the restore really does with first-phone steps, decided in the same step that writes (Astra H07 J01-2): kept
    // steps stay whether or not the file holds answers, and damaged ones are replaced (J01-1).
    let keptAnswers = false;
    // The household lock first, then the first-phone writers' turn, so a tick being saved in another tab is never
    // undone by this restore (Astra R38 J01-2). The checks and the write stay one synchronous step inside both.
    const written = await withHouseholdLock(() => inTurn((alone) => {
      if (!still()) return false;
      // Without the lock, a save in another tab could be lost, even in a browser that looks empty (Astra Q17 J01-1, roll-44 Q06 J01-2).
      if (!(alone && canHoldHouseholdLock())) return "no-lock" as const;
      const plan = restorePlan(schema);
      keptAnswers = plan !== "blocked" && plan.keepProgress;
      restoreBackup(incoming, schema, { expected });
      return true;
    }));
    if (written === "no-lock") { setMessage(cannotReplace()); return true; }
    if (!written) return false;
    // A second press still waiting on its sharing check (a double click) must not report on this finished restore.
    dropPreview();
    forgetSelections();
    // Show what was actually saved: kept first-phone answers and their steps stay as they were (Astra A08 J06-3). If it
    // can't be read back, no plan shows, never the file's (Astra R40 J01-3), and the page says the choices can't be read.
    let saved: MemberBackup;
    try { saved = readBackup(schema); }
    catch { setBackup(emptyBackup(schema)); setReady(false); setMessage(UNREADABLE); return true; }
    setBackup(saved);
    setReady(true);
    setMessage(restoredMessage(keptAnswers));
    return true;
  }
  async function download() {
    if (downloading) return;
    const attempt = selection.current;
    const adult = accountNow();
    // A new attempt never leaves the last one's "prepared" line on screen (Astra B34 J03-4).
    setMessage("");
    setDownloading(true);
    // Cleared or restored meanwhile, or the adult has left: nothing about this download shows (Astra B03 J03-3, R40 J01-4).
    const current_ = () => attempt === selection.current && sameAdult(adult);
    try {
      const outcome = await downloadBackup(await readBackupInTurn(schema), schema);
      if (!current_()) return;
      if (outcome === "cancelled" || outcome === "busy") return;
      if (!fileDone(outcome)) { setMessage("Could not download valid saved choices. Nothing was changed."); return; }
      // Plan reminders' backup date: only while this adult has them on, for the adult who started the download, checked
      // again with the lock held, and this window's notes are told at once (Astra A08 J06-5, J06-9).
      if (remindersAvailable() && await withHouseholdLock(() => recordBackupHeld(todayLocal(), adult?.owner ?? null))) notifyReminders();
      if (!current_()) return;
      // The screen is never set back to the choices as they were when the download began: another tab may have cleared
      // or changed them since (Astra R40 J01-4). The storage and change listeners keep the screen current.
      setMessage("Download prepared from your saved choices.");
    } catch { if (current_()) setMessage("Could not download valid saved choices. Nothing was changed."); }
    finally { setDownloading(false); }
  }
  function askToClear(value: ClearScope) {
    if (ready) setMessage("");
    listToClear(value);
    setScope(value);
  }
  /** What the dialog lists, and what is saved as it does. */
  function listToClear(value: ClearScope) {
    revision.current = clearRevision(schema, value);
    setIncidents(value === "all" ? incidentLine(hasIncidents(), incidentsLeft.current) : null);
    setReminders(value === "all" && remindersOn(accountNow()?.owner ?? null));
  }
  async function clear() {
    if (!scope || clearing || downloading) return;
    setClearing(true);
    selection.current += 1;
    const adult = accountNow();
    const sharing = sharingNote();
    // The dialog stays open on a change, with its list brought up to date, for a fresh Confirm.
    const askAgain = (after = "") => { listToClear(scope); setMessage(changedSinceAsked() + after); setClearing(false); };
    if (revision.current !== clearRevision(schema, scope)) { askAgain(); return; }
    let again = false;
    const mark = await prepareClear(() => sameAdult(adult)).catch(() => "unknown" as const);
    const pause = mark === "marked" ? " Sharing is paused on this browser. Other adults keep their copy." : "";
    try {
      // The adult who pressed Confirm, checked again after the wait and before anything is deleted (Astra R40 J01-2).
      if (!sameAdult(adult)) { setMessage(""); return; }
      const unsure = "Nothing was cleared. We couldn’t check or pause sharing here. Try again or stop sharing on the Sharing page first.";
      if (mark !== "private" && mark !== "marked") { setMessage(unsure); return; }
      // The writes hold the household lock, so a restore or clear in another tab waits; the adult is checked again once
      // it is held (Astra R40 J01-1, J01-2). Clearing also takes its turn with ticks being saved (Astra R38), inside the
      // household lock, and with Something's happened records being saved. Without Web Locks this runs at once, as one step: a person must always be able to remove what is saved here.
      const cleared = await withHouseholdLock(() => inTurn((alone) => inIncidentTurn(() => {
        mayRemove(alone);
        if (!sameAdult(adult)) return null;
        // Sharing started or stopped, or something was saved, while this waited (Astra Q17 J01-2, J01-3).
        if (sharingNote() !== sharing) return "sharing" as const;
        if (revision.current !== clearRevision(schema, scope)) return "changed" as const;
        if (scope === "map") {
          // Match storeHousehold(slices, null) without importing the plan's corrections JSON into this client.
          updateMemberHeld(schema, (member) => {
            if (member.version !== 2) return member;
            const slices = { ...member.slices };
            delete slices[SLICE];
            delete slices[MARKS_SLICE];
            delete slices[PROGRAMMES_SLICE];
            return { ...member, slices };
          });
        } else {
          restoreBackup(emptyBackup(schema), schema, { clear: true });
          // Plan reminders and their backup date go with everything else (Astra A08 J06-8). The marker waits for the
          // cookie to go, below, so a cookie that stays is never later read as choices lost by the browser (J06-7).
          dropRecordsHeld();
        }
        dropPreview();
        forgetSelections();
        return scope === "all" ? clearRest(forgetCourseProgress, hasIncidents, () => deleteRecords(), incidents !== null) : [];
      })));
      if (cleared === null) { setMessage(""); return; }
      if (cleared === "sharing") { setMessage(unsure); return; }
      if (cleared === "changed") { again = true; askAgain(pause); return; }
      // Cleared on purpose: no note later saying the plan has gone. Its cookie goes before the page says that it's done,
      // and the page says so if it couldn't (Astra A08 J06-7).
      const left = [...cleared];
      // Check-in ticks go with the plan: deleted and checked before the page says the clear is done, not left to the
      // household page's own tidy-up, which needs that page to stay open (Astra H07 J01-3). Ticks are only ever saved
      // while yearly-check-in is open, so its line is the one that says they stayed.
      if (!await clearWithPlan() && approved("yearly-check-in")) left.push(YEARLY.notCleared);
      if (scope === "all" && forgetKept) {
        const had = remindersAvailable() && (reminders || planHereNoted() || cookieHere());
        if (await forgetCookie(forgetKept)) await withHouseholdLock(() => dropMarkerHeld(null, planSaved(schema)));
        else if (had) left.push(REMINDER_WORDS.clearCookieLeft);
        notifyReminders();
      }
      if (scope === "all") incidentsLeft.current = left.includes(INCIDENTS_LEFT) || left.includes(INCIDENTS_KEPT) || left.includes(INCIDENTS_UNKNOWN);
      if (left.length) { setMessage(left.join(" ") + pause); return; }
      setMessage((scope === "map"
        ? "Household map, done marks and programme progress cleared. Your other choices are still here."
        : "All the listed choices and progress were cleared from this browser.") + pause);
    } catch {
      // The member store rolls back failed writes. Check before claiming it succeeded.
      let kept = false;
      try { kept = ready && JSON.stringify(readBackup(schema)) === JSON.stringify(backup); }
      catch { /* Storage is still unavailable. */ }
      setMessage("Could not clear your choices. Browser storage failed. " + (kept
        ? "Your previous data was kept."
        : "We couldn’t verify your previous data. Reload to check your saved choices.") + pause
        + (mark === "marked" ? " To finish, open the Sharing page and use Stop sharing." : ""));
    } finally {
      setClearing(false);
      if (!again) setScope(null);
    }
  }
  const taskLabels = new Map<string, string>([
    ...(plan?.steps ?? []).map((step) => [`today:${step.id}`, step.title] as const),
    ...CONVERSATION_STAGES.flatMap((stage) => stage.tasks.map((task) => [`${stage.id}:${task.id}`, task.title] as const)),
  ]);
  // The folded layout and its plain labels (CLM-3934 to 3942) wait for Ben (group household-page). Closed, the page
  // keeps its earlier unfolded layout and labels exactly.
  const folded = approved("household-page");
  const portal = (dialog: React.ReactElement) => folded ? <BodyPortal>{dialog}</BodyPortal> : dialog;
  const pairing = plan && <PairingNote pairing={plan.pairing} maker={plan.choices.childPhone === "iphone" ? "Apple" : "Google"} />;
  const stepList = (shown: NonNullable<typeof plan>) => <ul>
    {keysFor(shown).map((key) => <li key={key}>{taskLabels.get(key)}{belong && <> — {isTicked(progress, key) ? tickLine(progress.completed[key]) : "Still open."}</>}</li>)}
  </ul>;
  const clearButtons = <>
    <button type="button" style={memberButton} className="button button-secondary" aria-haspopup="dialog" onClick={() => { setFrom("clear"); askToClear("all"); }}>{approved("clear-scope") ? CLEAR_SCOPE.title : "Clear everything saved in this browser"}</button>
    {schema.sliceReaders && <button type="button" style={{ ...memberButton, fontSize: "0.875rem", padding: "0.5rem 0.75rem" }}
      className="button button-secondary" aria-haspopup="dialog" disabled={!ready} onClick={() => { setFrom("clear"); askToClear("map"); }}>Clear only the household map</button>}
  </>;
  // Unfolded, the section itself answers links to #keep-a-copy (the menu, lessons, practice); folded, its fold does.
  // Folded, the fold's own heading ("Keep a copy of your saved plan") names this part, so no second heading sits straight
  // under it, and nothing in a closed fold reads as a heading with no text after it (rehearsal 2, B3 item 5).
  const copySection = <section id={folded ? undefined : "keep-a-copy"} className="no-print"><span id="backup" />{!folded && <h2>Download and restore</h2>}
      <p>{folded ? COPY_HOLDS : "A download includes first-phone answers, dated set-up ticks, completed lessons, tool choices and fictional branch choices."} Restoring replaces those saved choices in this browser. Keep your download somewhere private. Signing out hides saved choices and tries to clear them from this browser. Files you have downloaded stay on your device. Only this account can restore a new household download here.</p>
      {schema.sliceReaders && <p>{slices.length > 0
        ? folded ? alsoIncludes(slices) : `The download also includes saved choices for ${slices.map((slug) => slug.replace(/-/g, " ")).join(", ")}.`
        : "There are no saved choices from additional tools in this browser."}</p>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>
        <button type="button" style={memberButton} className="button button-primary" disabled={!ready} data-kw-save onClick={() => { setFrom("copy"); void download(); }}>{folded ? "Download your saved plan" : "Download household JSON"}</button>
        <button type="button" style={memberButton} className="button button-secondary" onClick={() => { setFrom("copy"); file.current?.click(); }}>{folded ? "Restore your saved plan" : "Restore household JSON"}</button>
        {!folded && clearButtons}
      </div>
      {/* Folded: at the end of the page, so it shows when "Clear everything" is pressed in its own fold below. */}
      {portal(<dialog ref={confirmation} aria-labelledby="clear-title" onCancel={(event) => {
        if (clearing) event.preventDefault(); else setScope(null);
      }} style={{ maxWidth: "min(32rem, 92vw)", background: "var(--canvas)", color: "var(--text)", border: "none", borderRadius: "var(--radius-card)" }}>
        {scope && <>
          <h3 id="clear-title">{scope === "all" ? approved("clear-scope") ? `${CLEAR_SCOPE.title}?` : "Clear everything saved in this browser?" : "Clear only the household map?"}</h3>
          <p>This removes the following from this browser.</p>
          {approved("clear-scope") && <p>{CLEAR_SCOPE.not}</p>}
          <ul>
            {scope === "all" && <>
              <li>Lessons and progress, including academy activities</li>
              <li>Course progress (the household download leaves this out)</li>
              <li>First-phone answers and dated steps</li>
              <li>Practice choices</li>
              <li>Saved sheets, tools and their choices</li>
              {incidents && <li>{incidents}</li>}
              {reminders && <li>{REMINDER_WORDS.clearItem}</li>}
            </>}
            <li>The household map and its done marks</li>
            <li>Programme progress</li>
          </ul>
          {scope === "map" && <p>You keep your lessons, course progress, first-phone answers and steps, practice, tools and academy progress.</p>}
          <p>Your membership is held on your account, not in this browser. You keep both your account and membership.</p>
          <p>If this browser shares the plan, sharing here must pause before we can clear it. Other adults keep their copy.</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>
            <button type="button" style={memberButton} className="button button-secondary" disabled={clearing} onClick={() => setScope(null)}>Cancel</button>
            <button type="button" style={memberButton} className="button button-secondary" disabled={!ready || clearing || downloading} data-kw-save onClick={download}>Download first</button>
            <button type="button" style={memberButton} className="button button-primary" disabled={clearing || downloading} onClick={clear}>{scope === "all" ? "Confirm clear everything" : "Confirm clear map"}</button>
          </div>
          <p role="status">{clearing ? "Clearing…" : message}</p>
        </>}
      </dialog>)}
      <label style={{ display: "block", marginTop: "1rem" }} onChangeCapture={() => setFrom("copy")}>{folded
        ? schema.sliceReaders ? "Your saved plan file, to preview" : "Your saved plan file (replaces saved choices)"
        : schema.sliceReaders ? "Household JSON file to preview" : "Household JSON file (replaces saved choices)"}
        <input ref={file} type="file" accept="application/json,.json" style={{ maxWidth: "100%" }} onChange={async (event) => {
          const input = event.currentTarget; const selected = input.files?.[0]; input.value = "";
          if (!selected) return;
          const sequence = ++selection.current;
          setPendingBackup(null); setRecovering(false); previewFor.current = null; confirmed.current = null;
          // What is saved as the adult picks the file, and whose account it is. Anything that changes either later
          // asks again or stops (Astra A08 J06-2, R40 J01-2).
          const before = savedNow(schema);
          const adult = accountNow();
          const sharing = sharingNote();
          const stillHere = () => sequence === selection.current && sameAdult(adult);
          if (selected.size > MAX_DOWNLOAD_BYTES) { setMessage("That file is too large. Nothing was loaded."); return; }
          try {
            const text = await selected.text();
            if (!stillHere()) return;
            const parsed = checkMember() ? await openBackup(text, schema) : parseBackupFile(text, schema);
            if (!stillHere()) return;
            if (!parsed) { setMessage("Choose a household download made with this account. Older files without an account link cannot be restored here."); return; }
            // Compare with what is saved now, not the page's earlier copy (Astra A08 J06-2).
            let current = backup;
            try { current = readBackup(schema); } catch { /* Unreadable: the earlier copy decides, as before. */ }
            const preview = () => {
              const now = savedNow(schema);
              confirmed.current = now;
              previewFor.current = { adult };
              setRecovering(isUnreadable(now));
              setPendingBackup(parsed);
              setMessage("Download ready to preview.");
            };
            if (needsPreview(schema, parsed, current) || isUnreadable(before)) preview();
            else if (!await refusedWhileSharing() && sequence === selection.current) {
              if (!sameAdult(adult)) { setMessage("Sign in again before restoring a download."); return; }
              // Saved choices changed during the sharing check, or can't be read: show the preview rather than replace
              // them unseen (Astra A08 J06-2, R40 J01-1).
              const now = savedNow(schema);
              if (!unchanged(before, now)) preview();
              else {
                try {
                  if (!await applyBackup(parsed, before, () => stillHere() && sharingNote() === sharing) && stillHere()) setMessage(SHARING_UNSURE);
                }
                catch (error) { if (error instanceof SavedChoicesChanged) preview(); else throw error; }
              }
            }
          } catch (error) { if (sequence === selection.current) setMessage(restoreProblem(error)); }
        }} />
      </label>
      {pendingBackup && <div>
        <h3>Preview household download</h3>
        {/* Saved choices that can't be read: Replace is the explicit recovery, never a silent overwrite (R40 J01-1). */}
        {recovering && <p>{UNREADABLE}</p>}
        {(() => { const line = restoredAnswersLine(!!pendingBackup.choices, keptOnDevice()); return line && <p>{line}</p>; })()}
        {restoreDateLines(pendingBackup, backup).map((line) => <p key={line}>{line}</p>)}
        {(() => { const line = noMapLine(pendingBackup, backup); return line && <p>{line}</p>; })()}
        <p>{Object.keys(pendingBackup.member.lessons).length} lesson records, {Object.keys(pendingBackup.member.tools).length} saved sheets and {stepCount(pendingBackup.progress)} step records.</p>
        <p>{pendingSlices.length > 0 ? `This download includes choices for ${pendingSlices.map((slug) => slug.replace(/-/g, " ")).join(", ")}.` : "No choices from additional tools."}</p>
        <p>Restoring replaces this browser’s household choices and progress.</p>
        {(() => { const line = keptStepsLine(restorePlan(schema)); return line && <p>{line}</p>; })()}
        <button type="button" style={memberButton} className="button button-primary" onClick={async () => {
          const sequence = selection.current;
          const owner = previewFor.current;
          const sharing = sharingNote();
          if (await refusedWhileSharing() || sequence !== selection.current) return;
          // The preview belongs to the adult who opened it: checked after the wait, before anything is written (R40 J01-2).
          if (!owner || !sameAdult(owner.adult)) { dropPreview(); setMessage("Sign in again before restoring a download."); return; }
          // Saved choices changed since the adult last confirmed: ask again, whatever the wording state (A08 J06-2).
          // Unreadable passes only when this preview opened on unreadable choices and said so: the explicit recovery.
          const now = savedNow(schema);
          const expected = confirmed.current;
          const recovery = recovering && isUnreadable(now) && now === expected;
          const changed = () => {
            const { keepPreview, message: line } = changedSincePreview();
            if (keepPreview) { selection.current += 1; confirmed.current = now; setRecovering(isUnreadable(now)); }
            else dropPreview();
            setMessage(line);
          };
          if (expected === null || (!recovery && !unchanged(expected, now))) { changed(); return; }
          try {
            const still = () => sequence === selection.current && sameAdult(owner.adult);
            if (!await applyBackup(pendingBackup, expected, () => still() && sharingNote() === sharing)) {
              if (!sameAdult(owner.adult)) { dropPreview(); setMessage("Sign in again before restoring a download."); }
              // Sharing started or stopped while this waited (Astra Q17 J01-2).
              else if (still()) setMessage(SHARING_UNSURE);
            }
          }
          catch (error) {
            if (error instanceof SavedChoicesChanged) changed();
            else setMessage(restoreProblem(error));
          }
        }}>Replace saved choices</button>{" "}
        <button type="button" style={memberButton} className="button button-secondary" onClick={() => {
          // Any restore still waiting on its sharing check must not finish after Cancel (Astra A08 J06-1).
          selection.current += 1; confirmed.current = null;
          dropPreview(); setMessage("Preview closed.");
        }}>Cancel restore</button>
      </div>}
      <p role="status" aria-live="polite">{!folded || from === "copy" ? message : ""}</p>
      {/* Plan reminders: off until the adult turns them on (Astra A08 J06-4). Nothing shows while they can't be offered. */}
      {markKept && forgetKept && remindersAvailable() && <PlanReminders schema={schema} markKept={markKept} forgetKept={forgetKept} />}
    </section>;
  return <>
    <p>Your plan, choices and dated steps stay in this browser. Downloads contain only the choices and progress listed here. No account or payment details are included.</p>
    <section><h2>First phone</h2>
      {!plan ? <p>Start with the <a href="/start">four first-phone questions</a>. No saved plan is available here yet.</p> : <>
        <p>{plan.summary}</p>
        {folded ? <Fold id="first-phone-pairing" level={3} title="How your phones work together" hint={plan.pairing.title}>{pairing}</Fold> : pairing}
        <p>Sources last checked {plan.lastChecked}. {review?.finishedOn ? `30-day re-check on ${review.recheck}.` : `30-day re-check — ${review?.recheck}${review?.recheck.endsWith(".") ? "" : "."}`}</p>
        {folded ? <Fold id="first-phone-steps" level={3} title={stepsTitle}
          hint={belong ? `${keysFor(plan).filter((key) => isTicked(progress, key)).length} of ${keysFor(plan).length} done` : undefined}>{stepList(plan)}</Fold>
          : <><h3>{stepsTitle}</h3>{stepList(plan)}</>}
      </>}
      <p><Link prefetch={false} href="/plan">Open your plan</Link> · <Link prefetch={false} href="/library/first-phone">Continue set-up</Link> · <Link prefetch={false} href="/library/first-phone/pack">Print the unified handover pack</Link></p>
      <p>The pack keeps its agreement checkboxes for that printout only. {folded
        ? "They are not saved or included in the download of your saved plan."
        : "They are not saved or included in the JSON download."}</p>
    </section>
    <section><h2>Lessons you marked complete</h2>
      {Object.keys(backup.member.lessons).length === 0 ? <p>No lessons marked complete in this browser.</p> : <ul>
        {courses.flatMap((course) => course.lessons.map((lesson, i) => {
          const day = backup.member.lessons[`${course.id}:${i}`];
          return day ? <li key={`${course.id}:${i}`}><a href={`/library/courses/${course.id}`}>{course.title}: {lesson.title}</a> — Marked complete by you on {day}.</li> : null;
        }))}
      </ul>}
    </section>
    <section><h2>Saved sheets and practice</h2>
      <p>Continue a sheet or explore another fictional opening. There are no grades.</p>
      <ul>{tools.filter((tool) => backup.member.tools[tool.id]).map((tool) => <li key={tool.id}><a href={`/library/tools/${tool.id}`}>{tool.title}</a></li>)}</ul>
      {/* Plain words wait for Ben with the folded layout (group household-page); closed, the earlier words stay. */}
      <p>{Object.keys(backup.member.practice).length ? folded ? PRACTICE_SAVED : "Fictional openings are saved for your next visit."
        : folded ? PRACTICE_NONE : "No fictional openings chosen yet."} <Link href="/library/practice" prefetch={false}>Open practice</Link></p>
      <p><Link prefetch={false} href="/library/whats-changing">{folded ? UPDATES_LINK : "Match source consultations to your saved first-phone choices"}</Link></p>
    </section>
    {folded ? <>
      {/* Everything in it is for the screen (download, restore), so the fold isn't printed as a heading over nothing. */}
      <Fold id="keep-a-copy" className="no-print" title="Keep a copy of your saved plan" hint="Download it, or bring it to a new phone or browser.">{copySection}</Fold>
      <Fold id="clear-everything" title={approved("clear-scope") ? CLEAR_SCOPE.title : "Clear everything saved in this browser"} hint="Your account and membership stay.">
        {approved("clear-scope") && <p>{CLEAR_SCOPE.not}</p>}
        <div className="no-print" style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>{clearButtons}</div>
        {/* The result of a clear, here too: the copy section above may be closed. */}
        <p role="status" aria-live="polite">{from === "clear" ? message : ""}</p>
      </Fold>
    </> : copySection}
  </>;
}