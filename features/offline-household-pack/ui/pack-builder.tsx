"use client";

import React, { useState } from "react";
import { buildPack, type currentPackItems } from "../pack";

export function PackBuilder({ items, day }: { items: ReturnType<typeof currentPackItems>; day: string }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const preview = buildPack(items, selected, day);
  function download() {
    const pack = buildPack(items, selected, new Date().toISOString().slice(0, 10));
    if (pack.state !== "available") {
      setMessage("This selection is unavailable. Reload the page to see the current options.");
      return;
    }
    const url = URL.createObjectURL(new Blob([pack.document], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "household-offline-pack.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage("The text file is ready in your browser’s downloads.");
  }

  return <section aria-labelledby="offline-pack">
    <h2 id="offline-pack">Choose public material to save</h2>
    <p>A text file works offline. It keeps the versions and dates shown, along with links to current corrections and local sources.</p>
    <p>Your household choices, agreements you filled in, and member lessons stay out of the pack.</p>
    {!items.length ? <p>No current public items are available to save.</p> : <>
      <fieldset>
        <legend>Public guides, blank agreements and help cards</legend>
        {items.map(({ id, title, version }) => <p key={id}><label>
          <input type="checkbox" checked={selected.includes(id)} onChange={(e) => {
            setSelected(e.currentTarget.checked ? [...selected, id] : selected.filter((item) => item !== id));
            setMessage("");
          }} /> {title} · version {version}
        </label></p>)}
      </fieldset>
      <div aria-live="polite">{preview.state === "available" ? <p>Text file size {preview.bytes.toLocaleString("en-GB")} bytes.</p>
        : preview.state === "too-large" ? <p>Choose fewer items for a smaller file.</p> : null}</div>
      <button type="button" onClick={download} disabled={preview.state !== "available"}>Save text pack</button>
      <p role="status">{message}</p>
    </>}
  </section>;
}
