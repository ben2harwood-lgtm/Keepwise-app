"use client";
import Link from "next/link";
import { memberButton } from "../lib/member/ui";
import { BodyPortal, Fold } from "./household/Fold";
import React, { useEffect, useRef, useState } from "react";
import { forgetCourseProgress } from "../lib/course/progress";
import { assemblePlan, type FactSet } from "../lib/first-phone/assemble";
import { EMPTY_PROGRESS, migrateProgress, progressFor, todayLocal } from "../lib/first-phone/progress";
import { MARKS_SLICE, SLICE } from "../lib/household/state";
import { approved } from "../lib/household/copy";
import { PROGRAMMES_SLICE } from "../lib/programmes/state";
import type { Course, MemberSchema, Tool } from "../lib/member/types";
import { checkMember, verifyAccount } from "../lib/household/browser-privacy";
import { MAX_DOWNLOAD_BYTES, openBackup } from "../lib/household/backup";
import { emptyBackup, parseBackupFile, type MemberBackup } from "../lib/member/state";
import { fileDone } from "../lib/files/output";
import { copyIsOlder } from "../lib/member/copy-date";
import { formatDay } from "../lib/first-phone/assemble";
import { keptOnDevice } from "../lib/first-phone/browser";
import { MEMBER_CHANGE_EVENT, downloadBackup, readBackup, restoreBackup, updateMember } from "../lib/member/browser";
import { recordBackup } from "../lib/household/storage-keep";
import { deleteRecords } from "../features/something-happened/browser";
import { INCIDENT_KEYS } from "../features/something-happened/key";
import { PairingNote } from "./FirstPhonePlan";
import { rememberConcern } from "../lib/household/concern";
import { CONVERSATION_STAGES, isTicked, keysFor, recheckFor, tickLine } from "./FirstPhoneWalkthrough";
import { COPY_ALSO, COPY_HOLDS, COPY_OTHERS, COPY_PARTS, PRACTICE_NONE, PRACTICE_SAVED, UPDATES_LINK } from "../lib/household/fold-words";

type ClearScope = "all" | "map";

/** Whether Something's happened records are kept here; null when storage can't be read (Astra B03 J03-2). */
function hasIncidents(): boolean | null {
  try { return INCIDENT_KEYS.some((key) => window.localStorage.getItem(key) !== null); } catch { return null; }
}

/**
 * Clear everything's line for Something's happened records. With clear-words open (CLM-422-309) it is listed whether or
 * not any exist, so opening the dialog never shows that a record was kept (Astra B03 J03-10). Closed: as before, only
 * when records exist.
 */
export function incidentLine(records: boolean | null): string | null {
  if (approved("clear-words")) return "Any Something’s happened records, including dates and reference numbers. These are left out of the plan download.";
  return records ? "Your Something’s happened records, with their dates and reference numbers (the household download leaves this out)" : null;
}

/**
 * Clear everything's last two parts, each tried whatever happened to the other, so a course progress failure never
 * leaves Something's happened records behind (Astra B03 J03-2, B34 J03-8). An unreadable check counts as records that
 * may be there: deletion is tried and checked. Returns every part that may remain, in the existing words.
 */
export function clearRest(forgetCourses: () => boolean = forgetCourseProgress, incidents: () => boolean | null = hasIncidents,
  deleteIncidents: () => boolean = () => deleteRecords()): string[] {
  const left: string[] = [];
  if (!forgetCourses()) left.push("Household choices were cleared, but we couldn’t clear course progress. Try again.");
  if (incidents() !== false && !deleteIncidents()) left.push("Household choices were cleared, but we couldn’t clear your Something’s happened records. Try again.");
  return left;
}

async function prepareClear() {
  const { sharingHint, markClearedHere } = await import("../lib/sync/client");
  if (sharingHint()?.state === "starting") return "unknown";
  // Pause sharing before either clear so the deletion stays on this browser.
  return markClearedHere();
}

function stepCount(progress: MemberBackup["progress"]) {
  const plans = progress.version === 3 ? Object.values(progress.completed) : [progress];
  return plans.reduce((count, plan) => count + Object.keys(plan.completed).length, 0);
}

