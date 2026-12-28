"use client";

import React, { useState } from "react";
import Link from "next/link";
import { memberButton, memberInput } from "../../../lib/member/ui";
import { appSaveClick } from "../../../lib/files/output";

const phrases = ["Can we talk somewhere quieter?", "I need a hand with something.", "Can you sit with me for a minute?"];

export default function HelpHandshake() {
  const [phrase, setPhrase] = useState("");
  return <div className="no-print">
    <section>
      <h2>Agree a phrase</h2>
      <p>The person asking for help can say the phrase or show the card. The adult can agree when and how they’ll make time to listen.</p>
      <label htmlFor="h11-help-phrase">Choose one phrase for the card</label>
      <select id="h11-help-phrase" style={memberInput} value={phrase} onChange={(event) => setPhrase(event.currentTarget.value)}>
        <option value="">Choose a phrase</option>
        {phrases.map((line) => <option key={line}>{line}</option>)}
      </select>
      <div aria-live="polite">
        {phrase && <>
          <p><strong>Exact card contents</strong></p>
          <blockquote>{phrase}</blockquote>
          <p><a className="button button-primary" style={memberButton}
            download="help-handshake-card.txt" data-kw-save
            onClick={(event) => void appSaveClick(event, "help-handshake-card.txt", "text/plain")} href={`data:text/plain;charset=utf-8,${encodeURIComponent(phrase)}`}>Download this card to print</a></p>
        </>}
      </div>
    </section>
    <section>
      <h2>Rehearse the adult’s response</h2>
      <p>Imagine the person asking for help shows the card after a disagreement about a device rule. Practise saying:</p>
      <ol>
        <li><strong>Listen first.</strong> “I’m glad you asked. We can take a moment and I’ll listen.”</li>
        <li><strong>Offer one practical step.</strong> “Would you like me to sit with you while we put the device aside for a moment?”</li>
        <li><strong>Make time to talk later.</strong> “We can come back to the rule later. If we need someone else’s help, I’ll explain what I can.”</li>
      </ol>
      <p>Agree a second route in case the first adult is unavailable or hard to approach. Try another trusted adult or <a href="https://www.childline.org.uk/">Childline</a>.</p>
      <p><a href="/emergency">Open official help for something happening now</a></p>
      <p><a href="/library/practice/trust-come-to-me">Rehearse the existing come-to-me conversation</a> · <Link prefetch={false} href="/library/first-phone/pack">Open the existing first-phone family agreement</Link></p>
      <p><a href="https://www.nspcc.org.uk/keeping-children-safe/online-safety/talking-child-online-safety/">NSPCC guidance on listening and finding another trusted adult</a> · Consulted 27 November 2026</p>
    </section>
  </div>;
}
