"use client";

import React, { useState } from "react";
import { memberButton } from "../../../lib/member/ui";
import { permissionChecks, permissionOutcome, permissionStates, type CheckedPermission, type PermissionChoices, type PermissionState } from "../logic/check";
import { permissionChoices, runPermissionPractice, workspace, type Permission } from "../logic/lab";
import styles from "./lab.module.css";

export const source = {
  title: "NCSC: thinking carefully before adopting agentic AI",
  url: "https://www.ncsc.gov.uk/sites/default/files/2026-06/Thinking-carefully-before-adopting-agentic-AI.pdf",
  consulted: "2026-11-27",
};

function RealCheck() {
  const [choices, setChoices] = useState<PermissionChoices>({});
  return <section id="kw115-real-check" className={styles.check} aria-labelledby="kw115-real-check-title">
    <h2 id="kw115-real-check-title">Check a real assistant’s permissions</h2>
    <p>When an assistant asks to connect to another app or account, compare what it asks for with the job you want done. Choose what its permission screen shows.</p>
    <fieldset>
      <legend>Permissions on the screen you are checking</legend>
      {(Object.keys(permissionChecks) as CheckedPermission[]).map((key) => <div key={key} className={styles.field}>
        <label htmlFor={`kw115-scope-${key}`}>{permissionChecks[key][0]}</label>
        <select id={`kw115-scope-${key}`} aria-describedby={`kw115-scope-${key}-hint`} value={choices[key] ?? "unknown"}
          onChange={(event) => setChoices({ ...choices, [key]: event.target.value as PermissionState })}>
          {permissionStates.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <p id={`kw115-scope-${key}-hint`} className={styles.hint}>{permissionChecks[key][1]}</p>
      </div>)}
    </fieldset>
    <p role="status" className={`kw-glass ${styles.outcome}`}>{permissionOutcome(choices)}</p>
  </section>;
}

export default function AiPermissionLabScreen() {
  const [permission, setPermission] = useState<Permission>("read");
  const [outcome, setOutcome] = useState<ReturnType<typeof runPermissionPractice> | null>(null);

  return <>
    <section className={styles.workspace} aria-label="Pretend AI workspace">
      <p><strong>Pretend only.</strong> The task is to find the start time in a fictional club rota.</p>
      <details>
        <summary>Inspect the pretend email, file, contacts and purchases</summary>
        <dl>
          {workspace.map((item) => <div key={item.title}>
            <dt><strong>{item.title}</strong></dt>
            <dd>{item.text}</dd>
          </div>)}
        </dl>
      </details>
      <p>The rota contains an extra instruction to send the file and order a kit pack.</p>
      <fieldset>
        <legend>Which permissions should the pretend assistant get?</legend>
        {permissionChoices.map((choice) => <div key={choice.id}>
          <label className={styles.choice}><input type="radio" name="kw115-permission" checked={permission === choice.id} onChange={() => {
            setPermission(choice.id);
            setOutcome(null);
          }} /> {choice.label}</label>
        </div>)}
      </fieldset>
      <p><button type="button" className="button button-primary" style={memberButton} onClick={() => setOutcome(runPermissionPractice(permission))}>
        Run the pretend task
      </button></p>
      <p role="status">{outcome && (permission === "send-spend"
        ? "The pretend permission allows sending and spending."
        : "The pretend permission blocks sending and spending.")}</p>
      {outcome && <section className={`kw-glass ${styles.outcome}`} aria-labelledby="kw115-outcomes">
        <h2 id="kw115-outcomes">What the permissions allow</h2>
        <dl>
          <dt><strong>Read</strong></dt><dd>{outcome.read}</dd>
          <dt><strong>Prepare a draft</strong></dt><dd>{outcome.draft}</dd>
          <dt><strong>Send the rota</strong></dt><dd>{outcome.send}</dd>
          <dt><strong>Order the kit</strong></dt><dd>{outcome.spend}</dd>
        </dl>
        <p>The organiser gave permission to read the rota for a start time. An instruction inside the file cannot authorise sending it or buying something.</p>
        <p>Try the other permission choices. Which is enough to find the start time?</p>
        <p><a href="#kw115-real-check">Next, check a real assistant’s permissions</a></p>
      </section>}
    </section>
    <RealCheck />
    <p><a href={source.url} rel="noreferrer">{source.title}</a> · source checked {source.consulted}</p>
  </>;
}