/** What is saved in this browser right now, as one string to compare (Astra A08 J06-2). Unreadable is its own value. */
export function savedNow(schema: MemberSchema): string {
  try { return JSON.stringify(readBackup(schema)); } catch { return "unreadable"; }
}

/**
 * Saved choices changed after the adult last saw them (another tab, another window, a sync): never replace them on
 * the earlier press (Astra A08 J06-2). With CLM-3997 (group restore-recheck, pending) the preview stays and asks for a
 * fresh press. Closed: the preview closes with the existing "Preview closed." and nothing is replaced.
 */
export function changedSincePreview(): { keepPreview: boolean; message: string } {
  return approved("restore-recheck")
    ? { keepPreview: true, message: "Your saved choices changed after this preview opened. Restoring replaces them as they are now. Press Replace saved choices again to go ahead." }
    : { keepPreview: false, message: "Preview closed." };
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
  return approved("restore-answers")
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
export function MemberHousehold({ schema, facts, courses, tools, forgetKept }: {
  schema: MemberSchema; facts: FactSet;
  courses: (Pick<Course, "id" | "title"> & { lessons: { title: string }[] })[]; tools: Pick<Tool, "id" | "title">[];
  /** The server action forgetPlanKept (lib/household/plan-kept.ts): after "Clear everything", no note that the plan has gone. */
  forgetKept?: () => Promise<void>;
}) {
  const [backup, setBackup] = useState<MemberBackup>(() => emptyBackup(schema));
  const [pendingBackup, setPendingBackup] = useState<MemberBackup | null>(null);
  // What was saved here when the adult last confirmed (the preview opening, or a fresh press after a change).
  const confirmed = useRef<string | null>(null);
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
      try { setBackup(readBackup(schema)); setReady(true); setMessage(""); }
      catch { setBackup(emptyBackup(schema)); setReady(false); setMessage("Saved choices could not be read. Download is unavailable until you restore a valid file or clear everything saved in this browser."); }
    }
    load(); window.addEventListener("storage", load); window.addEventListener(MEMBER_CHANGE_EVENT, load);
    return () => { window.removeEventListener("storage", load); window.removeEventListener(MEMBER_CHANGE_EVENT, load); };
  }, [schema]);
  const plan = backup.choices ? assemblePlan(facts, backup.choices, todayLocal()) : null;
  const slices = backup.version === 2 ? Object.keys(backup.member.slices) : [];
  const pendingSlices = pendingBackup?.version === 2 ? Object.keys(pendingBackup.member.slices) : [];
  const phone = backup.choices?.childPhone;
  const plans = backup.progress.version === 3 ? backup.progress : phone && migrateProgress(backup.progress, phone);
  const progress = plans && phone ? progressFor(plans, phone) : EMPTY_PROGRESS;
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
      : "Couldn’t check whether this browser shares the household plan, so nothing was replaced. Try again, or open the Sharing page.");
    return true;
  }
  function applyBackup(incoming: MemberBackup) {
    const keptAnswers = !!incoming.choices && keptOnDevice();
    restoreBackup(incoming, schema);
    // Show what was actually saved: kept first-phone answers and their steps stay as they were (Astra A08 J06-3).
    let saved = incoming;
    try { saved = readBackup(schema); } catch { /* Shown as the file; the load listener corrects it. */ }
    setBackup(saved);
    setPendingBackup(null);
    rememberConcern(null);
    confirmed.current = null;
    // A second press still waiting on its sharing check (a double click) must not report on this finished restore.
    selection.current += 1;
    setReady(true);
    setMessage(restoredMessage(keptAnswers));
  }
  async function download() {
    if (downloading) return;
    const attempt = selection.current;
    // A new attempt never leaves the last one's "prepared" line on screen (Astra B34 J03-4).
    setMessage("");
    setDownloading(true);
    try {
      const current = readBackup(schema);
      const outcome = await downloadBackup(current, schema);
      // Cleared or restored meanwhile: the old choices never come back on screen (Astra B03 J03-3).
      if (attempt !== selection.current) return;
      if (outcome === "cancelled" || outcome === "busy") return;
      if (!fileDone(outcome)) { setMessage("Could not download valid saved choices. Nothing was changed."); return; }
      recordBackup(todayLocal());
      setBackup(current);
      setMessage("Download prepared from your saved choices.");
    } catch { if (attempt === selection.current) setMessage("Could not download valid saved choices. Nothing was changed."); }
    finally { setDownloading(false); }
  }
  function askToClear(value: ClearScope) {
    if (ready) setMessage("");
    setScope(value);
  }
  async function clear() {
    if (!scope || clearing || downloading) return;
    setClearing(true);
    selection.current += 1;
    const mark = await prepareClear().catch(() => "unknown" as const);
    const pause = mark === "marked" ? " Sharing is paused on this browser. Other adults keep their copy." : "";
    try {
      if (mark !== "private" && mark !== "marked") {
        setMessage("Nothing was cleared. We couldn’t check or pause sharing here. Try again or stop sharing on the Sharing page first.");
        return;
      }
      if (scope === "map") {
        // Match storeHousehold(slices, null) without importing the plan's corrections JSON into this client.
        updateMember(schema, (member) => {
          if (member.version !== 2) return member;
          const slices = { ...member.slices };
          delete slices[SLICE];
          delete slices[MARKS_SLICE];
          delete slices[PROGRAMMES_SLICE];
          return { ...member, slices };
        });
      } else {
        restoreBackup(emptyBackup(schema), schema, { clear: true });
        // Cleared on purpose: no note later saying the plan has gone.
        void forgetKept?.().catch(() => undefined);
      }
      setPendingBackup(null);
      rememberConcern(null);
      const left = scope === "all" ? clearRest() : [];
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
      setScope(null);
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
    {keysFor(shown).map((key) => <li key={key}>{taskLabels.get(key)} — {isTicked(progress, key) ? tickLine(progress.completed[key]) : "Still open."}</li>)}
  </ul>;
  const clearButtons = <>
    <button type="button" style={memberButton} className="button button-secondary" aria-haspopup="dialog" onClick={() => { setFrom("clear"); askToClear("all"); }}>Clear everything saved in this browser</button>
    {schema.sliceReaders && <button type="button" style={{ ...memberButton, fontSize: "0.875rem", padding: "0.5rem 0.75rem" }}
      className="button button-secondary" aria-haspopup="dialog" disabled={!ready} onClick={() => { setFrom("clear"); askToClear("map"); }}>Clear only the household map</button>}
  </>;
  // Unfolded, the section itself answers links to #keep-a-copy (the menu, lessons, practice); folded, its fold does.
  const copySection = <section id={folded ? undefined : "keep-a-copy"} className="no-print"><span id="backup" /><h2>Download and restore</h2>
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
          <h3 id="clear-title">{scope === "all" ? "Clear everything saved in this browser?" : "Clear only the household map?"}</h3>
          <p>This removes the following from this browser.</p>
          <ul>
            {scope === "all" && <>
              <li>Lessons and progress, including academy activities</li>
              <li>Course progress (the household download leaves this out)</li>
              <li>First-phone answers and dated steps</li>
              <li>Practice choices</li>
              <li>Saved sheets, tools and their choices</li>
              {(() => { const line = incidentLine(hasIncidents()); return line && <li>{line}</li>; })()}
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
          setPendingBackup(null);
          // What is saved as the adult picks the file. Anything that changes it later asks again (Astra A08 J06-2).
          const before = savedNow(schema);
          if (selected.size > MAX_DOWNLOAD_BYTES) { setMessage("That file is too large. Nothing was loaded."); return; }
          try {
            const text = await selected.text();
            if (sequence !== selection.current) return;
            const parsed = checkMember() ? await openBackup(text, schema) : parseBackupFile(text, schema);
            if (sequence !== selection.current) return;
            if (!parsed) { setMessage("Choose a household download made with this account. Older files without an account link cannot be restored here."); return; }
            // Compare with what is saved now, not the page's earlier copy (Astra A08 J06-2).
            let current = backup;
            try { current = readBackup(schema); } catch { /* Unreadable: the earlier copy decides, as before. */ }
            const preview = () => {
              confirmed.current = savedNow(schema);
              setPendingBackup(parsed);
              setMessage("Download ready to preview.");
            };
            if (needsPreview(schema, parsed, current)) preview();
            else if (!await refusedWhileSharing() && sequence === selection.current) {
              // Saved choices changed during the sharing check: show the preview rather than replace them unseen.
              if (savedNow(schema) !== before) preview(); else applyBackup(parsed);
            }
          } catch { if (sequence === selection.current) setMessage("Could not restore the file. Check that browser storage is available."); }
        }} />
      </label>
      {pendingBackup && <div>
        <h3>Preview household download</h3>
        {(() => { const line = restoredAnswersLine(!!pendingBackup.choices, keptOnDevice()); return line && <p>{line}</p>; })()}
        {restoreDateLines(pendingBackup, backup).map((line) => <p key={line}>{line}</p>)}
        {(() => { const line = noMapLine(pendingBackup, backup); return line && <p>{line}</p>; })()}
        <p>{Object.keys(pendingBackup.member.lessons).length} lesson records, {Object.keys(pendingBackup.member.tools).length} saved sheets and {stepCount(pendingBackup.progress)} step records.</p>
        <p>{pendingSlices.length > 0 ? `This download includes choices for ${pendingSlices.map((slug) => slug.replace(/-/g, " ")).join(", ")}.` : "No choices from additional tools."}</p>
        <p>Restoring replaces this browser’s household choices and progress.</p>
        <button type="button" style={memberButton} className="button button-primary" onClick={async () => {
          const sequence = selection.current;
          if (await refusedWhileSharing() || sequence !== selection.current) return;
          // Saved choices changed since the adult last confirmed: ask again, whatever the wording state (A08 J06-2).
          const now = savedNow(schema);
          if (now !== confirmed.current) {
            const { keepPreview, message: line } = changedSincePreview();
            selection.current += 1;
            if (keepPreview) confirmed.current = now; else { setPendingBackup(null); confirmed.current = null; }
            setMessage(line);
            return;
          }
          try { applyBackup(pendingBackup); }
          catch { setMessage("Could not restore the file. Check that browser storage is available."); }
        }}>Replace saved choices</button>{" "}
        <button type="button" style={memberButton} className="button button-secondary" onClick={() => {
          // Any restore still waiting on its sharing check must not finish after Cancel (Astra A08 J06-1).
          selection.current += 1; confirmed.current = null;
          setPendingBackup(null); setMessage("Preview closed.");
        }}>Cancel restore</button>
      </div>}
      <p role="status" aria-live="polite">{!folded || from === "copy" ? message : ""}</p>
    </section>;
  return <>
    <p>Your plan, choices and dated steps stay in this browser. Downloads contain only the choices and progress listed here. No account or payment details are included.</p>
    <section><h2>First phone</h2>
      {!plan ? <p>Start with the <a href="/start">four first-phone questions</a>. No saved plan is available here yet.</p> : <>
        <p>{plan.summary}</p>
        {folded ? <Fold id="first-phone-pairing" level={3} title="How your phones work together" hint={plan.pairing.title}>{pairing}</Fold> : pairing}
        <p>Sources last checked {plan.lastChecked}. {review?.finishedOn ? `30-day re-check on ${review.recheck}.` : `30-day re-check — ${review?.recheck}${review?.recheck.endsWith(".") ? "" : "."}`}</p>
        {folded ? <Fold id="first-phone-steps" level={3} title={<>Your set-up and conversation steps for Child {plans?.child}</>}
          hint={`${keysFor(plan).filter((key) => isTicked(progress, key)).length} of ${keysFor(plan).length} done`}>{stepList(plan)}</Fold>
          : <><h3>Your set-up and conversation steps for Child {plans?.child}</h3>{stepList(plan)}</>}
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
      <Fold id="keep-a-copy" title="Keep a copy of your saved plan" hint="Download it, or bring it to a new phone or browser.">{copySection}</Fold>
      <Fold id="clear-everything" title="Clear everything saved in this browser" hint="Your account and membership stay.">
        <div className="no-print" style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>{clearButtons}</div>
        {/* The result of a clear, here too: the copy section above may be closed. */}
        <p role="status" aria-live="polite">{from === "clear" ? message : ""}</p>
      </Fold>
    </> : copySection}
  </>;
}