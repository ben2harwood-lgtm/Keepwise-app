"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { readMember, updateMember } from "../../../lib/member/browser";
import { settle } from "../../../lib/member/saving";
import type { MemberState } from "../../../lib/member/state";
import type { MemberSchema } from "../../../lib/member/types";
import { sliceReaders } from "../../_shell/generated-state";
import { ACTIONS, type ActionId } from "../../household-home/journeys";
import { emptyHome, readSlice as readHome } from "../../household-home/state";
import { applyPack, choosePack, previewPack } from "../logic";
import { packSlug, readPackFile, readSlice, taskIds, type PackItem, type PortablePack } from "../state";
import { saveFile, fileMessage } from "../../../lib/files/output";

function itemDetails(item: PackItem) {
  return <>Adult task · source revision {item.source.version}.
    {item.observation && <> Historical adult confirmation from <time dateTime={item.observation.day}>{item.observation.day}</time>
      {" "}(revision {item.observation.sourceVersion}).</>}
  </>;
}

export function PortablePackView({ baseSchema }: { baseSchema: MemberSchema }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const [home, setHome] = useState(emptyHome);
  const [local, setLocal] = useState<PortablePack | null>(null);
  const [ready, setReady] = useState(false);
  const [outgoing, setOutgoing] = useState<ActionId[]>([]);
  const [incoming, setIncoming] = useState<PortablePack | null>(null);
  const [selected, setSelected] = useState<ActionId[]>([]);
  const [exportDates, setExportDates] = useState(false);
  const [importDates, setImportDates] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const addedHeading = useRef<HTMLHeadingElement>(null);
  const button = "button button-secondary";

  useEffect(() => {
    function refresh() {
      try {
        const state = readMember(schema);
        if (state.version !== 2) throw new Error();
        setHome(readHome(state.slices["household-home"]) ?? emptyHome());
        setExportDates(false);
        setSelected([]);
        setLocal(readSlice(state.slices[packSlug]));
        setReady(true);
      } catch {
        setReady(false);
        setNotice("Saved choices could not be read. Your browser data stayed as it was.");
      }
    }
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [schema]);

  function toggle(list: ActionId[], task: ActionId, checked: boolean) {
    return checked ? [...list, task] : list.filter((id) => task !== id);
  }

  const prepared = choosePack(outgoing, exportDates, home, local);
  const exportHasDates = choosePack(outgoing, true, home, local)?.items.some(({ observation }) => observation);
  const rows = incoming ? previewPack(incoming, local, importDates) : [];

  async function download() {
    if (!prepared) return;
    try {
      const outcome = await saveFile({ name: "household-readiness-pack.json", type: "application/json", data: JSON.stringify(prepared, null, 2) });
      setNotice(fileMessage(outcome, "Household pack prepared for download.", "This browser could not prepare the download."));
    } catch {
      setNotice("This browser could not prepare the download.");
    }
  }

  async function load(file: File) {
    setIncoming(null);
    setSelected([]);
    setImportDates(false);
    setNotice("");
    setLoading(true);
    const next = await readPackFile(file);
    setIncoming(next);
    setNotice(next ? "Pack ready to preview." : "Choose a supported household pack of 8 KiB or smaller.");
    setLoading(false);
  }

  function apply() {
    if (!incoming) return;
    void settle<MemberState, void>(() => updateMember(schema, (current) => {
      if (current.version !== 2) throw new Error();
      const destination = readSlice(current.slices[packSlug]);
      const merged = applyPack(incoming, local, destination, selected, importDates);
      if (!merged) {
        setLocal(destination);
        setSelected([]);
        throw new Error();
      }
      return { ...current, slices: { ...current.slices, [packSlug]: merged } };
    }), (next) => {
      flushSync(() => {
        if (next.version === 2) setLocal(readSlice(next.slices[packSlug]));
        setIncoming(null);
        setSelected([]);
        setNotice("Selected tasks added to this browser’s pack. Any included dates are historical.");
      });
      addedHeading.current?.focus();
    }, () => setNotice("Could not add these items. Check the preview and choose the tasks again."));
  }

  return <>
    <p>Choose standard tasks to carry to another browser. A pack contains standard tasks and source revisions.
      Dates from adult confirmations are optional. First-phone answers, account details, notes and files stay outside the pack.</p>
    <fieldset disabled={!ready} style={{ minWidth: 0 }}>
      <legend>Choose what to download</legend>
      {taskIds.map((task) => <div key={task}><label><input type="checkbox" checked={outgoing.includes(task)}
        onChange={(e) => {
          setOutgoing(toggle(outgoing, task, e.currentTarget.checked));
          setExportDates(false);
        }} /> {ACTIONS[task].title}</label></div>)}
      {exportHasDates && <p><label><input type="checkbox" checked={exportDates}
        onChange={(e) => setExportDates(e.currentTarget.checked)} /> Include dated adult confirmations in the download</label></p>}
      {prepared && <ul aria-label="Download preview">{prepared.items.map((item) => <li key={item.task}>
        {ACTIONS[item.task].title}. {itemDetails(item)}
      </li>)}</ul>}
      <button type="button" className={button} disabled={!prepared} data-kw-save onClick={() => void download()}>Download selected tasks</button>
      <p>Keep the file where you intend it to be read. Existing copies stay wherever you save or share them.</p>
    </fieldset>
    <fieldset disabled={!ready || loading} style={{ minWidth: 0 }}>
      <legend>Preview a pack from another browser</legend>
      <label>Household pack file <input ref={fileInput} type="file" accept=".json,application/json" style={{ maxWidth: "100%" }}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (file) void load(file);
        }} /></label>
      {incoming && <>
        <p>The adult using this browser chooses what to add. Your existing pack entries and household planner stay as they are.</p>
        {incoming.items.some(({ observation }) => observation) && <p><label>
          <input type="checkbox" checked={importDates} onChange={(e) => {
            setImportDates(e.currentTarget.checked);
            setSelected([]);
          }} /> Include dated adult confirmations for selected tasks
        </label></p>}
        <ul>{rows.map(({ item, disposition, sourceDiffers }) => <li key={item.task}>
          <label><input type="checkbox" checked={selected.includes(item.task) && disposition === "add"} disabled={disposition !== "add"}
            onChange={(e) => setSelected(toggle(selected, item.task, e.currentTarget.checked))} /> {ACTIONS[item.task].title}</label>
          <div>{itemDetails(item)} {sourceDiffers && "Source revision differs. Recheck against current guidance."}</div>
          <div>{disposition === "add" ? "Available to add." : disposition === "same" ? "Already in this browser’s pack."
            : "Conflict. This browser’s pack entry will be kept."}</div>
        </li>)}</ul>
        <button type="button" className={button} onClick={apply}
          disabled={!rows.some(({ item, disposition }) => disposition === "add" && selected.includes(item.task))}>
          Add selected tasks to this browser
        </button>
        {" "}<button type="button" className={button} onClick={() => {
          setIncoming(null);
          setSelected([]);
          setNotice("Import preview closed.");
          fileInput.current?.focus();
        }}>Close preview</button>
      </>}
    </fieldset>
    <p role="status">{loading ? "Reading pack…" : notice}</p>
    {local && <section aria-label="Tasks added to this browser">
      <h2 ref={addedHeading} tabIndex={-1}>Tasks added to this browser</h2>
      <ul>{local.items.map((item) => <li key={item.task}>
        <a href={ACTIONS[item.task].href}>{ACTIONS[item.task].title}</a>. {itemDetails(item)}
        {" "}Recheck in this household before marking this action complete.
      </li>)}</ul>
    </section>}
  </>;
}
