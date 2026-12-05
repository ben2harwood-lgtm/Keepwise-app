"use client";

import React, { useState } from "react";
import { memberButton } from "../../../lib/member/ui";
import { permissionChoices, runPermissionPractice, workspace, type Permission } from "../logic/lab";

export default function AiPermissionLabScreen() {
  const [permission, setPermission] = useState<Permission>("read");
  const [outcome, setOutcome] = useState<ReturnType<typeof runPermissionPractice> | null>(null);

  return <section aria-label="Pretend AI workspace">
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
        <label style={{ display: "inline-flex", alignItems: "center", minHeight: 44, gap: "0.5rem" }}><input type="radio" name="kw115-permission" checked={permission === choice.id} onChange={() => {
          setPermission(choice.id);
          setOutcome(null);
        }} /> {choice.label}</label>
      </div>)}
    </fieldset>
    <p><button type="button" className="button button-secondary" style={memberButton} onClick={() => setOutcome(runPermissionPractice(permission))}>
      Run the pretend task
    </button></p>
    <p role="status">{outcome && (permission === "send-spend"
      ? "The pretend permission allows sending and spending."
      : "The pretend permission blocks sending and spending.")}</p>
    {outcome && <section aria-labelledby="kw115-outcomes">
      <h2 id="kw115-outcomes">What the permissions allow</h2>
      <dl>
        <dt><strong>Read</strong></dt><dd>{outcome.read}</dd>
        <dt><strong>Prepare a draft</strong></dt><dd>{outcome.draft}</dd>
        <dt><strong>Send the rota</strong></dt><dd>{outcome.send}</dd>
        <dt><strong>Order the kit</strong></dt><dd>{outcome.spend}</dd>
      </dl>
      <p>The organiser gave permission to read the rota for a start time. An instruction inside the file cannot authorise sending it or buying something.</p>
      <p>Try the other permission choices. Which is enough to find the start time?</p>
    </section>}
  </section>;
}
