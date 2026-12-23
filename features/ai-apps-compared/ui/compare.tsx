"use client";

import Link from "next/link";
import React, { useId, useRef, useState } from "react";
import { formatDay } from "../../../lib/first-phone/assemble";
import { memberButton } from "../../../lib/member/ui";
import type { AgeBand } from "../../../lib/household/catalogue";
import type { MemberSchema } from "../../../lib/member/types";
import { CheckedOn, SourceLinks, printOpen } from "../../_kit/checked";
import { firstMatching, useChildrenUse, type ChildrenUse } from "../../_kit/family-map";
import styles from "../../_kit/fact-guide.module.css";
import { AGES, STATUS_LABELS, allowedAt, apps, checkedOn, ratingUrl, sources, type AgeId, type AiApp, type Answer } from "../apps";

const names = (list: AiApp[]) => list.map(({ name }) => name).join(", ").replace(/, ([^,]+)$/, " and $1");

export function ageSummary(age: AgeId): string {
  const allowed = allowedAt(age);
  const rest = apps.filter((app) => !allowed.includes(app));
  if (!allowed.length) return "At this age, none of these apps allow your child to have an account.";
  return `The companies’ rules allow ${names(allowed)} at this age${rest.length ? `, but not ${names(rest)}` : ""}. Being allowed doesn’t mean it’s right for your child.`;
}

function Row({ label, answer }: { label: string; answer: Answer }) {
  return <div>
    <dt>{label}</dt>
    <dd><strong className={styles.status} data-status={answer.status}>{answer.short ?? STATUS_LABELS[answer.status]}</strong> {answer.text}</dd>
  </div>;
}

/** Under 13 the useful answer is what to do instead, not eight cards that all say no. No prefetch, which would tell the server the age chosen. */
function TooYoung() {
  return <section className={styles.card} aria-label="What to do instead">
    <h2>What to do instead</h2>
    <p>These are the companies’ own rules. Please don’t set up an account with an older birthday, because that can switch off the settings made for children.</p>
    <ol>
      <li><strong>Use it together.</strong> If they’re curious, sign in to your own account and do the typing yourself, with your child beside you. Leave out their name, school and photos. Your account is set up for an adult, so it can show things that aren’t right for a child. Try the question yourself first, and sign out afterwards.</li>
      <li><strong>Check what they already have.</strong> Some apps have AI built in, such as Snapchat, Instagram and WhatsApp. Snapchat and Instagram are for 13 and over, and so is WhatsApp unless you manage the account. Ask your child to show you what they use. If anything worries you, don’t delete it yet. <a href="/emergency">See who can help now</a>.</li>
      <li><strong>Make new apps need your OK.</strong> Follow our guide for an <Link href="/guides/first-iphone" prefetch={false}>iPhone</Link>, an <Link href="/guides/first-android" prefetch={false}>Android phone</Link> or an <Link href="/guides/tablets" prefetch={false}>iPad or Fire tablet</Link>. This won’t block AI websites, so check the web settings too. In Google Family Link, choose your child, then Controls, then Google Chrome and Web.</li>
      <li><strong>Ask their school.</strong> It may use an AI tool made for schools, with its own rules.</li>
    </ol>
    <SourceLinks ids={["ai-chatgpt-age", "ai-family-link-web"]} sources={sources} />
  </section>;
}

