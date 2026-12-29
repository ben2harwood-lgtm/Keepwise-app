"use client";

import React, { Children, cloneElement, isValidElement, useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from "react";
import { validDay } from "../../../contracts/primitives";
import { CalendarReminderButton } from "../../calendar-reminders/ui/button";
import { longDay } from "../logic/days";
import { makeContact, MAX_REF, refProblem, type CheckIn, type Contact } from "../logic/shared";
import { BULLYING_HELP } from "../../../lib/safety/picture-help";
import { APPROVED, CHECK_IN_TITLES, NEW, REF_WORDS } from "../words";
import { BULLYING } from "../words-bullying";
import { PICTURE } from "../words-picture";
import { HOME_LINES, SHARED } from "../words-shared";
import styles from "./path.module.css";

/** What a step is given. It starts again from scratch whenever another copy of the record replaces what the page shows. */
export type Part<R> = {
  record: R; change: (next: Partial<R>) => void; today: string; typing: (id: string, unsaved: boolean) => void;
  /** What is half-typed in each contact form, so an answer that hides the form never loses it. */
  drafts: Map<string, Draft>;
  /** A different person has been chosen, and the adult hasn't said yet what that means for this plan. */
  asking?: {
    same: () => void; cancel: () => void;
    /** Null when there is no room for another plan. */
    fresh: (() => void) | null;
    /** Plans already here for the kind of person just chosen. */
    theirs: { name: string; open: () => void }[];
  } | null;
  /** Starts another plan with these answers in it. Null when there is no room for one. */
  another?: ((first: Partial<R>) => void) | null;
};
export type Draft = { on: string | null; ref: string; editing: boolean };

/** Never 159: the phone in their hand may be the one the scammer controls, so that is a number to read and dial. */
const NUMBER = /\b(999|101|111|116 123|0\d(?: ?\d){6,9})\b/;

/**
 * Turns every phone number in the words into a link that dials it. The words themselves never change. A number the reader
 * is told not to use ("instead of 101") stays plain text.
 */
export function numbers(node: ReactNode): ReactNode {
  return Children.map(node, (child) => {
    if (typeof child === "string") {
      return child.split(NUMBER).map((part, index, parts) => index % 2 && !parts[index - 1].endsWith("instead of ")
        ? <a key={index} className={styles.tel} href={`tel:${part.replace(/ /g, "")}`}>{part}</a> : part);
    }
    if (!isValidElement(child) || child.type !== "strong") return child;
    const strong = child as ReactElement<{ children?: ReactNode }>;
    return cloneElement(strong, undefined, numbers(strong.props.children));
  });
}

/** A paragraph whose phone numbers can be tapped. Use it for every paragraph in the paths. */
export function P({ children, ...rest }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p {...rest}>{numbers(children)}</p>;
}

export function Choice<T extends string>({ legend, options, words, value, onChange }: {
  legend: string; options: readonly T[]; words: Record<T, string>; value: T | null; onChange: (value: T) => void;
}) {
  const name = useId();
  return <fieldset className={styles.choice}>
    <legend>{legend}</legend>
    {options.map((option) => <label key={option} className={styles.option}>
      <input type="radio" name={name} checked={value === option} onChange={() => onChange(option)} />
      <span>{words[option]}</span>
    </label>)}
  </fieldset>;
}

export function Tick({ checked, disabled, onChange, children }: {
  checked: boolean; disabled?: boolean; onChange: () => void; children: ReactNode;
}) {
  return <label className={styles.option}>
    <input type="checkbox" checked={checked} disabled={disabled} onChange={onChange} />
    <span>{children}</span>
  </label>;
}

/** A date and, where someone gives one, a reference. Saved values can be changed, so a mistyped one never sticks. */
export function ContactForm<C extends string>({ id, words, reference = true, min, max: latest, draft = id, part }: {
  /** Names what is half-typed here, so it is still there if the form goes and comes back. */
  draft?: string;
  id: C; words: { save: string; saved: string }; reference?: boolean;
  /** The day of the contact this one follows, so its dates can't run backwards. */
  min?: string;
  /** The day of the contact that followed this one. */
  max?: string; part: Part<{ contacts: Partial<Record<C, Contact>> }>;
}) {
  const { record, change, today, typing, drafts } = part;
  const saved: Contact | undefined = record.contacts[id];
  const [before] = useState(() => drafts.get(draft));
  const [editing, setEditing] = useState(before?.editing ?? false);
  // Today is only known in the browser, so the field follows it until the adult picks a date.
  const [picked, setOn] = useState<string | null>(before ? before.on : saved?.on ?? null);
  const on = picked ?? today;
  const [ref, setRef] = useState(before?.ref ?? saved?.ref ?? "");
  const [error, setError] = useState("");
  const errorId = useId();
  const max = latest && latest < today ? latest : today;
  const last = max === today ? "today" : longDay(max);
  const dateInput = useRef<HTMLInputElement>(null);
  const refInput = useRef<HTMLInputElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef(false);
  useEffect(() => {
    if (moveFocus.current) { moveFocus.current = false; editButton.current?.focus(); }
  }, [saved]);
  const unsaved = (editing || !saved) && (ref.trim() !== (saved?.ref ?? "") || (picked ?? saved?.on) !== saved?.on);
  useEffect(() => {
    typing(id, unsaved);
    return () => typing(id, false);
  }, [id, unsaved, typing]);

  useEffect(() => {
    if (unsaved) drafts.set(draft, { on: picked, ref, editing }); else drafts.delete(draft);
  }, [draft, drafts, unsaved, picked, ref, editing]);

  if (saved && !editing) return <div className={styles.saved}>
    <P><strong>{words.saved}</strong> {longDay(saved.on)}
      {reference && <><br />{saved.ref ? <>Reference: <span className={styles.ref}>{saved.ref}</span></> : "No reference yet"}</>}</P>
    <button ref={editButton} type="button" className="button button-secondary" onClick={() => { setOn(saved.on); setRef(saved.ref); setEditing(true); }}>
      Change<span className="visually-hidden"> · {words.saved}</span>
    </button>
  </div>;

  return <form className={styles.contact} noValidate onSubmit={(event) => {
    event.preventDefault();
    const problem = refProblem(ref);
    const contact = makeContact(on, ref, max, min);
    if (!contact) {
      (problem ? refInput : dateInput).current?.focus();
      setError(problem ? REF_WORDS[problem] : min ? `Choose a date from ${longDay(min)} to ${last}.` : `Choose ${last} or an earlier date.`);
      return;
    }
    setError("");
    setEditing(false);
    moveFocus.current = true;
    change({ contacts: { ...record.contacts, [id]: contact } });
  }}>
    <label>Date
      <input ref={dateInput} type="date" value={on} max={max} min={min} onChange={(event) => setOn(event.target.value)}
        aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined} />
    </label>
    {reference && <label>Reference number, if you have one
      <input ref={refInput} type="text" value={ref} maxLength={MAX_REF} autoComplete="off" autoCapitalize="characters" spellCheck={false}
        onChange={(event) => setRef(event.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined} />
    </label>}
    <button className="button button-primary">{saved ? "Save the change" : words.save}</button>
    {(reference || unsaved) && <P className={styles.hint}>{reference && NEW.dontWrite}{unsaved && <> <strong>{NEW.notYet}</strong></>}</P>}
    <P id={errorId} role="alert" className={styles.error}>{error}</P>
  </form>;
}

/**
 * Passes on only a date it can use. While it is being changed, or if the new one can't be used, the saved date stays:
 * a deadline may be counted from it. Only the button takes it away.
 */
export function DateField({ label, value, max, min, onChange }: {
  label: string; value: string | null; max?: string; min: string; onChange: (value: string | null) => void;
}) {
  const [typed, setTyped] = useState(value ?? "");
  const [left, setLeft] = useState(false);
  const passedOn = useRef(value);
  const errorId = useId();
  const usable = (day: string) => validDay(day) && day >= min && (!max || day <= max);
  const wrong = left && typed !== "" && !usable(typed);
  const kept = value !== null && typed !== value;
  function pass(day: string | null) { passedOn.current = day; onChange(day); }
  useEffect(() => {
    if (value !== passedOn.current) { passedOn.current = value; setTyped(value ?? ""); }
  }, [value]);
  // A date refused earlier counts as soon as an earlier call date makes it possible.
  useEffect(() => {
    if (typed !== value && usable(typed)) pass(typed);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a moved limit should do this
  }, [min, max]);
  return <div className={styles.date}>
    <label>{label}
      <input type="date" value={typed} max={max} min={min} aria-invalid={wrong || undefined} aria-describedby={errorId}
        onBlur={() => setLeft(true)} onChange={(event) => {
          setTyped(event.target.value);
          if (usable(event.target.value)) pass(event.target.value);
        }} />
    </label>
    <P id={errorId} role="alert" className={styles.error}>
      {wrong && (max ? `Choose a date from ${longDay(min)} to today.` : `Choose ${longDay(min)} or later.`)}
      {left && kept && ` Your previous date, ${longDay(value)}, is still saved.`}
    </P>
    {value !== null && <button type="button" className="button button-secondary" onClick={() => { setTyped(""); setLeft(false); pass(null); }}>
      Remove this date<span className="visually-hidden"> · {label}</span>
    </button>}
  </div>;
}

export function Due({ label, on, context }: { label: string; on: string | null; context: string }) {
  if (!on) return null;
  return <div className={styles.due}>
    <P>{label}<br /><strong><time dateTime={on}>{longDay(on)}</time></strong></P>
    <P className={styles.hint}>{NEW.calendar}</P>
    <CalendarReminderButton date={on} context={context} />
  </div>;
}

/** One check-in now and others later. A later one can't be ticked before its day. */
export function CheckIns<T extends CheckIn>({ ids, words, dateFor, ticked, today, onToggle }: {
  ids: readonly T[]; words: Record<T, string>; dateFor: (id: T) => string | null; ticked: readonly CheckIn[]; today: string; onToggle: (id: T) => void;
}) {
  const days = ids.map((id) => {
    const on = dateFor(id);
    const later = id !== "today";
    const done = ticked.includes(id);
    return <div key={id} className={styles.checkIn}>
      <Tick checked={done} disabled={later && (!on || today < on) && !done} onChange={() => onToggle(id)}>
        <strong>{CHECK_IN_TITLES[id]}{on && later && <> · {longDay(on)}</>}</strong><br />{words[id]}
      </Tick>
      {later && !done && <CalendarReminderButton date={on} context={CHECK_IN_TITLES[id]} />}
    </div>;
  });
  return <>{ids.some((id) => id !== "today" && dateFor(id) && !ticked.includes(id)) && <P className={styles.hint}>{NEW.calendar}</P>}{days}</>;
}

function Call({ number }: { number: "999" | "101" }) {
  return <P><a className="button button-primary" href={`tel:${number}`}>Call {number}</a></P>;
}

/** The one place that offers a police call: when to ring 999, then everything else, each beside its own button. */
export function Police({ first = SHARED.police999, ni = true, children }: { first?: string; ni?: boolean; children: ReactNode }) {
  return <>
    <P className={styles.lead}>{first}</P>
    <Call number="999" />
    {/* Before the first 101, unless the step has already said it. */}
    {ni && <P>{SHARED.ni101}</P>}
    {children}
    <Call number="101" />
  </>;
}

/** The emergency page's own line, so the two can't drift apart. */
export function DontPay({ line }: { line: string }) {
  return <P className={styles.warning}>{line} <a href="/emergency#child-threatened">{BULLYING_HELP.BLACKMAIL.link}</a></P>;
}

/** Beside the question about who it happened to, once another person has been chosen. */
export function OtherPerson({ asking }: Pick<Part<unknown>, "asking">) {
  if (!asking) return null;
  return <div className={`${styles.warning} ${styles.ask}`} role="status">
    <P>{NEW.otherPerson}</P>
    {asking.theirs.map(({ name, open }) => <button key={name} type="button" className="button button-secondary" onClick={open}>Open {name}</button>)}
    {asking.fresh ? <button type="button" className="button button-primary" onClick={asking.fresh}>{NEW.newPlan}</button> : <P>{NEW.noRoom}</P>}
    <button type="button" className="button button-secondary" onClick={asking.same}>{NEW.samePerson}</button>
    <button type="button" className="button button-secondary" onClick={asking.cancel}>{NEW.cancel}</button>
  </div>;
}

/** Calls made before something new was reported. A wrong tap can move one here, so the newest can be put back. */
export function Earlier({ calls, onSame, bank = false }: { calls: readonly Contact[]; onSame: (() => void) | false; bank?: boolean }) {
  if (!calls.length) return null;
  return <>
    {calls.map((call, index) => <P key={index}>You also called the {bank ? "bank" : "police"} on {longDay(call.on)}.{call.ref && <> Reference: <span className={styles.ref}>{call.ref}</span></>}</P>)}
    {onSame && <>
      <P>Tell them about anything new.</P>
      <P><button type="button" className="button button-secondary" onClick={onSame}>My last call already covered this</button></P>
    </>}
  </>;
}

/** A child who may hurt themselves comes before every question, so this stays on show whichever step is open. */
export function Hurting() {
  return <div className={`${styles.warning} ${styles.stack}`}>
    <P><strong>{BULLYING.hurting}</strong></P>
    <P><strong>{APPROVED.lifeAtRisk}</strong></P>
    <P>{APPROVED.crisis}</P>
  </div>;
}

/** Straight to the blackmail help, never by way of a question. */
export function Threats() {
  return <>{SHARED.threats} <a href="/emergency#child-threatened">{SHARED.threatsLink}</a></>;
}

/** Could someone close be watching? Always before the first thing they'd change, and again beside the bank. */
export function Watched() {
  return <>
    <P><strong>{SHARED.watched}</strong> {NEW.theirDevice}</P>
    <details className={styles.more}>
      <summary>Who to call</summary>
      <P>{NEW.homeLines} {SHARED.hours}</P>
      <ul className={styles.list}>{HOME_LINES.map(([who, number, hours]) => <li key={number}>{numbers(`${who}: ${number}${hours && ` (${hours})`}`)}</li>)}</ul>
      <P>{SHARED.under19}</P>
    </details>
  </>;
}

/** Who to tell at school. Staff first, then a child who may be unsafe, and only then the everyday route. */
export function SchoolHelp({ sexual = false }: { sexual?: boolean }) {
  return <>
    <P>{SHARED.ni101}</P>
    <P className={styles.warning}>{sexual ? SHARED.staffPicture : SHARED.staff}</P>
    <P>{SHARED.frightened}</P>
    <h4>If a child may be unsafe</h4>
    <P>{SHARED.policeFirst}</P>
    <P>{SHARED.otherWorry}</P>
    <P>{SHARED.tellLead}</P>
    <P>{SHARED.schoolTells}</P>
    <P>{SHARED.night}</P>
    <h4>If nobody is at risk</h4>
    <P>{SHARED.askChild}{!sexual && ` ${BULLYING.teacher}`}</P>
    <P>{BULLYING.childSaysNo}{sexual && ` ${PICTURE.sayNo}`}</P>
    <P>{SHARED.closed}</P>
    {sexual && <P><strong>{PICTURE.noSend}</strong></P>}
  </>;
}

/** Report Harmful Content, in the words the family worries page and the guides use. */
export function Harmful({ first }: { first: string }) {
  return <>
    <P>{first} {SHARED.harmful} <Outside href="https://reportharmfulcontent.com/">Report Harmful Content</Outside></P>
    <P>{SHARED.harmfulAge}</P>
    <P>{SHARED.harmfulElse}</P>
  </>;
}

/** For a scam nobody in the police lines above it covers. Scotland's scams go to Police Scotland, wherever the adult lives. */
export function ReportFraud() {
  return <>If you live outside Scotland and the scam happened outside Scotland, and none of the police warnings above applies, use <Outside href="https://www.reportfraud.police.uk/">Report Fraud</Outside>{numbers(" online or call 0300 123 2040.")}</>;
}

export function Outside({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
}
