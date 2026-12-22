"use client";

import Link from "next/link";
import React, { useId, useRef, useState } from "react";
import { formatDay } from "../../../lib/first-phone/assemble";
import { memberButton } from "../../../lib/member/ui";
import { CheckedOn, SourceLinks, printOpen } from "../../_kit/checked";
import styles from "../../_kit/fact-guide.module.css";
import { AGES, STATUS_LABELS, allowedAt, apps, checkedOn, ratingUrl, sources, type AgeId, type AiApp, type Answer } from "../apps";

const names = (list: AiApp[]) => list.map(({ name }) => name).join(", ").replace(/, ([^,]+)$/, " and $1");

export function ageSummary(age: AgeId): string {
  const allowed = allowedAt(age);
  const rest = apps.filter((app) => !allowed.includes(app));
  if (!allowed.length) return "None of these companies let under-13s in the UK have their own account for these apps.";
  return `The companies’ rules allow ${names(allowed)} at this age${rest.length ? `, but not ${names(rest)}` : ""}. Being allowed doesn’t mean it’s right for your child.`;
}

function Row({ label, answer }: { label: string; answer: Answer }) {
  return <div>
    <dt>{label}</dt>
    <dd><strong className={styles.status} data-status={answer.status}>{STATUS_LABELS[answer.status]}</strong> {answer.text}</dd>
  </div>;
}

export default function AiAppsCompared({ today, initialAge = null }: { today: string; initialAge?: AgeId | null }) {
  const [age, setAge] = useState<AgeId | null>(initialAge);
  const group = useId();
  const root = useRef<HTMLDivElement>(null);
  const allowed = age && allowedAt(age);

  return <div ref={root} className={styles.guide}>
    <CheckedOn checkedOn={checkedOn} today={today} />

    <fieldset className={`kw-glass ${styles.picker} no-print`}>
      <legend>How old is your child?</legend>
      <div className={styles.options}>{AGES.map(({ id, label }) => <label key={id} className={styles.option}>
        <input type="radio" name={group} checked={age === id} onChange={() => setAge(id)} /><span>{label}</span>
      </label>)}</div>
    </fieldset>
    <p role="status" className={styles.summary}>{age && ageSummary(age)}</p>

    <h2>The apps</h2>
    <p>No app here shows a parent everything. Asking your child to show you how they use it will usually tell you more.</p>
    {apps.map((app) => <details key={app.id} className={styles.card}>
      <summary>
        <h3>{app.name}</h3>
        <span className={styles.maker}>{app.maker !== app.name && `From ${app.maker}. `}For ages {app.minAge} and over.</span>
        {allowed && !allowed.includes(app) && <span className={styles.under}>{app.name} isn’t allowed at the age you chose.</span>}
        <span className={styles.chips}>
          {([["Link a parent", app.link], ["Limit it", app.limit], ["Alerts", app.alert]] as const).map(([label, { status }]) =>
            <span key={label}>{label}: <strong className={styles.status} data-status={status}>{STATUS_LABELS[status]}</strong></span>)}
        </span>
      </summary>
      <dl>
        <div><dt>Youngest age</dt><dd>{app.age}</dd></div>
        <Row label="Can you link to it?" answer={app.link} />
        <Row label="Can you limit it?" answer={app.limit} />
        <Row label="Will it alert you?" answer={app.alert} />
      </dl>
      <h4>Worth knowing</h4>
      <ul>{app.know.map((text) => <li key={text}>{text}</li>)}</ul>
      {app.start && <p><a href={sources[app.start.source].href} rel="noreferrer">{app.start.text}</a></p>}
      {app.rating
        ? <p className={styles.rating}>Common Sense Media, a US non-profit, rated {app.rating.of} “{app.rating.level}” risk. The page is dated {formatDay(app.rating.date)}. {app.rating.note}{" "}
          <a href={ratingUrl(app.rating.slug)} rel="noreferrer">Read its reasons for {app.rating.of}</a></p>
        : <p className={styles.rating}>We found no Common Sense Media rating for {app.name}.</p>}
      <SourceLinks ids={app.sources} sources={sources} />
    </details>)}

    <h2>About the ratings</h2>
    <p>The risk ratings are Common Sense Media’s, not ours. They come from its own tests. It’s a US organisation, so what it tested may differ from the UK version, and an app may have changed since. We show the date so you can judge how current each one is.</p>
    <SourceLinks ids={["ai-common-sense"]} sources={sources} label="Where the ratings come from" />

    <h2>Not in this list</h2>
    <p>We couldn’t read Perplexity’s own terms when we checked, so we’ve left it out. There are many other AI apps, including ones made to feel like a friend or partner. Our guide to <Link href="/guides/ai-companions">AI companions</Link> covers those.</p>

    <h2>Three things to do this week</h2>
    <ol>
      <li>Ask your child which AI apps they use, and what for. Many apps have AI built in, so ask about Snapchat, Instagram and school tools too.</li>
      <li>Pick the one they use most and set up its controls together, using the link in its details.</li>
      <li>Agree what stays out of any AI chat: full names, addresses, school, photos and passwords.</li>
    </ol>
    <p>If a chat has worried you or your child, <a href="/emergency">see who can help now</a>.</p>
    <div className={`${styles.actions} no-print`}>
      <button type="button" className="button button-secondary" style={memberButton} onClick={() => printOpen(root.current)}>Print this comparison</button>
    </div>
  </div>;
}
