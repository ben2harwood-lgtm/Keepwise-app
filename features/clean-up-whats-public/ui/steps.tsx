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
      setMessage("Copied. Fill in the parts in square brackets that apply to you, and delete the rest, before you send it.");
    } catch {
      if (body.current) window.getSelection()?.selectAllChildren(body.current);
      setMessage("We couldn’t copy the message. Select and copy the text yourself, then check it before you send it.");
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
    <p className={styles.urgent}>If anyone is in immediate danger or someone is threatening violence, call 999 now. If there’s a threat, or a nude or sexual picture or video, don’t search for it. <a href="/emergency">See Emergency help</a>. Never screenshot, save or forward a nude or sexual image or video of anyone under 18, even as evidence.</p>
    <div className={styles.urgent}>
      <p><strong>Are you keeping your address or whereabouts from someone who has hurt or frightened you?</strong> In immediate danger, call 999. Otherwise, get advice before you search, sign in, change a setting or contact anyone. Any of these can show them what you’re doing, and a reply could give away your details. Use a device and accounts they can’t check.</p>
      <p><a href={sources["pub-domestic-abuse"].href} rel="noreferrer">Domestic abuse: how to get help</a> lists helplines for England, Scotland and Northern Ireland. In Wales, use the <a href={sources["pub-live-fear-free"].href} rel="noreferrer">Live Fear Free helpline’s own page</a> instead.</p>
    </div>
    <p className={styles.note}>There’s nowhere here to type a name or anything you find. Your ticks and date aren’t sent or saved. Close this tab when you’ve finished, because going back to it can bring them up again.</p>
    <CheckedOn checkedOn={checkedOn} today={today} />

    <h2>1. Search for your family</h2>
    <p>Use a private window if you can. It can keep searches out of this browser’s usual history once you close every private window. It won’t hide them from monitoring software, the search provider or someone watching the device. Don’t put your child’s full name, school and address in the same search.</p>
    <p>These ticks aren’t saved. If someone you’re worried about could find a printed copy, don’t print this page or leave written notes where they could see them. Otherwise, if you’ll be coming back to this page, print it or write down where you got to. Keep that somewhere private.</p>
    <fieldset className={`kw-glass ${styles.picker}`}>
      <legend>Tick each one as you go</legend>
      <div className={own.searches}>{SEARCHES.map(({ id, text, example }) => <label key={id} className={styles.option}>
        <input type="checkbox" checked={searched.includes(id)} onChange={() => setSearched((list) => flip(list, id))} />
        <span>{text}{example && <span className={own.example}>For example: {example}</span>}</span>
      </label>)}</div>
    </fieldset>
    <p>Look at the pictures tab as well as the main results. If you come across a nude or sexual picture or video, stop searching. Don’t open it or copy its address. Follow the first red box on this page. Don’t upload a photo of your child to a picture search or face search site, because that hands them another copy.</p>
    <p>If your child is old enough, choose the names and usernames to search for together. It’s their information. Look at the results yourself before you show them any.</p>

    <h2>2. Choose what you found</h2>
    <fieldset className={`kw-glass ${styles.picker} no-print`}>
      <legend>What would you like taken down?</legend>
      <div className={`${styles.options} ${styles.wide}`}>{routes.map(({ id, label }) => <label key={id} className={styles.option}>
        <input type="checkbox" checked={found.includes(id)} onChange={() => setFound((list) => flip(list, id))} /><span>{label}</span>
      </label>)}</div>
    </fieldset>
    <p role="status" className={chosen.length ? undefined : "no-print"}>{chosen.length ? `${chosen.length === 1 ? "The steps are" : `Steps for ${chosen.length} things are`} below.` : "Found nothing you mind? Then you’re done. Look again in six months or so."}</p>

    <h3>Whose choice is it?</h3>
    <p>If it’s about you, these rights are yours. If it’s about your child, they belong to your child, even when you’re the one asking. If you have parental responsibility, you can usually ask for them if they’re too young to understand, if they want you to, or if it’s clearly best for them. In Scotland, a child aged 12 or over is usually thought old enough to decide for themselves. In England, Wales and Northern Ireland, there’s no set age. It depends on how much your child understands. Whatever their age, talk to them first if you can. Don’t ask for anyone else’s account or information to be removed without their permission.</p>
    <SourceLinks ids={["pub-ico-erasure", "pub-ico-children-rights"]} sources={sources} />

    {chosen.length > 0 && <p className={styles.note}><strong>Before you contact anyone:</strong> could the person who posted it, or runs the page, put you or your child at risk? Asking them, or reporting the post, can show them that someone has complained. If you’re not sure, get advice first, from a device they can’t check.</p>}
    {chosen.map((route) => <article key={route.id} className={styles.card}>
      <h3>{route.title}</h3>
      <ol>{route.steps.map(({ text, source }) => <li key={text}>{text}{source && <> <a href={sources[source].href} rel="noreferrer">{sources[source].label}</a></>}</li>)}</ol>
      {route.letter && <Letter id={route.letter} />}
      {route.limits.map((text) => <p key={text}>{text}</p>)}
      <SourceLinks ids={route.sources} sources={sources} />
    </article>)}

    <h2>3. Stop it coming back</h2>
    <ul>
      <li>Choose the most private setting that suits you on your own accounts. Check who already follows you, and which old profile and cover photos anyone can see.</li>
      <li>Tell the school and clubs your photo choices at the start of each year.</li>
      <li>Ask your child before you post about them.</li>
    </ul>
    <h2>4. Keep a note, and set a reminder</h2>
    <p>Write down the web address, who you asked and the date. Keep it somewhere private.</p>
    <p>If you asked a company to delete information, it normally has one calendar month to answer, from the day it gets your request. It can take up to two more months if the request is complicated, but it has to tell you. If it asks for proof of who you are, the month starts once it has that.</p>
    <Letter id="chase" />
    <p>If a company still doesn’t answer, or you disagree with its reason, you can complain to it. After that, you can complain to the ICO, the UK’s data protection regulator, for free.</p>
    <p className="no-print">Only print this if nobody you’re worried about could find it, or see what the printer has printed.</p>
    <div className={`${styles.actions} no-print`}>
      <button type="button" className="button button-secondary" style={memberButton} data-kw-print onClick={() => printOpen(root.current)}>Print these steps</button>
    </div>
    <h3>Last step: your reminder</h3>
    <p>If someone you’re worried about can see your calendar, keep the date somewhere private instead.</p>
    <p>If you asked a company to delete something, put in the date it got your request, and add the reminder to your calendar before you leave. If it asked for proof of who you are, use the date it got that. This page doesn’t save the date. Set an alert on it if you want one.</p>
    <div className={own.date}>
      <label htmlFor={`${group}-sent`}>When did they get your request?</label>
      <input id={`${group}-sent`} type="date" max={today} value={sent} style={memberInput} onChange={(event) => setSent(event.target.value)} />
    </div>
    <div role="status">{due && <p className={styles.summary}>Check for an answer on <time dateTime={due}>{formatDay(due)}</time>. If that’s a weekend or a bank holiday, they have until the next working day. If they need longer, check they’ve explained why by then. Complex or multiple requests can take up to two extra months. Only send the reminder above once the right date has passed.</p>}</div>
    {due && due > today && <CalendarReminderButton date={due} kind="recheck" className="button button-primary" style={memberButton} />}
  </div>;
}
