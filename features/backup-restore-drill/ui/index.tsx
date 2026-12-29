"use client";

import React, { useRef, useState, type ChangeEvent } from "react";
import { ResultCard } from "../../_kit/result";
import styles from "./drill.module.css";
import {
  checkRestoreSample, createRestoreSample, readRestoreReference, restoreLocations,
  type RestoreLocation, type RestoreOutcome, type RestoreReceipt,
} from "../logic";
import { saveFile, fileDone } from "../../../lib/files/output";

const outcomeCopy: Record<RestoreOutcome, { title: string; next: string }> = {
  match: { title: "Sample matched", next: "Save the receipt if you want a record of this check." },
  missing: { title: "No copy selected", next: "Look for the generated sample in the backup you chose, then select the restored copy." },
  "wrong-version": { title: "Sample version differs", next: "Use the reference from the same drill as the file you restored." },
  different: { title: "Sample did not match", next: "The contents may have changed, or this may be a different sample. Select the unchanged sample that goes with this reference." },
  oversize: { title: "File is larger than the sample limit", next: "Select the small generated sample file from this drill." },
  unreadable: { title: "Could not compare this file", next: "Try selecting the restored sample again in a browser that supports the check." },
};

/** What the comparison saw for each outcome, so a finished comparison never reads "No observation was recorded" (Astra F082). */
const observedCopy: Record<Exclude<RestoreOutcome, "missing">, string> = {
  match: "The selected copy matched the generated sample in this comparison.",
  "wrong-version": "The selected file names a different sample version from this reference.",
  different: "The selected file did not match the loaded reference.",
  oversize: "The selected file is larger than the sample size limit, so its contents weren’t compared.",
  unreadable: "This browser couldn’t read or check the selected file.",
};


function chosenFile(event: ChangeEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const file = input.files?.[0] ?? null;
  input.value = "";
  return file;
}

