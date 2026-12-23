"use client";

import React, { Children, cloneElement, isValidElement, useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from "react";
import { validDay } from "../../../contracts/primitives";
import { CalendarReminderButton } from "../../calendar-reminders/ui/button";
import { longDay } from "../logic/days";
import { makeContact, MAX_REF, refProblem, type CheckIn, type Contact } from "../logic/shared";
import { CHECK_IN_TITLES, NEW, REF_WORDS } from "../words";
import styles from "./path.module.css";

/** What a step is given. `copy` counts the times another copy of the record has replaced what the page shows. */
export type Part<R> = {
  record: R; change: (next: Partial<R>) => void; today: string; typing: (id: string, unsaved: boolean) => void; copy: number;
};

const NUMBER = /\b(999|101|111|159|116 123|0\d(?: ?\d){8,9})\b/;

/** Turns every phone number in the words into a link that dials it. The words themselves never change. */
export function numbers(node: ReactNode): ReactNode {
  return Children.map(node, (child) => {
    if (typeof child === "string") {
      return child.split(NUMBER).map((part, index) => index % 2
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
export function ContactForm<C extends string>({ id, words, reference = true, part }: {
  id: C; words: { save: string; saved: string }; reference?: boolean; part: Part<{ contacts: Partial<Record<C, Contact>> }>;
}) {
  const { record, change, today, typing } = part;
  const saved: Contact | undefined = record.contacts[id];
  const [editing, setEditing] = useState(false);
  // Today is only known in the browser, so the field follows it until the adult picks a date.
  const [picked, setOn] = useState<string | null>(saved?.on ?? null);
  const on = picked ?? today;
  const [ref, setRef] = useState(saved?.ref ?? "");
  const [error, setError] = useState("");
  const errorId = useId();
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
    const contact = makeContact(on, ref, today);
    if (!contact) {
      (problem ? refInput : dateInput).current?.focus();
      setError(problem ? REF_WORDS[problem] : "Choose today or an earlier date.");
      return;
    }
    setError("");
    setEditing(false);
    moveFocus.current = true;
    change({ contacts: { ...record.contacts, [id]: contact } });
  }}>
    <label>Date
      <input ref={dateInput} type="date" value={on} max={today} onChange={(event) => setOn(event.target.value)}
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

/** Keeps what is typed, even a half-typed year, and only passes on a date it can use. */
export function DateField({ label, value, max, min, onChange }: {
  label: string; value: string | null; max?: string; min: string; onChange: (value: string | null) => void;
}) {
  const [typed, setTyped] = useState(value ?? "");
  const [left, setLeft] = useState(false);
  const passedOn = useRef(value);
  const errorId = useId();
  const usable = (day: string) => validDay(day) && day >= min && (!max || day <= max);
  const wrong = left && typed !== "" && !usable(typed);
  useEffect(() => {
    if (value !== passedOn.current) { passedOn.current = value; setTyped(value ?? ""); }
  }, [value]);
  // A date refused earlier counts as soon as an earlier call date makes it possible.
  useEffect(() => {
    if (value === null && usable(typed)) { passedOn.current = typed; onChange(typed); }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a moved limit should do this
  }, [min, max]);
  return <div className={styles.date}>
    <label>{label}
      <input type="date" value={typed} max={max} min={min} aria-invalid={wrong || undefined} aria-describedby={wrong ? errorId : undefined}
        onBlur={() => setLeft(true)} onChange={(event) => {
          const day = event.target.value;
          setTyped(day);
          passedOn.current = usable(day) ? day : null;
          onChange(passedOn.current);
        }} />
    </label>
    <P id={errorId} role="alert" className={styles.error}>
      {wrong && (max ? `Choose a date from ${longDay(min)} to today.` : `Choose ${longDay(min)} or later.`)}
    </P>
  </div>;
}

export function Due({ label, on, context }: { label: string; on: string | null; context: string }) {
  if (!on) return null;
  return <div className={styles.due}>
    <P>{label}<br /><strong><time dateTime={on}>{longDay(on)}</time></strong></P>
    <CalendarReminderButton date={on} context={context} />
  </div>;
}

/** One check-in now and others later. A later one can't be ticked before its day. */
export function CheckIns<T extends CheckIn>({ ids, words, dateFor, ticked, today, onToggle }: {
  ids: readonly T[]; words: Record<T, string>; dateFor: (id: T) => string | null; ticked: readonly CheckIn[]; today: string; onToggle: (id: T) => void;
}) {
  return ids.map((id) => {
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
}

export function Call({ number }: { number: "101" | "159" }) {
  return <P><a className="button button-primary" href={`tel:${number}`}>Call {number}</a></P>;
}

export function Outside({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
}
