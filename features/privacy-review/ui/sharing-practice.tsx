"use client";

import React, { useId, useState } from "react";
import { memberButton } from "../../../lib/member/ui";
import styles from "./privacy.module.css";
import { namedRecipients, previewAudience, sharingChoices, type Recipient, type Sharing } from "../sharing";

/** The fictional sharing-mismatch practice (formerly KW131, who-can-see-this), now a step of the privacy review. */
export default function SharingPractice() {
  const id = useId();
  const [sharing, setSharing] = useState<Sharing>("link");
  const [recipient, setRecipient] = useState<Recipient>("organiser");
  const [viewers, setViewers] = useState<ReturnType<typeof previewAudience> | null>(null);
  const mismatch = viewers?.some((viewer) => viewer.mismatch !== null);

  return <section className={styles.guide + " no-print"} aria-labelledby={id + "-heading"}>
    <h2 id={id + "-heading"}>Who can see this?</h2>
    <p>An adult runs this practice, on their own or alongside a young person.</p>
    <p><strong>Pretend only.</strong> A fictional club rota is meant for the club organiser alone.</p>
    <p>This practice uses invented viewers and settings. Real services can apply other rules, including access inherited from a folder.</p>
    <div role="group" aria-label="Pretend sharing controls">
    <fieldset className={styles.choices}>
      <legend>How should people get access?</legend>
      {sharingChoices.map((choice) => <div key={choice.id}>
        <label className={styles.option}><input type="radio" name={id + "-sharing"} checked={sharing === choice.id} onChange={() => {
          setSharing(choice.id);
          setViewers(null);
        }} /> {choice.label}</label>
      </div>)}
    </fieldset>
    {sharing === "named" && <fieldset className={styles.choices}>
      <legend>Who is named on this pretend file?</legend>
      {namedRecipients.map((choice) => <div key={choice.id}>
        <label className={styles.option}><input type="radio" name={id + "-recipient"} checked={recipient === choice.id} onChange={() => {
          setRecipient(choice.id);
          setViewers(null);
        }} /> {choice.label}</label>
      </div>)}
    </fieldset>}
    <p><button type="button" className="button button-secondary" style={memberButton} onClick={() => setViewers(previewAudience(sharing, recipient))}>
      Preview who can open it
    </button></p>
    </div>
    <p role="status">{viewers && (mismatch ? "This example reaches a different audience than intended."
      : "Only the club organiser can open the file in this example.")}</p>
    {viewers && <section aria-labelledby={id + "-outcomes"}>
      <h3 id={id + "-outcomes"}>Pretend viewer results</h3>
      <ul className={styles.viewers}>
        {viewers.map((viewer) => <li key={viewer.id}>
          <strong>{viewer.label}</strong> · {viewer.context}<br />
          {viewer.canOpen ? "Can open" : "Cannot open"}{viewer.mismatch && <> · <strong>{viewer.mismatch}</strong></>}
        </li>)}
      </ul>
      <p>A visitor without a link is only one example. Compare their result with the guest who received a forwarded link and with the named recipient.</p>
      {sharing === "folder" && <p>Access given to a folder can reach the files saved inside it, even when the file names one person.</p>}
    </section>}
  </section>;
}
