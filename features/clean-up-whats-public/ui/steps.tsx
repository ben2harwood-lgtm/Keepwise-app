"use client";

import React, { useId, useRef, useState } from "react";
import { formatDay } from "../../../lib/first-phone/assemble";
import { memberButton, memberInput } from "../../../lib/member/ui";
import { CheckedOn, SourceLinks, printOpen } from "../../_kit/checked";
import styles from "../../_kit/fact-guide.module.css";
import { CalendarReminderButton } from "../../calendar-reminders/ui/button";
import { LETTERS, SEARCHES, checkedOn, oneMonthAfter, routes, sources, type LetterId } from "../routes";
import own from "./steps.module.css";

function Letter({ id }: { id: LetterId }) {
  const { title, text } = LETTERS[id];
  const [message, setMessage] = useState("");
  const body = useRef<HTMLPreElement>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Copied. Fill in the parts in square brackets before you send it.");
    } catch {
      if (body.current) window.getSelection()?.selectAllChildren(body.current);
      setMessage("Your browser didn’t allow copying, so we’ve selected the text for you to copy.");
    }
  }

  return <section className={own.letter} aria-label={title}>
    <h4>{title}</h4>
    <pre ref={body}>{text}</pre>
    <button type="button" className="button button-secondary no-print" style={memberButton} onClick={copy}>Copy this message</button>
    <p role="status" className="no-print">{message}</p>
  </section>;
}

