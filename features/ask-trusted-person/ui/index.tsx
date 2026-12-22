"use client";

import React, { useState } from "react";
import { memberButton, memberInput } from "../../../lib/member/ui";
import { appSaveClick } from "../../../lib/files/output";

const requests = [
  { label: "Practise asking for help", text: "Could we rehearse a short phrase for asking for help? Please listen first and help me decide what to do next." },
  { label: "Talk through a practice task", text: "Could you talk me through one practice task? Please describe one step at a time and let me make each choice." },
  { label: "Review a trial plan", text: "Could you help me think through the limits, support and review of a short practice trial?" },
] as const;

export default function AskTrustedPerson() {
  const [selection, setSelection] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const request = requests.find((_, index) => String(index) === selection);

  return <div className="no-print">
    <label htmlFor="h11-request">Choose one generic request</label>
    <select id="h11-request" style={memberInput} value={selection} onChange={(event) => {
      setSelection(event.currentTarget.value);
      setPreview(null);
    }}>
      <option value="">Choose a request</option>
      {requests.map(({ label }, index) => <option key={label} value={index}>{label}</option>)}
    </select>
    <p><button type="button" className="button button-secondary" style={memberButton}
      disabled={!request} onClick={() => setPreview(request?.text ?? null)}>Preview request</button></p>
    <div aria-live="polite">
      {preview && <section aria-labelledby="h11-request-preview">
        <h2 id="h11-request-preview">Exact file contents</h2>
        <p>{preview}</p>
        <p>The file goes to this device. You decide what to do with the copy.</p>
        <a className="button button-primary" style={memberButton}
          download="ask-a-trusted-person.txt" data-kw-save
          onClick={(event) => void appSaveClick(event, "ask-a-trusted-person.txt", "text/plain")} href={`data:text/plain;charset=utf-8,${encodeURIComponent(preview)}`}>Download this request</a>
      </section>}
    </div>
    <p><a href="/library/x/help-without-taking-over">Practise how a helper can support you</a></p>
  </div>;
}
