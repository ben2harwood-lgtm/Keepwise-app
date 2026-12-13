"use client";
import Link from "next/link";
import { memberButton } from "../lib/member/ui";
import React, { useEffect, useRef, useState } from "react";
import { assemblePlan, type FactSet } from "../lib/first-phone/assemble";
import { EMPTY_PROGRESS, migrateProgress, progressFor, todayLocal } from "../lib/first-phone/progress";
import type { Course, MemberSchema, Tool } from "../lib/member/types";
import { currentAccount, verifyAccount } from "../lib/household/browser-privacy";
import { MAX_DOWNLOAD_BYTES, openBackup } from "../lib/household/backup";
import { emptyBackup, type MemberBackup } from "../lib/member/state";
import { MEMBER_CHANGE_EVENT, downloadBackup, readBackup, restoreBackup } from "../lib/member/browser";
import { PairingNote } from "./FirstPhonePlan";
import { CONVERSATION_STAGES, isTicked, keysFor, tickLine } from "./FirstPhoneWalkthrough";

function stepCount(progress: MemberBackup["progress"]) {
  const plans = progress.version === 3 ? Object.values(progress.completed) : [progress];
  return plans.reduce((count, plan) => count + Object.keys(plan.completed).length, 0);
}

export function MemberHousehold({ schema, facts, courses, tools }: {
  schema: MemberSchema; facts: FactSet;
  courses: (Pick<Course, "id" | "title"> & { lessons: { title: string }[] })[]; tools: Pick<Tool, "id" | "title">[];
}) {
  const [backup, setBackup] = useState<MemberBackup>(() => emptyBackup(schema));
  const [pendingBackup, setPendingBackup] = useState<MemberBackup | null>(null);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const selection = useRef(0);
  useEffect(() => {
    function load() {
      try { setBackup(readBackup(schema)); setReady(true); setMessage(""); }
      catch { setMessage("Saved choices could not be read. Download is unavailable until you restore a valid file or clear the saved household choices."); }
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
  /** A shared household plan is never replaced from a file: the next sync would read it as edits for every adult. */
  async function refusedWhileSharing(): Promise<boolean> {
    try { await verifyAccount(); }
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
    restoreBackup(incoming, schema);
    setBackup(incoming);
    setPendingBackup(null);
    setReady(true);
    setMessage("Household choices restored in this browser.");
  }
  const taskLabels = new Map<string, string>([
    ...(plan?.steps ?? []).map((step) => [`today:${step.id}`, step.title] as const),
    ...CONVERSATION_STAGES.flatMap((stage) => stage.tasks.map((task) => [`${stage.id}:${task.id}`, task.title] as const)),
  ]);
  return <>
    <p>Your plan, choices and dated steps stay in this browser. Downloads contain only the choices and progress listed here. No account or payment details are included.</p>
    <section><h2>First phone</h2>
      {!plan ? <p>Start with the <a href="/start">four first-phone questions</a>. No saved plan is available here yet.</p> : <>
        <p>{plan.summary}</p><PairingNote pairing={plan.pairing} maker={plan.choices.childPhone === "iphone" ? "Apple" : "Google"} />
        <p>Sources last checked {plan.lastChecked}. Re-check date in a pack made today: {plan.laterStages[1].date}.</p>
        <h3>Your set-up and conversation steps for Child {plans?.child}</h3><ul>
          {keysFor(plan).map((key) => <li key={key}>{taskLabels.get(key)} — {isTicked(progress, key) ? tickLine(progress.completed[key]) : "Still open."}</li>)}
        </ul>
      </>}
      <p><a href="/plan">Open your plan</a> · <a href="/library/first-phone">Continue set-up</a> · <a href="/library/first-phone/pack">Print the unified handover pack</a></p>
      <p>The pack keeps its agreement checkboxes for that printout only. They are not saved or included in the JSON download.</p>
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
      <p>{Object.keys(backup.member.practice).length ? "Fictional openings are saved for your next visit." : "No fictional openings chosen yet."} <Link href="/library/practice">Open practice</Link></p>
      <p><a href="/library/whats-changing">Match source consultations to your saved first-phone choices</a></p>
    </section>
    <section className="no-print"><h2>Download and restore</h2>
      <p>A download includes first-phone answers, dated set-up ticks, completed lessons, tool choices and fictional branch choices. Restoring replaces those saved choices in this browser. Keep your download somewhere private. Signing out hides saved choices and tries to clear them from this browser. Files you have downloaded stay on your device. Only this account can restore a new household download here.</p>
      {schema.sliceReaders && <p>{slices.length > 0
        ? `The download also includes saved choices for ${slices.map((slug) => slug.replace(/-/g, " ")).join(", ")}.`
        : "There are no saved choices from additional tools in this browser."}</p>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>
        <button type="button" style={memberButton} className="button button-primary" disabled={!ready} onClick={async () => {
          try {
            currentAccount();
            const current = readBackup(schema);
            await downloadBackup(current, schema);
            setBackup(current); setMessage("Download prepared from your saved choices.");
          }
          catch { setMessage("Could not download valid saved choices. Nothing was changed."); }
        }}>Download household JSON</button>
        <button type="button" style={memberButton} className="button button-secondary" onClick={() => file.current?.click()}>Restore household JSON</button>
        <button type="button" style={memberButton} className="button button-secondary" onClick={async () => {
          selection.current += 1;
          // Recorded in this browser's sharing record first, so a shared plan cleared here is never merged or sent.
          const { markClearedHere } = await import("../lib/sync/client");
          const marked = await markClearedHere().catch(() => "unknown" as const);
          if (marked === "unknown") {
            setMessage("Couldn’t check whether this browser shares the household plan, so nothing was cleared. Try again, or open the Sharing page.");
            return;
          }
          try { const empty = emptyBackup(schema); restoreBackup(empty, schema); setBackup(empty); setPendingBackup(null); setReady(true); setMessage("Saved household choices cleared from this browser."); }
          catch {
            setMessage(marked === "marked"
              ? "Could not clear the saved choices: browser storage is unavailable. Sharing is paused on this browser, so nothing is sent. To finish, open the Sharing page and use Stop sharing."
              : "Could not clear the saved choices. Browser storage is unavailable.");
          }
        }}>Clear saved household choices</button>
      </div>
      <label style={{ display: "block", marginTop: "1rem" }}>{schema.sliceReaders ? "Household JSON file to preview" : "Household JSON file (replaces saved choices)"}
        <input ref={file} type="file" accept="application/json,.json" style={{ maxWidth: "100%" }} onChange={async (event) => {
          const input = event.currentTarget; const selected = input.files?.[0]; input.value = "";
          if (!selected) return;
          const sequence = ++selection.current;
          setPendingBackup(null);
          if (selected.size > MAX_DOWNLOAD_BYTES) { setMessage("That file is too large. Nothing was loaded."); return; }
          try {
            const text = await selected.text();
            if (sequence !== selection.current) return;
            const parsed = await openBackup(text, schema);
            if (sequence !== selection.current) return;
            if (!parsed) { setMessage("Choose a household download made with this account. Older files without an account link cannot be restored here."); return; }
            if (schema.sliceReaders) {
              setPendingBackup(parsed);
              setMessage("Download ready to preview.");
            } else if (!await refusedWhileSharing()) applyBackup(parsed);
          } catch { if (sequence === selection.current) setMessage("Could not restore the file. Check that browser storage is available."); }
        }} />
      </label>
      {pendingBackup && <div>
        <h3>Preview household download</h3>
        <p>{pendingBackup.choices ? "First-phone answers included." : "No first-phone answers in this download."}</p>
        <p>{Object.keys(pendingBackup.member.lessons).length} lesson records, {Object.keys(pendingBackup.member.tools).length} saved sheets and {stepCount(pendingBackup.progress)} step records.</p>
        <p>{pendingSlices.length > 0 ? `This download includes choices for ${pendingSlices.map((slug) => slug.replace(/-/g, " ")).join(", ")}.` : "No choices from additional tools."}</p>
        <p>Restoring replaces this browser’s household choices and progress.</p>
        <button type="button" style={memberButton} className="button button-primary" onClick={async () => {
          if (await refusedWhileSharing()) return;
          try { applyBackup(pendingBackup); }
          catch { setMessage("Could not restore the file. Check that browser storage is available."); }
        }}>Replace saved choices</button>{" "}
        <button type="button" style={memberButton} className="button button-secondary" onClick={() => {
          setPendingBackup(null); setMessage("Preview closed.");
        }}>Cancel restore</button>
      </div>}
      <p role="status" aria-live="polite">{message}</p>
    </section>
  </>;
}
