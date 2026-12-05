"use client";

import React, { useRef, useState, type ChangeEvent } from "react";
import { ResultCard } from "../../_kit/result";
import {
  checkRestoreSample, createRestoreSample, readRestoreReference, restoreLocations,
  type RestoreLocation, type RestoreOutcome, type RestoreReceipt,
} from "../logic";

const outcomeCopy: Record<RestoreOutcome, { title: string; next: string }> = {
  match: { title: "Sample matched", next: "Save the receipt if you want a record of this check." },
  missing: { title: "No copy selected", next: "Look for the generated sample in the backup you chose, then select the restored copy." },
  "wrong-version": { title: "Sample version differs", next: "Use the reference from the same drill as the file you restored." },
  different: { title: "Sample did not match", next: "The contents may have changed, or this may be a different sample. Select the unchanged sample that goes with this reference." },
  oversize: { title: "File is larger than the sample limit", next: "Select the small generated sample file from this drill." },
  unreadable: { title: "Could not compare this file", next: "Try selecting the restored sample again in a browser that supports the check." },
};

function download(text: string, filename: string, type: string) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([text], { type }));
  link.download = filename;
  link.href = url;
  try {
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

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

  function save(text: string, filename: string, type: string) {
    try {
      download(text, filename, type);
    } catch {
      setMessage("Could not prepare this download in your browser.");
    }
  }

  function clearDrill() {
    setSample(null);
    setReference(null);
    setLocation("not-provided");
    setResult(null);
    setMessage("Drill cleared from this tab. Downloaded files stay where you saved them.");
    prepareButton.current?.focus();
  }

  const button = "button button-secondary";
  const buttonStyle: React.CSSProperties = {
    maxWidth: "100%", whiteSpace: "normal", overflowWrap: "anywhere",
    boxSizing: "border-box", padding: "10px 16px", lineHeight: 1.35,
  };
  return (
    <>
      <fieldset disabled={busy} style={{ minWidth: 0 }}>
        <legend>Prepare the drill</legend>
        <p>Save the sample and reference files. Keep the reference handy. Include the sample in a backup you control.</p>
        <p>Use only the harmless sample generated here, never personal files. Files selected for this comparison are read in this tab, without uploading them or connecting to a backup provider.</p>
        <button type="button" className={button} style={buttonStyle} ref={prepareButton} onClick={prepare}>Prepare a sample</button>
        {sample && (
          <p>
            <button type="button" className={button} style={buttonStyle} onClick={() => save(sample.text, sample.sampleFilename, "text/plain;charset=utf-8")}>Download sample</button>{" "}
            <button type="button" className={button} style={buttonStyle} onClick={() => save(JSON.stringify(sample.reference), sample.referenceFilename, "application/json")}>Download reference</button>
          </p>
        )}
      </fieldset>
      <fieldset disabled={busy} style={{ minWidth: 0 }}>
        <legend>Compare a restored copy</legend>
        <p>Restore only the sample to a separate location using the backup you chose. Keep your original file.</p>
        <p>Do not delete the original or restore a whole device for this drill. Selecting an identical file does not prove that it came from a backup or that other files can be recovered.</p>
        <p>
          <label>
            Reference file from an earlier drill{" "}
            <input type="file" accept=".json,application/json" style={{ maxWidth: "100%" }}
                   onChange={(event) => void loadReference(chosenFile(event))} />
          </label>
        </p>
        {reference && (
          <>
            <p>Reference ready for sample {reference.sampleId.slice(0, 8)}.</p>
            <p style={{ overflowWrap: "anywhere" }}>Local sample SHA-256: <code>{reference.sha256}</code></p>
            <p>
              <label>
                Where you got the copy (reported by you){" "}
                <select
                  value={location}
                  onChange={(event) => {
                    setLocation(event.currentTarget.value as RestoreLocation);
                    setResult(null);
                    setMessage("");
                  }}
                >
                  {Object.entries(restoreLocations).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>
            </p>
            <p>
              <label>
                Select the restored sample{" "}
                <input type="file" style={{ maxWidth: "100%" }} accept=".txt,text/plain" onChange={(event) => {
                  const file = chosenFile(event);
                  if (file) void compare(file);
                }} />
              </label>
            </p>
            <button type="button" className={button} style={buttonStyle} onClick={() => compare(null)}>I could not find the copy</button>
          </>
        )}
      </fieldset>
      {reference && <p><button type="button" className={button} style={buttonStyle} disabled={busy} onClick={clearDrill}>Clear drill</button></p>}
      <p role="status">{message}</p>
      <p>The drill stays in this tab until you clear it or leave. Downloaded samples, references and receipts stay where you saved them.</p>
      {result && (
        <ResultCard
          title={outcomeCopy[result.outcome].title}
          examined={`Sample ${result.sampleId.slice(0, 8)} against its reference at ${result.checkedAt} (UTC).`}
          observations={result.outcome === "match" ? [{
            id: "same-sample", mode: "observed-test", name: "the sample comparison",
            text: "The selected copy matched the generated sample in this comparison.",
          }] : []}
          unknown={`Location you reported: ${restoreLocations[result.adultReportedLocation]}. The backup provider and restoration route were not observed. This result applies only to this sample at this time; it does not establish that a real backup is recoverable.`}
          next={outcomeCopy[result.outcome].next}
          repeat="Select another restored copy to compare again. Use the saved reference to resume this drill later."
          actions={<button type="button" className={button} style={buttonStyle}
            onClick={() => save(JSON.stringify(result, null, 2), "household-restore-receipt.json", "application/json")}>Download receipt</button>}
        />
      )}
    </>
  );
}
