"use client";

import React, { useState } from "react";
import {
  chooserFields, compareSyntheticOptions, fixtureAsOf, sampleRequirements, syntheticOptions,
  type Requirements,
} from "../lib/catalogue/chooser";

const prompts: Record<keyof Requirements, string> = {
  category: "Category",
  purpose: "Purpose",
  upfront: "Maximum upfront budget band",
  recurring: "Willingness to incur recurring cost",
  communication: "Required communication",
  ecosystem: "Adult device ecosystem",
  control: "Required control",
};

const resultLabels = {
  match: "Confirmed fixture match",
  "non-match": "Confirmed non-match",
  unconfirmed: "Match unconfirmed",
};

export function BeforeYouBuyView({ requirements, onChange }: {
  requirements: Requirements;
  onChange: (next: Requirements) => void;
}) {
  const results = compareSyntheticOptions(syntheticOptions, requirements, fixtureAsOf);

  return (
    <section aria-label="Before you buy">
      <h2>Before you buy</h2>
      <p>Internal test data only. All options and evidence are synthetic. Budget bands are illustrative.</p>
      <fieldset>
        <legend>Your requirements</legend>
        {(Object.keys(prompts) as (keyof Requirements)[]).map((key) => (
          <label key={key} style={{ display: "block" }}>
            {prompts[key]}{" "}
            <select value={requirements[key]} onChange={(event) => {
              const value = event.currentTarget.value;
              if (Object.prototype.hasOwnProperty.call(chooserFields[key], value)) {
                onChange({ ...requirements, [key]: value });
              }
            }}>
              {Object.entries(chooserFields[key]).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
        ))}
      </fieldset>
      <h3>Fixture comparison</h3>
      <p>As of <time dateTime={fixtureAsOf}>{fixtureAsOf}</time></p>
      <p role="status">
        {results.some(({ status }) => status === "match")
          ? "Confirmed fixture matches are shown in the comparison."
          : "No confirmed match under these requirements."}
        {results.length === 0 && " No fixture covers this category and purpose."}
      </p>
      {results.map(({ option, status, findings, observedOn }) => (
        <article key={option.id}>
          <h4>{chooserFields.category[option.scope.category]} {option.scope.variant} (internal test data)</h4>
          <p>{option.scope.os} · {option.scope.account} · {option.scope.region}</p>
          <p>{resultLabels[status]}</p>
          {observedOn && <p>Fixture evidence dated <time dateTime={observedOn}>{observedOn}</time></p>}
          <ul>
            {findings.map(({ label, status: findingStatus, detail }) => (
              <li key={label}>{label} ({findingStatus}). {detail}</li>
            ))}
          </ul>
        </article>
      ))}
    </section>
  );
}

export default function BeforeYouBuy() {
  const [requirements, setRequirements] = useState(sampleRequirements);
  return <BeforeYouBuyView requirements={requirements} onChange={setRequirements} />;
}
