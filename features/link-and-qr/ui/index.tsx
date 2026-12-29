"use client";

import React, { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { readLink, type LinkResult } from "../logic/sender";
import { decodeQrFile } from "../logic/qr-image";
import { memberButton } from "../../../lib/member/ui";
import { describeQrPayload, type QrPayload } from "../logic/qr-payload";
import styles from "./preview.module.css";
import { ImageWarning } from "../../../lib/member/image-warning";
import { reportAddress, type Report } from "./report";
import { forgetOnLeave } from "../../library-search/ui/forget";

const imageStatus = {
  reading: "Reading image…",
  "too-large": "That image exceeds the size limit. Choose a smaller image.",
  "unsupported-image": "Choose a PNG or JPEG image.",
  "unreadable-image": "This browser could not read that image.",
  "no-code": "No QR code could be read. Try an image with one clear code and space around it.",
  decoded: "QR result ready.",
} as const;

function qrReport(result: QrPayload): Report {
  if (result.kind === "address") return reportAddress(result.address);
  const found = result.kind === "text" ? `Text: ${result.text}`
    : result.kind === "action" ? `Represented action: ${result.label}. The preview leaves the action untouched.`
    : "The QR code contains no visible text.";
  return { lines: [found, "If it was unexpected, check with the sender using contact details you already know."], details: [] };
}

/** Where it goes first, then what to do, then what we saw. Technical parts stay folded away. */
function PreviewResult({ title, observations, details }: { title: string; observations: string[]; details: string[] }) {
  return (
    <div className={styles.result} dir="ltr">
      <h3>{title}</h3>
      {observations.map((line, index) => <p key={index}>{line}</p>)}
      {details.length > 0 && (
        <details>
          <summary>Address details</summary>
          <ul>{details.map((line, index) => <li key={index}>{line}</li>)}</ul>
        </details>
      )}
    </div>
  );
}

export default function LinkAndQrScreen() {
  const [address, setAddress] = useState("");
  const [expected, setExpected] = useState("");
  const [addressResult, setAddressResult] = useState<LinkResult | null>(null);
  const [qrPayload, setQrPayload] = useState<string | null>(null);
  const [status, setStatus] = useState<keyof typeof imageStatus | null>(null);
  const reading = useRef(0);
  const addressReport = addressResult && reportAddress(addressResult);
  const qrResult = qrPayload === null ? null : qrReport(describeQrPayload(qrPayload, expected));

  function compare(event: FormEvent) {
    event.preventDefault();
    setAddressResult(readLink(address, expected));
  }

  async function chooseImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const current = ++reading.current;
    setQrPayload(null);
    setStatus("reading");
    const result = await decodeQrFile(file);
    if (current !== reading.current) return;
    setStatus(result.kind);
    if (result.kind === "decoded") setQrPayload(result.payload);
  }

  function changeExpected(value: string) {
    setExpected(value);
    setAddressResult(null);
  }

  function clear() {
    ++reading.current;
    setQrPayload(null);
    setStatus(null);
    changeExpected("");
    setAddress("");
  }
  // Leaving the page, or coming back to it from the back-forward cache, clears what was entered and stops a QR read on its
  // way, as the prompt checker does (Astra roll-96 Q07 J01-8).
  const latestClear = useRef(clear);
  latestClear.current = clear;
  useEffect(() => forgetOnLeave(window, () => latestClear.current()), []);

  return (
    <div className={styles.preview}>
      <p>An adult runs this check.</p>
      <section aria-labelledby="t2-address">
        <h2 id="t2-address">Compare a web address</h2>
        <form className={styles.fields} onSubmit={compare}>
          <label>
            Web address
            {/* No maxLength: a browser cuts a long paste silently, and the part cut off can hold the real destination. The
                whole paste is checked, and one over the limit is refused (Astra roll-96 Q07 J01-5). */}
            <textarea rows={2} value={address} autoComplete="off" autoCapitalize="none" spellCheck={false}
              onChange={(event) => { setAddress(event.currentTarget.value); setAddressResult(null); }} />
          </label>
          <label>
            Who should this be from? (optional)
            <input value={expected} autoComplete="off" spellCheck={false}
              placeholder="Royal Mail" onChange={(event) => changeExpected(event.currentTarget.value)} />
          </label>
          <button type="submit" className="button button-primary" style={memberButton}>Compare address</button>
        </form>
        <p role="status" className="visually-hidden">{addressResult && "Address result ready."}</p>
        {addressReport && <PreviewResult title="Address result" observations={addressReport.lines} details={addressReport.details} />}
      </section>
      <section aria-labelledby="t2-qr">
        <h2 id="t2-qr">Read a QR image</h2>
        <p id="t2-image-help">Choose a PNG or JPEG up to 8 MB. The image is read on this page.</p>
        <ImageWarning />
        <label className={styles.fields}>
          QR image
          <input type="file" accept="image/png,image/jpeg" aria-describedby="t2-image-help" onChange={chooseImage} />
        </label>
        <p role="status">{status && imageStatus[status]}</p>
        {qrResult && <PreviewResult title="QR result" observations={qrResult.lines} details={qrResult.details} />}
      </section>
      <p>If a young person shows you a link or a QR code, ask them not to open it yet, then look at it together here.</p>
      <button type="button" className="button button-secondary" style={memberButton} onClick={clear}>Clear inputs and results</button>
    </div>
  );
}
