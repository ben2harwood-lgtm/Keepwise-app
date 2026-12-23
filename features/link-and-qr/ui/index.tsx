"use client";

import React, { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { ResultCard, type ResultObservation } from "../../_kit/result";
import { addressNotes, explainAddress, hostRelationships, MAX_ADDRESS_LENGTH, type AddressResult } from "../logic/address";
import { decodeQrFile } from "../logic/qr-image";
import { memberButton } from "../../../lib/member/ui";
import { describeQrPayload, type QrPayload } from "../logic/qr-payload";
import styles from "./preview.module.css";
import { ImageWarning } from "../../../lib/member/image-warning";

const addressErrors = {
  empty: "Enter a web address to compare.",
  "too-long": "This address is too long to inspect here.",
  invisible: "The address contains hidden characters or line breaks.",
  format: "This address could not be read. Try a full web address including its host.",
} as const;

const imageStatus = {
  reading: "Reading image…",
  "too-large": "That image exceeds the size limit. Choose a smaller image.",
  "unsupported-image": "Choose a PNG or JPEG image.",
  "unreadable-image": "This browser could not read that image.",
  "no-code": "No QR code could be read. Try an image with one clear code and space around it.",
  decoded: "QR result ready.",
} as const;

function addressObservations(result: AddressResult): string[] {
  if (result.kind === "invalid") return [addressErrors[result.reason]];
  if (result.kind === "unsupported") return [`The address specifies the ${result.scheme} scheme, outside the HTTP and HTTPS preview.`];
  return [
    `Parsed host: ${result.host}`,
    ...(result.suppliedHost !== result.host ? [`Host as typed: ${result.suppliedHost}`] : []),
    ...(result.scheme ? [`Web scheme: ${result.scheme.toUpperCase()}`] : []),
    ...(result.port ? [`Port: ${result.port}`] : []),
    ...(result.path !== "/" ? [`Path: ${result.path}`] : []),
    ...(result.hasQueryOrFragment ? ["The address includes extra parameters or a page fragment. Their contents are hidden."] : []),
    ...(result.expected ? [`Expected host: ${result.expected}`] : []),
    ...(result.relationship ? [hostRelationships[result.relationship]] : []),
    // A matching host is never read as a sign the site is genuine (CLM-3888, pending). Kept here, not in the
    // sealed address logic, so the scam checker's pinned files stay as ultimate has them. Shown with no approval group
    // of its own: the tool stays dark (manifest.ts) until Ben approves it, and tests/claims/kw-tools-dark.test.ts fails
    // if this tool is released while any KW-tools/link-and-qr row is pending.
    ...(result.relationship === "exact" ? [EXACT_HOST_LIMIT] : []),
    ...(result.invalidExpected ? ["Enter just the expected host, for example club.example."] : []),
    ...result.notes.map((note) => addressNotes[note]),
  ];
}

/** CLM-3888, pending-ben: ungated, so the tool must stay dark until it is approved (see above). */
export const EXACT_HOST_LIMIT = "That doesn't show who runs the site.";

function qrObservations(result: QrPayload): string[] {
  switch (result.kind) {
    case "address": return addressObservations(result.address);
    case "text": return [`Text: ${result.text}`];
    case "action": return [`Represented action: ${result.label}. The preview leaves the action untouched.`];
    case "empty": return ["The QR code contains no visible text."];
  }
}

function PreviewResult({ title, examined, observations }: { title: string; examined: string; observations: string[] }) {
  const observation: ResultObservation = {
    id: "preview", text: observations.join("\n"), mode: "observed-test", name: "this preview",
  };
  return (
    <div className={styles.result} dir="ltr">
      <ResultCard
        title={title}
        headingLevel={3}
        examined={examined}
        observations={[observation]}
        unknown="Who sent it, where it may redirect and what happens if it is used."
        next="If it was unexpected, check with the sender using contact details you already know."
      />
    </div>
  );
}

export default function LinkAndQrScreen() {
  const [address, setAddress] = useState("");
  const [expected, setExpected] = useState("");
  const [addressResult, setAddressResult] = useState<AddressResult | null>(null);
  const [qrPayload, setQrPayload] = useState<string | null>(null);
  const [status, setStatus] = useState<keyof typeof imageStatus | null>(null);
  const reading = useRef(0);
  const qrResult = qrPayload === null ? null : describeQrPayload(qrPayload, expected);

  function compare(event: FormEvent) {
    event.preventDefault();
    setAddressResult(explainAddress(address, expected));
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

  return (
    <div className={styles.preview}>
      <p>An adult runs this check. If a young person shows you a link or a QR code, ask them not to open it yet, then look at it together here.</p>
      <section aria-labelledby="t2-address">
        <h2 id="t2-address">Compare a web address</h2>
        <form className={styles.fields} onSubmit={compare}>
          <label>
            Expected host (optional)
            <input maxLength={253} value={expected} autoComplete="off" autoCapitalize="none" spellCheck={false}
              placeholder="club.example" onChange={(event) => changeExpected(event.currentTarget.value)} />
          </label>
          <label>
            Web address
            <textarea rows={2} maxLength={MAX_ADDRESS_LENGTH} value={address} autoComplete="off" autoCapitalize="none" spellCheck={false}
              onChange={(event) => { setAddress(event.currentTarget.value); setAddressResult(null); }} />
          </label>
          <button type="submit" className="button button-primary" style={memberButton}>Compare address</button>
        </form>
        <p role="status">{addressResult && "Address result ready."}</p>
        {addressResult && <PreviewResult title="Address result" examined="The supplied address and optional expected host."
          observations={addressObservations(addressResult)} />}
      </section>
      <section aria-labelledby="t2-qr">
        <h2 id="t2-qr">Read a QR image</h2>
        <p id="t2-image-help">Choose a fictional PNG or JPEG up to 8 MB. The image is read on this page.</p>
        <ImageWarning />
        <label className={styles.fields}>
          QR image
          <input type="file" accept="image/png,image/jpeg" aria-describedby="t2-image-help" onChange={chooseImage} />
        </label>
        <p role="status">{status && imageStatus[status]}</p>
        {qrResult && <PreviewResult title="QR result" examined="One QR code from the selected image."
          observations={qrObservations(qrResult)} />}
      </section>
      <button type="button" className="button button-secondary" style={memberButton} onClick={clear}>Clear inputs and results</button>
    </div>
  );
}
