"use client";
import React, { useState } from "react";
import { afterSave, type Saving } from "../lib/member/saving";
import { useMember } from "../lib/member/browser";
import { toolDefaults, toolPrint, validField } from "../lib/member/state";
import type { MemberSchema, Tool, ToolField } from "../lib/member/types";
import { memberInput, memberButton } from "../lib/member/ui";
import { printPage } from "../lib/files/output";
import { approved } from "../lib/household/copy";

/** True while the box shows an amount that is not the saved one: typed but not used, invalid, or not saved. */
export function amountPending(draft: string | null, saved: string): boolean {
  return draft !== null && (draft.trim() === "" || Number(draft) !== Number(saved));
}
function CurrencyChoice({ field, value, draft, onDraft, onChange }: { field: ToolField; value: string;
  draft: string | null; onDraft: React.Dispatch<React.SetStateAction<string | null>>; onChange: (value: string) => Saving }) {
  const [error, setError] = useState("");
  const shown = draft ?? value;
  return <><input id={`tool-${field.key}`} style={memberInput} type="number" inputMode="decimal" min={field.min} max={field.max} step={field.step}
    value={shown} onChange={(event) => { onDraft(event.target.value); setError(""); }} />
    <button type="button" style={memberButton} className="button button-secondary" onClick={() => {
      if (!/^(0|[1-9]\d{0,4})(\.\d{1,2})?$/.test(shown) || !validField(field, Number(shown).toFixed(2))) {
        setError(`Choose an amount from ${field.min} to ${field.max}, with up to two decimal places.`); return;
      }
      // An amount typed while this one was being saved stays in the box.
      void afterSave(onChange(Number(shown).toFixed(2)), (saved) => { if (saved) onDraft((now) => now === draft ? null : now); });
      setError("");
    }}>Use this amount</button><p role="status">{error}</p></>;
}
export function MemberTool({ tool, schema }: { tool: Tool; schema: MemberSchema }) {
  const { state, ready, readError, update, message } = useMember(schema);
  const [draft, setDraft] = useState<string | null>(null);
  const values = state.tools[tool.id] ?? toolDefaults(tool);
  const sections = toolPrint(tool, values);
  const unapplied = tool.fields?.some((field) => !field.choices && amountPending(draft, values[field.key])) ?? false;
  // Never show a sheet of default answers as if it were the family's: not before the saved choices are read
  // (the browser's own print menu works then too), and not when they can't be read.
  const printable = ready && !readError && !unapplied;
  function choose(key: string, value: string) {
    return update((current) => ({ ...current, tools: { ...current.tools,
      [tool.id]: { ...(current.tools[tool.id] ?? toolDefaults(tool)), [key]: value } } }));
  }
  return <>
    <p>{tool.summary}</p><p>Prepared 12 November 2026. Choices stay in this browser. No names or personal details are needed.</p>
    <fieldset disabled={!ready || readError} className="no-print" style={{ minWidth: 0 }}><legend>Choose your household wording</legend>
      {tool.fields?.filter((field) => !(tool.id === "ai-homework-agreement" && field.key === "help" && values.permission !== "bounded")).map((field) => <div key={field.key} style={{ margin: "1rem 0" }}>
        <label htmlFor={`tool-${field.key}`}>{field.label}</label>
        {field.choices ? <select id={`tool-${field.key}`} style={memberInput} value={values[field.key]} onChange={(event) => choose(field.key, event.target.value)}>
          {field.choices.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select> : <CurrencyChoice field={field} value={values[field.key]} draft={draft} onDraft={setDraft} onChange={(value) => choose(field.key, value)} />}
      </div>)}
    </fieldset>
    {!readError && <p role="status" className="no-print">{message}</p>}
    {readError && <p role="alert">We couldn’t read your saved choices, so there is no sheet to print. Nothing was changed. Restore them or clear them on the Household page, then come back.</p>}
    {ready && !readError && unapplied && <p role="alert">Press “Use this amount” before printing. The amount in the box isn’t saved yet.</p>}
    {!ready && <p>Loading your saved choices.</p>}
    {printable && <section aria-label="Your printable sheet"><h2>Your household sheet</h2>
      {/* Held: the new line shows only once Ben signs CLM-424-187 (group tool-sheet, lib/household/approval.mjs). Closed: as before. */}
      <p>{approved("tool-sheet") ? "Your wording, based on the choices shown above. Come back to it together." : "Draft wording based on the choices shown above. Come back to it together."}</p>
      {sections.map(([title, text]) => <div key={title}><h3>{title}</h3><p>{text}</p></div>)}
    </section>}
    <p className="no-print"><button type="button" style={memberButton} className="button button-primary" disabled={!printable} data-kw-print onClick={() => void printPage()}>Print or save as PDF</button></p>
    <p className="no-print"><a href="/library/household">Download or restore your household choices</a></p>
  </>;
}
