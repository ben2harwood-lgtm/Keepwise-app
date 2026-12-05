"use client";

import React, { useState } from "react";
import { memberInput } from "../../../lib/member/ui";

type Example = {
  id: string;
  label: string;
  phrases: { opening: string; followUp: string }[];
  nextStep: string;
};

export function ConversationBuilder({ examples }: { examples: Example[] }) {
  const [concern, setConcern] = useState("");
  const [opening, setOpening] = useState("");
  const example = examples.find((entry) => entry.id === concern);
  const phrase = example?.phrases.find((_, index) => String(index) === opening);

  return <div className="no-print">
    <label htmlFor="h11-concern">Choose a fictional concern</label>
    <select id="h11-concern" style={memberInput} value={concern} onChange={(event) => {
      setConcern(event.currentTarget.value);
      setOpening("");
    }}>
      <option value="">Choose a concern</option>
      {examples.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
    </select>
    {example && <>
      <label htmlFor="h11-opening">Choose an opening line</label>
      <select id="h11-opening" style={memberInput} value={opening} onChange={(event) => setOpening(event.currentTarget.value)}>
        <option value="">Choose an opening</option>
        {example.phrases.map(({ opening: line }, index) => <option key={line} value={index}>{line}</option>)}
      </select>
      <div aria-live="polite">
        {phrase && <section>
          <h2>Your conversation prompt</h2>
          <p><strong>Open with</strong> “{phrase.opening}”</p>
          <p><strong>Follow up with</strong> “{phrase.followUp}”</p>
          <p><strong>Try next</strong> {example.nextStep}</p>
        </section>}
      </div>
      <p><a href={`/library/practice/${example.id}`}>Open the existing fictional conversation</a></p>
    </>}
    <p><a href="https://www.nspcc.org.uk/keeping-children-safe/online-safety/talking-child-online-safety/">NSPCC guidance on open questions and listening</a> · Consulted 27 November 2026</p>
  </div>;
}
