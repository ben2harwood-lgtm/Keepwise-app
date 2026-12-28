"use client";

import Link from "next/link";
import { useState } from "react";
import type { MemberSchema } from "../../../lib/member/types";
import { useMember } from "../../../lib/member/browser";
import { formatDay } from "../../../lib/first-phone/assemble";
import { FIRST_HOUR_LINES } from "../../../lib/safety/help-page-lines";
import { accessChoices, breachChoices, setupChoices, sources, type PracticeChoice } from "../preview";
import { emptyReadiness, readSlice, readinessChecks, storageOptions, type Readiness } from "../state";
import styles from "./account-guidance.module.css";

const slug = "account-guidance";

function SourceLink({ source }: { source: { label: string; url: string; consulted: string } }) {
  return <p>
    <a href={source.url} rel="noreferrer" referrerPolicy="no-referrer">{source.label}</a>
    {" · Source checked "}<time dateTime={source.consulted}>{formatDay(source.consulted)}</time>
  </p>;
}

function Walkthrough({ prompt, choices }: { prompt: string; choices: PracticeChoice[] }) {
  const [choice, setChoice] = useState("");
  const result = choices.find((item) => item.id === choice);
  return <>
    <label className={styles.field}>
      {prompt}
      <select className={styles.select} value={choice} onChange={(event) => setChoice(event.target.value)}>
        <option value="">Choose a fictional example</option>
        {choices.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
      </select>
    </label>
    <div aria-live="polite">
      {result && <><p>{result.result}</p><SourceLink source={result.source} /></>}
    </div>
  </>;
}

function ReadinessPlanner({ schema }: { schema: MemberSchema }) {
  const { state, ready, message, update } = useMember(schema);
  const checklist = (state.version === 2 && readSlice(state.slices[slug])) || emptyReadiness;

  function save(change: Partial<Readiness>) {
    update((current) => {
      if (current.version !== 2) return current;
      const next = { ...(readSlice(current.slices[slug]) ?? emptyReadiness), ...change };
      return { ...current, slices: { ...current.slices, [slug]: next } };
    });
  }

  function clear() {
    update((current) => {
      if (current.version !== 2) return current;
      const slices = { ...current.slices };
      delete slices[slug];
      return { ...current, slices };
    });
  }

  return <section aria-labelledby="readiness-heading">
    <h2 id="readiness-heading">Recovery readiness checklist</h2>
    <p>Practice ticks and the storage category are saved in this browser and included in its household backup. Anyone who uses this browser profile can see them. To remove them, choose “Clear readiness choices”.</p>
    <fieldset disabled={!ready}>
      <legend>Fictional recovery preparations</legend>
      <ul>
        {readinessChecks.map(([key, label]) => <li key={key}>
          <label>
            <input type="checkbox" checked={checklist[key]} onChange={(event) => save({ [key]: event.target.checked })} />
            {" "}{label}
            {checklist[key] && <small> · Marked complete by you</small>}
          </label>
        </li>)}
      </ul>
      <label className={styles.field}>Where the instructions are kept
        <select className={styles.select} value={checklist.instructionsLocation} onChange={(event) => {
          const option = storageOptions.find(([key]) => key === event.target.value);
          if (option) save({ instructionsLocation: option[0] });
        }}>
          {storageOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <p><button type="button" className="button button-secondary" onClick={clear}>Clear readiness choices</button></p>
    </fieldset>
    <p role="status">{message}</p>
    <SourceLink source={sources.recovery} />
  </section>;
}

export function AccountGuidance({ schema }: { schema: MemberSchema }) {
  return <div>
    <p>Use the examples to practise. Work on real accounts only with the account holder’s consent and through the provider’s own controls.</p>
    {/* Shared words item 1, word for word, before any password, recovery or connected-app step. */}
    <section aria-label="Before you change anything">
      <p><strong>{FIRST_HOUR_LINES.WATCHED}</strong></p>
      <p>{FIRST_HOUR_LINES.ABUSE_LINES}</p>
    </section>
    <section aria-labelledby="breach-heading">
      <h2 id="breach-heading">Breach notice practice</h2>
      <p>A notice describes possible exposure. It does not establish that anyone signed in.</p>
      <Walkthrough prompt="What did the owner see?" choices={breachChoices} />
      <p>If an account has already been taken over, read <Link href="/guides/hacked-account-or-lost-phone" prefetch={false}>our guide to a hacked account or a lost phone</Link>.</p>
    </section>
    <section aria-labelledby="sign-in-heading">
      <h2 id="sign-in-heading">Sign-in set-up</h2>
      <Walkthrough prompt="Which sign-in option would the owner like to explore?" choices={setupChoices} />
    </section>
    <ReadinessPlanner schema={schema} />
    <section aria-labelledby="review-heading">
      <h2 id="review-heading">Connected apps, sessions and recovery methods</h2>
      <Walkthrough prompt="What would the owner like to review?" choices={accessChoices} />
      <p>The account holder decides whether to make changes using Google’s controls.</p>
    </section>
  </div>;
}
