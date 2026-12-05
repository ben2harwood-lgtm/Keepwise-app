"use client";

import React, { useState } from "react";
import { memberInput } from "../../../lib/member/ui";

const supportModes = [
  ["example", "See an example first", "Helper: show how a sample file called Picture could go in Pictures. Then let the person choose where the Letter file goes."],
  ["steps", "Hear one step at a time", "Helper: ask what kind of file Letter is. Wait for an answer before asking which folder fits."],
  ["nearby", "Have someone nearby", "Helper: stay available. Wait until the person asks for a prompt."],
] as const;

export default function HelpWithoutTakingOver() {
  const [mode, setMode] = useState("");
  const [folder, setFolder] = useState("");
  const support = supportModes.find(([id]) => id === mode);
  return <div className="no-print">
    <p>The person doing the task decides what help to try. Ask before touching their device, and let them make the next choice. Keep passwords and one-time codes to yourself.</p>
    <label htmlFor="h11-support-mode">Choose how the helper will take part</label>
    <select id="h11-support-mode" style={memberInput} value={mode} onChange={(event) => {
      setMode(event.currentTarget.value);
      setFolder("");
    }}>
      <option value="">Choose a way to help</option>
      {supportModes.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </select>
    {support && <section>
      <h2>Practise putting a sample file away</h2>
      <p>{support[2]}</p>
      <label htmlFor="h11-sample-folder">Person doing the task: choose a folder for the Letter file</label>
      <select id="h11-sample-folder" style={memberInput} value={folder} onChange={(event) => setFolder(event.currentTarget.value)}>
        <option value="">Choose a folder</option>
        <option value="pictures">Pictures</option>
        <option value="documents">Documents</option>
      </select>
      <div aria-live="polite">
        {folder === "documents" && <p>You put the sample Letter in Documents. Person doing the task: say what helped. Helper: step back and let them choose how to do the next one.</p>}
        {folder === "pictures" && <p>You chose Pictures. Helper: ask where you would look to find the Letter later, then let the person choose again.</p>}
      </div>
    </section>}
    <p><a href="/library/x/ask-trusted-person">Prepare a generic request for help</a></p>
    <p><a href="https://www.nspcc.org.uk/keeping-children-safe/online-safety/talking-child-online-safety/">NSPCC guidance on listening and showing by example</a> · Consulted 27 November 2026</p>
  </div>;
}
