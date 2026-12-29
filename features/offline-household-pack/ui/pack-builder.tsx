"use client";

import React, { useState } from "react";
import { buildPack, NOT_A_SERVICE, type currentPackItems } from "../pack";
import { fileMessage, saveFile } from "../../../lib/files/output";
import styles from "./pack.module.css";

export function PackBuilder({ items, day }: { items: ReturnType<typeof currentPackItems>; day: string }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const preview = buildPack(items, selected, day);
  async function download() {
    const pack = buildPack(items, selected, new Date().toISOString().slice(0, 10));
    if (pack.state !== "available") {
      setMessage("This selection is unavailable. Reload the page to see the current options.");
      return;
    }
    const outcome = await saveFile({ name: "household-offline-pack.txt", type: "text/plain", data: pack.document });
    // Only what is known: a browser download has started, the app saved the file, or the app shared it.
    setMessage(outcome === "started" ? "Download started. Check your downloads."
      : outcome === "saved" ? "The text pack was saved. Open it once to check it works before you need it."
      : outcome === "shared" ? "Sharing opened. Check that the pack was sent."
      : fileMessage(outcome, "", "The text pack couldn’t be saved. An empty or incomplete file may have been created. Keep any earlier copy."));
  }

  return <section className={styles.builder} aria-labelledby="offline-pack">
    <h2 id="offline-pack">Choose help cards to save</h2>
    <p>A text file works offline. It includes each card’s version, its check dates, a source link and a corrections link.</p>
    <p>Your household choices, agreements you filled in, and member lessons stay out of the pack.</p>
    {!items.length ? <p>No current public items are available to save.</p> : <>
      <fieldset className={styles.choices}>
        <legend>Help cards</legend>
        {items.map(({ id, title, version, printText }) => <div key={id} className={styles.item}>
          <label className={styles.choice}>
            <input type="checkbox" checked={selected.includes(id)} onChange={(e) => {
              setSelected(e.currentTarget.checked ? [...selected, id] : selected.filter((item) => item !== id));
              setMessage("");
            }} /> <span>{title} · version {version}</span>
          </label>
          <details>
            <summary>Read this card</summary>
            {printText.split("\n\n").map((line) => <p key={line}>{line}</p>)}
          </details>
        </div>)}
      </fieldset>
      <p>{NOT_A_SERVICE}</p>
      <div aria-live="polite">{preview.state === "available" ? <p>Text file size {preview.bytes.toLocaleString("en-GB")} bytes.</p>
        : preview.state === "too-large" ? <p>Choose fewer items for a smaller file.</p> : null}</div>
      <button type="button" className="button button-primary" data-kw-save onClick={() => void download()}
        disabled={preview.state !== "available"}>Save text pack</button>
      <p role="status">{message}</p>
    </>}
  </section>;
}
