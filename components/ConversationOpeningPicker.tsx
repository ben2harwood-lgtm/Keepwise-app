"use client";

import React, { useId, useState } from "react";

export type OpeningExample = {
  id: string;
  title: string;
  phrases: { opening: string; followUp: string }[];
  nextStep: string;
};

/**
 * Pick an invented situation and an opening line, then read the follow-up and next step.
 * Carried over from the retired supportive-conversation capability (KW048). Lines come from
 * lib/member/data/conversations.json, the same text /library/practice serves.
 */
export function ConversationOpeningPicker({ examples }: { examples: OpeningExample[] }) {
  const base = useId();
  const [situation, setSituation] = useState("");
  const [opening, setOpening] = useState("");
  const example = examples.find((entry) => entry.id === situation);
  const phrase = example?.phrases[Number(opening)];

  return <section className="kw-glass no-print" aria-labelledby={`${base}-title`} style={{ padding: "var(--kw-space-5)", marginTop: "var(--kw-space-6)" }}>
    <h2 id={`${base}-title`}>Try an opening line before you talk</h2>
    <p>Choose an invented situation and an opening line to see a follow-up question and one next step.</p>
    <label htmlFor={`${base}-situation`}>Invented situation</label>
    <select id={`${base}-situation`} value={situation} onChange={(event) => {
      setSituation(event.currentTarget.value);
      setOpening("");
    }}>
      <option value="">Choose a situation</option>
      {examples.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
    </select>
    {example && <>
      <label htmlFor={`${base}-opening`}>Opening line</label>
      <select id={`${base}-opening`} value={opening} onChange={(event) => setOpening(event.currentTarget.value)}>
        <option value="">Choose an opening</option>
        {example.phrases.map(({ opening: line }, index) => <option key={line} value={String(index)}>{line}</option>)}
      </select>
      <div aria-live="polite">
        {phrase && <dl>
          <dt>Open with</dt><dd>“{phrase.opening}”</dd>
          <dt>Follow up with</dt><dd>“{phrase.followUp}”</dd>
          <dt>Try next</dt><dd>{example.nextStep}</dd>
        </dl>}
      </div>
      <p><a href={`/library/practice/${example.id}`}>Practise the whole invented conversation</a></p>
    </>}
  </section>;
}