export default function CleanUp({ today, initialFound = [], initialSent = "" }: { today: string; initialFound?: string[]; initialSent?: string }) {
  const [searched, setSearched] = useState<string[]>([]);
  const [found, setFound] = useState<string[]>(initialFound);
  const [sent, setSent] = useState(initialSent);
  const group = useId();
  const root = useRef<HTMLDivElement>(null);
  const flip = (list: string[], id: string) => list.includes(id) ? list.filter((entry) => entry !== id) : [...list, id];
  const chosen = routes.filter(({ id }) => found.includes(id));
  const due = sent && sent <= today ? oneMonthAfter(sent) : null;

  return <div ref={root} className={styles.guide}>
    <p className={styles.note}>There’s nowhere here to type a name or anything you find. Your ticks and date aren’t sent or saved, and they clear when you leave this page.</p>
    <p className={styles.urgent}>Is it a nude or sexual picture or video, or is someone threatening you or your child? Don’t search for it. <a href="/emergency">See who can help now</a>. Never screenshot, save or forward a nude or sexual image or video of anyone under 18, even as evidence.</p>
    <div className={styles.urgent}>
      <p><strong>Are you keeping your address or whereabouts from someone who has hurt or frightened you?</strong> In immediate danger, call 999. Otherwise, get advice before you ask anyone to remove anything. A request can show them you’ve been looking, and a reply could give away your details. If they may be able to see this device or your accounts, use a different one.</p>
      <p><a href={sources["pub-domestic-abuse"].href} rel="noreferrer">Domestic abuse: how to get help</a> lists helplines for England, Scotland and Northern Ireland. In Wales, use the <a href={sources["pub-live-fear-free"].href} rel="noreferrer">Live Fear Free helpline’s own page</a> instead.</p>
    </div>
    <CheckedOn checkedOn={checkedOn} today={today} />

    <h2>1. Search for your family</h2>
    <p>Use a private window, so the searches aren’t kept in this device’s history. The search engine still gets what you type, so don’t put your child’s full name, school and address in the same search.</p>
    <p>These ticks clear when you leave this page. If you’ll be coming back to it, print it or write down where you got to. Keep that somewhere private. If someone you’re worried about could find it, don’t print it.</p>
    <fieldset className={`kw-glass ${styles.picker}`}>
      <legend>Tick each one as you go</legend>
      <div className={own.searches}>{SEARCHES.map(({ id, text, example }) => <label key={id} className={styles.option}>
        <input type="checkbox" checked={searched.includes(id)} onChange={() => setSearched((list) => flip(list, id))} />
        <span>{text}{example && <span className={own.example}>For example: {example}</span>}</span>
      </label>)}</div>
    </fieldset>
    <p>Look at the pictures tab as well as the main results. Don’t upload a photo of your child to a picture search or face search site, because that hands them another copy.</p>
    <p>If your child is old enough, do this with them. It’s their information, and they’ll know which usernames to try.</p>

    <h2>2. Choose what you found</h2>
    <fieldset className={`kw-glass ${styles.picker} no-print`}>
      <legend>What would you like taken down?</legend>
      <div className={`${styles.options} ${styles.wide}`}>{routes.map(({ id, label }) => <label key={id} className={styles.option}>
        <input type="checkbox" checked={found.includes(id)} onChange={() => setFound((list) => flip(list, id))} /><span>{label}</span>
      </label>)}</div>
    </fieldset>
    <p role="status" className={chosen.length ? undefined : "no-print"}>{chosen.length ? `${chosen.length === 1 ? "The steps are" : `Steps for ${chosen.length} things are`} below.` : "Found nothing you mind? Then you’re done. Look again in six months or so."}</p>

    {chosen.map((route) => <article key={route.id} className={styles.card}>
      <h3>{route.title}</h3>
      <ol>{route.steps.map(({ text, source }) => <li key={text}>{text}{source && <> <a href={sources[source].href} rel="noreferrer">{sources[source].label}</a></>}</li>)}</ol>
      {route.letter && <Letter id={route.letter} />}
      {route.limits.map((text) => <p key={text}>{text}</p>)}
      <SourceLinks ids={route.sources} sources={sources} />
    </article>)}

    <h3>Whose choice is it?</h3>
    <p>These rights belong to your child, even when you’re the one asking. You can ask for them if they’re too young to understand, if they want you to, or if it’s clearly best for them. In Scotland, a child aged 12 or over is usually thought old enough to decide for themselves. In England, Wales and Northern Ireland, there’s no set age. It depends on how much your child understands. Whatever their age, talk to them first.</p>
    <SourceLinks ids={["pub-ico-erasure", "pub-ico-children-rights"]} sources={sources} />

    <h2>3. Stop it coming back</h2>
    <ul>
      <li>Set your own accounts to friends only, and check old profile and cover photos. Those are often public.</li>
      <li>Tell the school and clubs your photo choices at the start of each year.</li>
      <li>Ask your child before you post about them.</li>
    </ul>
    <h2>4. Keep a note, and set a reminder</h2>
    <p>Write down the web address, who you asked and the date. Keep it somewhere private.</p>
    <p>If you asked a company to delete information, it normally has one calendar month to answer. It can take up to two more months if the request is complicated, but it has to tell you. If it asks for proof of who you are, the month starts once it has that.</p>
    <Letter id="chase" />
    <p>If a company still doesn’t answer, or you disagree with its reason, you can complain to it. After that, you can complain to the Information Commissioner’s Office for free.</p>
    <div className={`${styles.actions} no-print`}>
      <button type="button" className="button button-secondary" style={memberButton} data-kw-print onClick={() => printOpen(root.current)}>Print these steps</button>
    </div>
    <h3>Last step: your reminder</h3>
    <p>If you asked a company to delete something, put in the date you sent it and add the reminder to your calendar before you leave. This page won’t remember it. Set an alert on it if you want one.</p>
    <p>If someone you’re worried about can see your calendar, keep the date somewhere private instead.</p>
    <div className={own.date}>
      <label htmlFor={`${group}-sent`}>When did you send your request?</label>
      <input id={`${group}-sent`} type="date" max={today} value={sent} style={memberInput} onChange={(event) => setSent(event.target.value)} />
    </div>
    <div role="status">{due && <p className={styles.summary}>They should answer by about <time dateTime={due}>{formatDay(due)}</time>.</p>}</div>
    {due && <CalendarReminderButton date={due} kind="recheck" className="button button-primary" style={memberButton} />}
  </div>;
}
