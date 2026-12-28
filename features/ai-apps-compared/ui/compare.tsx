"use client";

import Link from "next/link";
import React, { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { formatDay } from "../../../lib/first-phone/assemble";
import { memberButton } from "../../../lib/member/ui";
import type { MemberSchema } from "../../../lib/member/types";
import { CheckedOn, NorthernIreland101, SourceLinks, printOpen } from "../../_kit/checked";
import { firstMatching, useChildrenUse, usualOrder } from "../../_kit/family-map";
import { MapChoice } from "../../_kit/map-choice";
import styles from "../../_kit/fact-guide.module.css";
import { AGES, STATUS_LABELS, allowedAt, apps, checkedOn, ratingUrl, sources, type AgeId, type AiApp, type Answer } from "../apps";

const names = (list: AiApp[]) => list.map(({ name }) => name).join(", ").replace(/, ([^,]+)$/, " and $1");

export function ageSummary(age: AgeId): string {
  const allowed = allowedAt(age);
  const rest = apps.filter((app) => !allowed.includes(app));
  if (!allowed.length) return "At this age, none of these apps allow your child to use a personal account in the UK. Their school may give them access to Gemini through a school account.";
  return `Your child is old enough for ${names(allowed)}${rest.length ? `, but not for ${names(rest)}` : ""}. ChatGPT and Grok also need a parent’s permission. For Copilot and Grok, a parent has to agree to the company’s terms too. In the UK, Gemini Apps don’t work on an account you supervise with Family Link. Being allowed doesn’t mean it’s right for your child.${allowed.some(({ id }) => id === "character-ai") ? " Character.AI says it’s ending access for under-18s, so don’t set it up now." : ""}`;
}

function Row({ label, answer }: { label: string; answer: Answer }) {
  return <div>
    <dt>{label}</dt>
    <dd><strong className={styles.status} data-status={answer.status}>{answer.short ?? STATUS_LABELS[answer.status]}</strong> {answer.text}</dd>
  </div>;
}

const LINK_CARE = "Before you link or unlink an account, check who’s already linked. A change can show another adult what you’re doing. If that could put anyone at risk, get advice first, from a device they can’t check.";

/** Under 13 the useful answer is what to do instead, not eight cards that all say no. No prefetch, which would tell the server the age chosen. */
function TooYoung() {
  return <section className={styles.card} aria-label="What to do instead">
    <h2>What to do instead</h2>
    <p>These are the companies’ own rules. Please don’t set up an account with an older birthday, because that can switch off the settings made for children.</p>
    <ol>
      <li><strong>Ask it for them.</strong> If they’re curious, ask the question yourself, out of their sight. Leave out their name, school and photos. Your account is set up for an adult, so it can show things that aren’t right for a child. Show them only an answer you’ve already read and checked. Sign out afterwards.</li>
      <li><strong>Check what they already have.</strong> Some apps have AI built in, such as Snapchat, Instagram and WhatsApp. Snapchat, Instagram and WhatsApp are for 13 and over. The exception is a special parent-managed WhatsApp account, where WhatsApp offers it. Ask your child which ones they use. If a message might have a nude or sexual picture or video of anyone under 18, don’t ask your child to open it or show you. They can tell you what happened. Don’t open, save, screenshot, copy, download or forward a nude or sexual image or video of an under-18, and don’t ask a child to show or resend it. If you already have it, in a message or on your device, ask the police straight away what to do with it, and don’t keep it longer than they tell you to. You can report without collecting evidence first. Keep other messages if you can do that without risk. If anyone is in immediate danger or someone is threatening violence, call 999 now. For other worries, <a href="/emergency">see Emergency help</a>.</li>
      <li><strong>Make new apps need your OK.</strong> Follow our guide for an <Link href="/guides/first-iphone" prefetch={false}>iPhone</Link>, an <Link href="/guides/first-android" prefetch={false}>Android phone</Link> or an <Link href="/guides/tablets" prefetch={false}>iPad or Fire tablet</Link>. This won’t block AI websites, so check the web settings too. In Google Family Link, choose your child, then Controls, then Google Chrome and Web. Under Manage sites, add the website to Blocked sites. Then check it’s blocked on their device, and look for other browsers too.</li>
      <li><strong>Ask their school.</strong> It may use an AI tool made for schools, with its own rules.</li>
    </ol>
    <SourceLinks ids={["ai-chatgpt-age", "ai-family-link-web", "ai-whatsapp-managed", "ai-gemini-school"]} sources={sources} />
  </section>;
}

export function AiAppsCompared({ today, initialAge = null, onMap = [], mapUnread = false, initialShowMap = false }: { today: string; initialAge?: AgeId | null; onMap?: readonly string[]; mapUnread?: boolean; initialShowMap?: boolean }) {
  const [age, setAge] = useState<AgeId | null>(initialAge);
  const [showMap, setShowMap] = useState(initialShowMap);
  const used = showMap ? onMap : [];
  const group = useId();
  const root = useRef<HTMLDivElement>(null);
  const allowed = age && allowedAt(age);
  const tooYoung = allowed?.length === 0;
  const shown = firstMatching(apps, ({ id }) => used.includes(id));
  const list = <div className={styles.ordered}>
    {shown.map((app) => <details key={app.id} className={styles.card} style={usualOrder(apps.indexOf(app))}>
      <summary>
        <h3>{app.name}</h3>
        <span className={styles.maker}>{app.maker !== app.name && `From ${app.maker}. `}For ages {app.minAge} and over.</span>
        {used.includes(app.id) && <span className="no-print"><strong className={styles.status}>On your household map</strong></span>}
        {allowed && !allowed.includes(app)
          ? <span className={styles.under}>{app.name} isn’t allowed at this age.</span>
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
  </div>;
  const cards = <><p>{LINK_CARE}</p><MapChoice what="apps" shown={showMap} found={used.length > 0} unread={mapUnread} onChange={setShowMap} />{list}</>;

  return <div ref={root} className={styles.guide}>
    <CheckedOn checkedOn={checkedOn} today={today} />

    <fieldset className={`kw-glass ${styles.picker} no-print`}>
      <legend>How old is your child?</legend>
      <div className={styles.options}>{AGES.map(({ id, label }) => <label key={id} className={styles.option}>
        <input type="radio" name={group} checked={age === id} onChange={() => setAge(id)} onClick={() => setAge(id)} /><span>{label}</span>
      </label>)}</div>
    </fieldset>
    <p className={styles.printed}>{age && <>How old is your child? <strong>{AGES.find(({ id }) => id === age)!.label}</strong><br /></>}The apps: {names(apps)}.</p>
    <p role="status" className={styles.summary}>{age && ageSummary(age)}</p>

    {tooYoung
      ? <><TooYoung /><details className={styles.more}><summary>Show the eight apps anyway</summary>{cards}</details></>
      : <>
        <h2>The apps</h2>
        <p>No app here shows a parent everything. Asking your child to show you how they use it will usually tell you more.</p>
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
        <li>Pick the one they use most. If they’re too young for it, help them stop using it, without blaming them. If they’re old enough, look for its controls together in its details.</li>
        <li>Agree what stays out of any AI chat: full names, addresses, school, photos and passwords.</li>
      </ol>
    </>}
    {!tooYoung && <p className={styles.summary}>Next: <Link href="/guides/ai-chatbots" prefetch={false}>agree your family’s rules for AI</Link>.</p>}
    <p>Do you suspect online child sexual abuse or grooming? Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, or a serious crime is about to happen or has just happened. If it isn’t an emergency, call the police on 101 now.</p>
    <NorthernIreland101 />
    <p>If a chat has worried you or your child, <a href="/emergency">see who can help now</a>.</p>
    {age && <p className="no-print">“Print this comparison” shows the answer for {AGES.find(({ id }) => id === age)!.label.toLowerCase()} on paper. “Print without an age” clears your choice first.</p>}
    <div className={`${styles.actions} no-print`}>
      <button type="button" className="button button-secondary" style={memberButton} data-kw-print onClick={() => printOpen(root.current)}>Print this comparison</button>
      {age && <button type="button" className="button button-secondary" style={memberButton} data-kw-print onClick={() => { flushSync(() => setAge(null)); printOpen(root.current); }}>Print without an age</button>}
    </div>
  </div>;
}

export default function AiAppsForFamily({ today, baseSchema }: { today: string; baseSchema: MemberSchema }) {
  const { use, readError } = useChildrenUse(baseSchema);
  return <AiAppsCompared today={today} onMap={use?.ai.filter((id) => apps.some((app) => app.id === id))} mapUnread={readError} />;
}
