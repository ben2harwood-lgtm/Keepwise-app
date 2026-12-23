"use client";
import React, { useState } from "react";
import { useMember } from "../lib/member/browser";
import { toolDefaults, toolPrint, validField } from "../lib/member/state";
import type { MemberSchema, Tool, ToolField } from "../lib/member/types";
import { memberInput, memberButton } from "../lib/member/ui";
import { printPage } from "../lib/files/output";

function CurrencyChoice({ field, value, onChange }: { field: ToolField; value: string; onChange: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState("");
  return <><input id={`tool-${field.key}`} style={memberInput} type="number" inputMode="decimal" min={field.min} max={field.max} step={field.step}
    value={draft} onChange={(event) => { setDraft(event.target.value); setError(""); }} />
    <button type="button" style={memberButton} className="button button-secondary" onClick={() => {
      if (!/^(0|[1-9]\d{0,4})(\.\d{1,2})?$/.test(draft) || !validField(field, Number(draft).toFixed(2))) {
        setError(`Choose an amount from ${field.min} to ${field.max}, with up to two decimal places.`); return;
      }
      const amount = Number(draft).toFixed(2); onChange(amount); setDraft(amount); setError("");
    }}>Use this amount</button><p role="status">{error}</p></>;
}
export function MemberTool({ tool, schema }: { tool: Tool; schema: MemberSchema }) {
  const { state, ready, update, message } = useMember(schema);
  const values = state.tools[tool.id] ?? toolDefaults(tool);
  const sections = toolPrint(tool, values);
  function choose(key: string, value: string) {
    update((current) => ({ ...current, tools: { ...current.tools,
      [tool.id]: { ...(current.tools[tool.id] ?? toolDefaults(tool)), [key]: value } } }));
  }
  return <>
    <p>{tool.summary}</p><p>Prepared 12 November 2026. Choices stay in this browser. No names or personal details are needed.</p>
    <fieldset disabled={!ready} className="no-print" style={{ minWidth: 0 }}><legend>Choose your household wording</legend>
      {tool.fields?.map((field) => <div key={field.key} style={{ margin: "1rem 0" }}>
        <label htmlFor={`tool-${field.key}`}>{field.label}</label>
        {field.choices ? <select id={`tool-${field.key}`} style={memberInput} value={values[field.key]} onChange={(event) => choose(field.key, event.target.value)}>
          {field.choices.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select> : <CurrencyChoice key={`${field.key}:${values[field.key]}`} field={field} value={values[field.key]} onChange={(value) => choose(field.key, value)} />}
      </div>)}
    </fieldset>
    <p role="status" className="no-print">{message}</p>
    <section aria-label="Your printable sheet"><h2>Your household sheet</h2>
      <p>Draft wording based on the choices shown above. Come back to it together.</p>
      {sections.map(([title, text]) => <div key={title}><h3>{title}</h3><p>{text}</p></div>)}
    </section>
    <p className="no-print"><button type="button" style={memberButton} className="button button-primary" disabled={!ready} data-kw-print onClick={() => void printPage()}>Print or save as PDF</button></p>
    <p className="no-print"><a href="/library/household">Download or restore your household choices</a></p>
  </>;
}
