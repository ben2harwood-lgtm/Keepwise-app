"use client";

import React, { useState } from "react";
import { aiPractice, c2pa, claims, imageSearch, provenance, sources, summariseEvidence, type ClaimId } from "../practice";
import { CredentialReader } from "./credential-reader";
import styles from "./workspace.module.css";

const conclusions = {
  unknown: "Unknown. There is no agreement between two independent primary sources in your selection.",
  disagreement: "Unresolved disagreement. Keep both dated accounts in your worksheet.",
  disputed: "A selected primary source disputes the claim. It remains open.",
  "supported-in-example": "Two primary records support this narrow claim in the fictional evidence set.",
};

function Poster({ caption, year }: { caption: string; year?: string }) {
  return <figure className={styles.poster}>
    <div className={styles.art}>
      <span aria-hidden="true" className={styles.lantern} />
      <strong>Lantern fair</strong>
      {year && <span>{year}</span>}
    </div>
    <figcaption>{caption}</figcaption>
  </figure>;
}

function SourceTracing() {
  return <section className={styles.panel} aria-labelledby="trace-heading">
    <h2 id="trace-heading">Trace the lantern poster</h2>
    <ol>
      <li>Write down the exact claim and the date of the repost. Separate the words in the post from what the image shows.</li>
      <li>For a public, non-personal illustration, an image search can return similar pictures and pages with the same image. Inspect dates on the original pages. Search services may keep data you submit, so keep private media and links out of the search. <a href={imageSearch.url}>Google’s visual search guide</a>.</li>
      <li>Compare the earliest copy you found with the full version. A search only shows what it found, so the first match can still be a repost.</li>
      <li>Check a dated notice from the organiser and a source with direct knowledge, such as the venue. Keep any disagreement open.</li>
    </ol>
    <details>
      <summary>See the two poster copies</summary>
      <div className={styles.posters}>
        <Poster caption="Full poster" year="2025" />
        <Poster caption="Cropped repost" />
      </div>
      <p>The earliest copy shown here is the organiser’s 18 October 2025 archive entry. The cropped repost omits the year. The poster leaves this year’s venue unknown.</p>
    </details>
    <p>Source consulted <time dateTime={imageSearch.consulted}>{imageSearch.consulted}</time>. The exercise runs without contacting a search service.</p>
  </section>;
}

function Worksheet() {
  const [claim, setClaim] = useState<ClaimId>("venue");
  const [inspected, setInspected] = useState<string[]>([]);
  const result = summariseEvidence(claim, inspected);

  return <section className={styles.panel} aria-labelledby="worksheet-heading">
    <h2 id="worksheet-heading">Claim worksheet</h2>
    <label>Claim to examine
      <select value={claim} onChange={(event) => setClaim(event.currentTarget.value as ClaimId)}>
        {Object.entries(claims).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
      </select>
    </label>
    <fieldset>
      <legend>Read the fictional sources and select those to include</legend>
      {sources.map((source) => <div key={source.id} className={styles.source}>
        <p><strong>{source.label}</strong> · <time dateTime={source.date}>{source.date}</time> · {source.kind === "primary" ? "Primary record" : "Repost"}</p>
        <p>{source.text}</p>
        <label className={styles.check}>
          <input type="checkbox" checked={inspected.includes(source.id)} onChange={(event) => {
            const checked = event.currentTarget.checked;
            setInspected((current) => checked ? [...current, source.id] : current.filter((id) => id !== source.id));
          }} />
          Include {source.label.toLowerCase()}
        </label>
      </div>)}
    </fieldset>
    <div aria-live="polite">
      <h3>Worksheet result</h3>
      <p>{conclusions[result.outcome]}</p>
      <dl>
        <dt>Primary records that support this claim</dt>
        <dd>{result.supports.map(({ label, date }) => `${label} (${date})`).join(", ") || "None selected"}</dd>
        <dt>Primary records that dispute this claim</dt>
        <dd>{result.disputes.map(({ label, date }) => `${label} (${date})`).join(", ") || "None selected"}</dd>
      </dl>
    </div>
    <button type="button" className="button button-secondary" onClick={() => setInspected([])}>Clear selected sources</button>
  </section>;
}

function CredentialsExercise() {
  const [example, setExample] = useState<keyof typeof provenance | "">("");
  const card = example ? provenance[example] : null;

  return <section className={styles.panel} aria-labelledby="credentials-heading">
    <h2 id="credentials-heading">Read simulated Content Credentials</h2>
    <p>Practise with an authored poster. A credential can describe recorded history. The factual claim still needs its own evidence.</p>
    <label>Fictional poster copy
      <select value={example} onChange={(event) => setExample(event.currentTarget.value as typeof example)}>
        <option value="">Choose a copy</option>
        {Object.entries(provenance).map(([id, item]) => <option key={id} value={id}>{item.title}</option>)}
      </select>
    </label>
    <div aria-live="polite">
      {card && <>
        <Poster caption={card.title} year={example === "valid" ? "2025" : example === "invalid" ? "2026" : undefined} />
        <p><strong>{card.status}</strong></p>
        <p>{card.record}</p>
        <p>{card.limit}</p>
      </>}
    </div>
    <p><a href={c2pa.url}>C2PA explanation of provenance</a> · consulted <time dateTime={c2pa.consulted}>{c2pa.consulted}</time>.</p>
  </section>;
}

function AnswerPractice() {
  const [selected, setSelected] = useState<Partial<Record<string, number>>>({});

  return <section className={styles.panel} aria-labelledby="answers-heading">
    <h2 id="answers-heading">Check an AI answer</h2>
    {aiPractice.map(({ id, answer, options }) => {
      const choice = selected[id];
      return <fieldset key={id}>
        <legend>{answer}</legend>
        {options.map(({ action }, index) => <label key={action} className={styles.check}>
          <input type="radio" name={id} checked={choice === index} onChange={() => setSelected((current) => ({ ...current, [id]: index }))} />
          {action}
        </label>)}
        <p aria-live="polite">{choice === undefined ? "" : options[choice].feedback}</p>
      </fieldset>;
    })}
    <button type="button" className="button button-secondary" onClick={() => setSelected({})}>Clear practice choices</button>
  </section>;
}

export default function EvidenceWorkspace() {
  return <>
    <SourceTracing />
    <Worksheet />
    <CredentialReader />
    <CredentialsExercise />
    <AnswerPractice />
  </>;
}