export function AiAppsCompared({ today, initialAge = null, used = [] }: { today: string; initialAge?: AgeId | null; used?: readonly string[] }) {
  const [chosen, setAge] = useState<AgeId | null>(null);
  const age = chosen ?? initialAge;
  const group = useId();
  const root = useRef<HTMLDivElement>(null);
  const allowed = age && allowedAt(age);
  const tooYoung = allowed?.length === 0;
  // The note beside the apps says the same, unless it's inside the closed list.
  const fromMap = initialAge !== null && !chosen && (tooYoung || used.length === 0);
  const shown = firstMatching(apps, ({ id }) => used.includes(id));
  const mapNote = used.length > 0 && <p className="no-print">The apps on your household map come first. We read the map saved in this browser. This page doesn’t send it anywhere.</p>;
  const cards = <>
    {shown.map((app) => <details key={app.id} className={styles.card}>
      <summary>
        <h3>{app.name}</h3>
        <span className={styles.maker}>{app.maker !== app.name && `From ${app.maker}. `}For ages {app.minAge} and over.</span>
        {used.includes(app.id) && <span className="no-print"><strong className={styles.status}>On your household map</strong></span>}
        {allowed && !allowed.includes(app)
          ? <span className={styles.under}>{app.name} isn’t allowed at the age you chose.</span>
          : <span className={styles.chips}>
            {([["Link a parent", app.link], ["Limit it", app.limit], ["Alerts", app.alert]] as const).map(([label, { status, short }]) =>
              <span key={label}>{label}: <strong className={styles.status} data-status={status}>{short ?? STATUS_LABELS[status]}</strong></span>)}
          </span>}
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
  </>;

  return <div ref={root} className={styles.guide}>
    <CheckedOn checkedOn={checkedOn} today={today} />

    <fieldset className={`kw-glass ${styles.picker} no-print`} aria-describedby={fromMap ? `${group}-map` : undefined}>
      <legend>How old is your child?</legend>
      <div className={styles.options}>{AGES.map(({ id, label }) => <label key={id} className={styles.option}>
        <input type="radio" name={group} checked={age === id} onChange={() => setAge(id)} onClick={() => setAge(id)} /><span>{label}</span>
      </label>)}</div>
    </fieldset>
    {fromMap && <p id={`${group}-map`} className="no-print">We read the map saved in this browser. This page doesn’t send it anywhere.</p>}
    <p className={styles.printed}>{age && <>How old is your child? <strong>{AGES.find(({ id }) => id === age)!.label}</strong><br /></>}The apps: {names(apps)}.</p>
    <p role="status" className={styles.summary}>{age && ageSummary(age)}</p>

    {tooYoung
      ? <><TooYoung /><details className={styles.more}><summary>Show the eight apps anyway</summary>{mapNote}{cards}</details></>
      : <>
        <h2>The apps</h2>
        <p>No app here shows a parent everything. Asking your child to show you how they use it will usually tell you more.</p>
        {mapNote}
        {cards}
      </>}

    <h2>About the ratings</h2>
    <p>The risk ratings are Common Sense Media’s, not ours. They come from its own tests. It’s a US organisation, so what it tested may differ from the UK version, and an app may have changed since. We show the date so you can judge how current each one is.</p>
    <SourceLinks ids={["ai-common-sense"]} sources={sources} label="Where the ratings come from" />

    <h2>Not in this list</h2>
    <p>We couldn’t read Perplexity’s own terms when we checked, so we’ve left it out. There are many other AI apps, including ones made to feel like a friend or partner. Our guide to <Link href="/guides/ai-companions" prefetch={false}>AI companions</Link> covers those.</p>

    {!tooYoung && <>
      <h2>Three things to do this week</h2>
      <ol>
        <li>Ask your child which AI apps they use, and what for. Many apps have AI built in, so ask about Snapchat, Instagram and school tools too.</li>
        <li>Pick the one they use most and set up its controls together, using the link in its details.</li>
        <li>Agree what stays out of any AI chat: full names, addresses, school, photos and passwords.</li>
      </ol>
    </>}
    {!tooYoung && <p className={styles.summary}>Next: <Link href="/guides/ai-chatbots" prefetch={false}>agree your family’s rules for AI</Link>.</p>}
    <p>If a chat has worried you or your child, <a href="/emergency">see who can help now</a>.</p>
    <div className={`${styles.actions} no-print`}>
      <button type="button" className="button button-secondary" style={memberButton} data-kw-print onClick={() => printOpen(root.current)}>Print this comparison</button>
    </div>
  </div>;
}

const CHOICE_FOR: Partial<Record<AgeBand, AgeId>> = { "5-10": "under-13", "11-12": "under-13", "13-14": "13-15" };

/** Only when every child fits one choice. 15 to 16 and 17 to 18 don't match a choice, and a band past its check may be out of date. */
export function ageFromMap({ bands }: Pick<ChildrenUse, "bands">, today: string): AgeId | null {
  const choices = new Set(bands.map(({ band, checkOn }) => checkOn > today ? CHOICE_FOR[band] : undefined));
  return choices.size === 1 ? [...choices][0] ?? null : null;
}

export default function AiAppsForFamily({ today, baseSchema }: { today: string; baseSchema: MemberSchema }) {
  const { use } = useChildrenUse(baseSchema);
  return <AiAppsCompared today={today} initialAge={use && ageFromMap(use, today)} used={use?.ai.filter((id) => apps.some((app) => app.id === id))} />;
}