export default function BackupRestoreDrill() {
  const [sample, setSample] = useState<Awaited<ReturnType<typeof createRestoreSample>> | null>(null);
  const [reference, setReference] = useState<Awaited<ReturnType<typeof readRestoreReference>>>(null);
  const [location, setLocation] = useState<RestoreLocation>("not-provided");
  const [result, setResult] = useState<RestoreReceipt | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const prepareButton = useRef<HTMLButtonElement>(null);

  async function prepare() {
    setBusy(true);
    setMessage("");
    setResult(null);
    try {
      const next = await createRestoreSample();
      setSample(next);
      setReference(next.reference);
      setLocation("not-provided");
      setMessage("Sample prepared. Save the sample and reference files.");
    } catch {
      setMessage("Could not prepare a sample in this browser.");
    } finally {
      setBusy(false);
    }
  }

  async function loadReference(file: File | null) {
    if (!file) return;
    setBusy(true);
    setMessage("");
    setResult(null);
    setReference(null);
    setSample(null);
    setLocation("not-provided");
    try {
      const next = await readRestoreReference(file);
      if (!next) {
        setMessage("Choose the small reference JSON file saved with your sample.");
        return;
      }
      setReference(next);
      setMessage("Reference loaded. You can select a sample copy.");
    } finally {
      setBusy(false);
    }
  }

  async function compare(file: File | null) {
    if (!reference) return;
    setBusy(true);
    setMessage("");
    setResult(null);
    try {
      const receipt = await checkRestoreSample(reference, file, location);
      setResult(receipt);
      setMessage(outcomeCopy[receipt.outcome].title + ".");
    } catch {
      setMessage("Could not prepare a result in this browser.");
    } finally {
      setBusy(false);
    }
  }

  async function save(text: string, filename: string, type: string) {
    const outcome = await saveFile({ name: filename, type, data: text });
    if (!fileDone(outcome) && outcome !== "cancelled" && outcome !== "busy") setMessage("Could not prepare this download in your browser.");
  }

  function clearDrill() {
    setSample(null);
    setReference(null);
    setLocation("not-provided");
    setResult(null);
    setMessage("Drill cleared from this tab. Downloaded files stay where you saved them.");
    prepareButton.current?.focus();
  }

  const button = `button button-secondary ${styles.button}`;
  return (
    <>
      <fieldset disabled={busy} className={styles.step}>
        <legend>Prepare the drill</legend>
        <p>Save the sample and reference files. Keep the reference handy. Include the sample in a backup you control.</p>
        <p>Use only the harmless sample generated here, never personal files. Files selected for this comparison are read in this tab, without uploading them or connecting to a backup provider.</p>
        <button type="button" className={button} ref={prepareButton} onClick={prepare}>Prepare a sample</button>
        {sample && (
          <p className={styles.actions}>
            <button type="button" className={button} data-kw-save onClick={() => void save(sample.text, sample.sampleFilename, "text/plain")}>Download sample</button>
            <button type="button" className={button} data-kw-save onClick={() => void save(JSON.stringify(sample.reference), sample.referenceFilename, "application/json")}>Download reference</button>
          </p>
        )}
      </fieldset>
      <fieldset disabled={busy} className={styles.step}>
        <legend>Compare a restored copy</legend>
        <p>Restore only the sample to a separate location using the backup you chose. Keep your original file.</p>
        <p>Do not delete the original or restore a whole device for this drill. Selecting an identical file does not prove that it came from a backup or that other files can be recovered.</p>
        <div className={styles.file}>
          <span id="drill-reference-file">Reference file from an earlier drill</span>
          <label className={button}>
            Choose reference file
            <input type="file" className="visually-hidden" accept=".json,application/json" aria-describedby="drill-reference-file"
                   onChange={(event) => void loadReference(chosenFile(event))} />
          </label>
        </div>
        {reference && (
          <>
            <p>Reference ready for sample {reference.sampleId.slice(0, 8)}.</p>
            <p className={styles.hash}>Reference SHA-256: <code>{reference.sha256}</code></p>
            <p className={styles.field}>
              <label htmlFor="drill-location">Where you got the copy (reported by you)</label>
              <select
                id="drill-location"
                value={location}
                onChange={(event) => {
                  setLocation(event.currentTarget.value as RestoreLocation);
                  setResult(null);
                  setMessage("");
                }}
              >
                {Object.entries(restoreLocations).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </p>
            <div className={styles.file}>
              <span id="drill-restored-file">Select the restored sample</span>
              <label className={button}>
                Choose restored sample
                <input type="file" className="visually-hidden" accept=".txt,text/plain" aria-describedby="drill-restored-file"
                       onChange={(event) => {
                         const file = chosenFile(event);
                         if (file) void compare(file);
                       }} />
              </label>
            </div>
            <button type="button" className={button} onClick={() => compare(null)}>I could not find the copy</button>
          </>
        )}
      </fieldset>
      {reference && <p><button type="button" className={button} disabled={busy} onClick={clearDrill}>Clear drill</button></p>}
      <p role="status">{message}</p>
      <p>The drill stays in this tab until you clear it or leave. Downloaded samples, references and receipts stay where you saved them.</p>
      {result && (
        <ResultCard
          title={outcomeCopy[result.outcome].title}
          examined={result.outcome === "missing"
            ? "No sample was examined."
            // Too large or unreadable: no contents were compared (Astra roll-109 dashboard words, CLM-6690).
            : result.outcome === "oversize" || result.outcome === "unreadable"
            ? "The selected file could not be compared with its reference."
            : `Sample ${result.sampleId.slice(0, 8)} against its reference at ${result.checkedAt} (UTC).`}
          observations={result.outcome === "missing" ? [] : [{
            id: result.outcome === "match" ? "same-sample" : `sample-${result.outcome}`, mode: "observed-test", name: "the sample comparison",
            text: observedCopy[result.outcome],
          }]}
          unknown={`Location you reported: ${restoreLocations[result.adultReportedLocation]}. The backup provider and restoration route were not observed. This result applies only to this sample at this time; it does not establish that a real backup is recoverable.`}
          next={outcomeCopy[result.outcome].next}
          repeat="Select another restored copy to compare again. Use the saved reference to resume this drill later."
          actions={<button type="button" className={button}
            data-kw-save onClick={() => void save(JSON.stringify(result, null, 2), "household-restore-receipt.json", "application/json")}>Download receipt</button>}
        />
      )}
    </>
  );
}
