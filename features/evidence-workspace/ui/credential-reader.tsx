"use client";

import React, { useEffect, useRef, useState } from "react";
import { checkCredentials, maxCredentialFileBytes, type CredentialResult } from "../credentials";
import styles from "./workspace.module.css";
import { ImageWarning } from "../../../lib/member/image-warning";

const outcomeText = {
  absent: "No embedded manifest found",
  unsupported: "Choose a JPEG of up to 8 MiB",
  external: "External or extended provenance is outside this reader",
  unverified: "Could not confirm the embedded record locally",
  checked: "The file hash and claim signature passed the local check",
};

export function CredentialReader() {
  const [image, setImage] = useState<File | null>(null);
  const [result, setResult] = useState<CredentialResult | null>(null);
  const [busy, setBusy] = useState(false);
  const work = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);

  function clear() {
    work.current?.abort();
    work.current = null;
    if (input.current) input.current.value = "";
    setImage(null);
    setResult(null);
    setBusy(false);
  }

  useEffect(() => {
    window.addEventListener("pagehide", clear);
    return () => {
      window.removeEventListener("pagehide", clear);
      work.current?.abort();
    };
  }, []);

  async function examine() {
    if (!image) return;
    work.current?.abort();
    const current = new AbortController();
    work.current = current;
    setResult(null);
    setBusy(true);
    const outcome = await checkCredentials(image, current.signal);
    if (work.current !== current || current.signal.aborted) return;
    work.current = null;
    setBusy(false);
    setResult(outcome);
    setImage(null);
    if (input.current) input.current.value = "";
  }

  return <section className={styles.panel} aria-labelledby="jpeg-credentials">
    <h2 id="jpeg-credentials">Read a JPEG’s embedded Content Credentials</h2>
    <p>Use a fictional or public example. The reader loads on demand and processes the file in this browser.</p>
    <ImageWarning />
    <label>JPEG to examine
      <input ref={input} type="file" accept=".jpeg,.jpg,image/jpeg" style={{ maxWidth: "100%" }} onChange={(event) => {
        const chosen = event.currentTarget.files?.[0] ?? null;
        work.current?.abort();
        work.current = null;
        setBusy(false);
        setResult(null);
        if (chosen && (chosen.size === 0 || chosen.size > maxCredentialFileBytes)) {
          event.currentTarget.value = "";
          setImage(null);
          setResult({ outcome: "unsupported" });
          return;
        }
        setImage(chosen);
      }} />
    </label>
    <p className={styles.actions}><button type="button" className="button button-secondary" disabled={!image || busy} onClick={() => void examine()}>Examine JPEG locally</button>
      <button type="button" className="button button-secondary" onClick={clear}>{busy ? "Cancel check" : "Clear"}</button></p>
    <div role="status">
      {busy && <p>Checking the file in this browser…</p>}
      {result && <>
        <p><strong>{outcomeText[result.outcome]}</strong></p>
        {result.details && <dl>
          <dt>Recorded source type</dt><dd>{result.details.origin ?? "Unavailable"}</dd>
          <dt>Recorded actions</dt><dd>{result.details.edits.join(", ") || "Unavailable"}</dd>
          <dt>Recorded certificate name</dt><dd>{result.details.signer ?? "Unavailable"}</dd>
        </dl>}
      </>}
    </div>
    <p>This check covers the embedded record and this file’s bytes. Signer trust, current revocation status and the claims made by the media require separate evidence.</p>
  </section>;
}
