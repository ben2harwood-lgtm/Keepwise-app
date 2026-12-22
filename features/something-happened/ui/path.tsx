"use client";

import React, { useCallback, useEffect, useId, useReducer, useRef, useState, type ReactNode } from "react";
import { validDay } from "../../../contracts/primitives";
import { todayLocal } from "../../../lib/first-phone/progress";
import { CalendarReminderButton } from "../../calendar-reminders/ui/button";
import { longDay } from "../logic/days";
import {
  bankDate, checkInDate, complaintDate, lastBankDate, nextAction, ombudsmanDate, stepDone, STEPS, type StepId,
} from "../logic/path";
import {
  changed, CHECK_INS, emptyRecord, KEEP, makeContact, MAX_REF, NATIONS, OUTCOMES, PAYMENTS, PEOPLE, refProblem, SECURE, toggled,
  type ContactId, type PathRecord,
} from "../logic/record";
import {
  APPROVED, CONTACT_WORDS, NATION_WORDS, NEW, NEXT_WORDS, OUTCOME_WORDS, PAYMENT_WORDS, PEOPLE_WORDS, REF_WORDS, SOURCES,
  STEP_WORDS, SUPPORT,
} from "../words";
import { KeepPanel, PrintedCopy, useCanPrint, useKept } from "./keep";
import styles from "./path.module.css";

type Change = (next: Partial<PathRecord>) => void;
type Part = { record: PathRecord; change: Change; today: string; typing: (id: ContactId, unsaved: boolean) => void; copy: number };

function Choice<T extends string>({ legend, options, words, value, onChange }: {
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

function Tick({ checked, disabled, onChange, children }: {
  checked: boolean; disabled?: boolean; onChange: () => void; children: ReactNode;
}) {
  return <label className={styles.option}>
    <input type="checkbox" checked={checked} disabled={disabled} onChange={onChange} />
    <span>{children}</span>
  </label>;
}

/** A date and an optional reference. Saved values can be changed, so a mistyped one never sticks. */
function ContactForm({ id, record, change, today, typing }: Part & { id: ContactId }) {
  const saved = record.contacts[id];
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
  const words = CONTACT_WORDS[id];
  useEffect(() => {
    if (moveFocus.current) { moveFocus.current = false; editButton.current?.focus(); }
  }, [saved]);
  const unsaved = (editing || !saved) && (ref.trim() !== (saved?.ref ?? "") || (picked ?? saved?.on) !== saved?.on);
  useEffect(() => {
    typing(id, unsaved);
    return () => typing(id, false);
  }, [id, unsaved, typing]);

  if (saved && !editing) return <div className={styles.saved}>
    <p><strong>{words.saved}</strong> {longDay(saved.on)}<br />
      {saved.ref ? <>Reference: <span className={styles.ref}>{saved.ref}</span></> : "No reference yet"}</p>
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
    <label>Reference number, if you have one
      <input ref={refInput} type="text" value={ref} maxLength={MAX_REF} autoComplete="off" autoCapitalize="characters" spellCheck={false}
        onChange={(event) => setRef(event.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined} />
    </label>
    <button className="button button-primary">{saved ? "Save the change" : words.save}</button>
    <p className={styles.hint}>{NEW.dontWrite}{unsaved && <> <strong>{NEW.notYet}</strong></>}</p>
    <p id={errorId} role="alert" className={styles.error}>{error}</p>
  </form>;
}

/** Keeps what is typed, even a half-typed year, and only passes on a date it can use. */
function DateField({ label, value, max, min, onChange }: {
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
    <p id={errorId} role="alert" className={styles.error}>
      {wrong && (max ? `Choose a date from ${longDay(min)} to today.` : `Choose ${longDay(min)} or later.`)}
    </p>
  </div>;
}

function Due({ label, on, context }: { label: string; on: string | null; context: string }) {
  if (!on) return null;
  return <div className={styles.due}>
    <p>{label}<br /><strong><time dateTime={on}>{longDay(on)}</time></strong></p>
    <CalendarReminderButton date={on} context={context} />
  </div>;
}

function Bank(part: Part) {
  return <>
    <p>{APPROVED.screen}</p>
    <p className={styles.lead}>{APPROVED.stop}</p>
    <p className={styles.lead}>{APPROVED.callBank}</p>
    <p><a className="button button-primary" href="tel:159">Call 159</a></p>
    <p>{APPROVED.landline}</p>
    <p>{APPROVED.about159}</p>
    <p>{APPROVED.askBank}</p>
    <p>{NEW.giftCard}</p>
    <h4>When you’ve called</h4>
    <ContactForm id="bank" {...part} />
  </>;
}

function Secure({ record, change }: Part) {
  return <>
    <p>Tick each one when it’s done, or if it doesn’t apply.</p>
    {SECURE.map((id) => <Tick key={id} checked={record.secure.includes(id)}
      onChange={() => change({ secure: toggled(record.secure, id) })}>{APPROVED[id]}</Tick>)}
  </>;
}

const KEEP_WORDS = { messages: APPROVED.keepMessages, numbers: APPROVED.keepNumbers, payment: APPROVED.keepPayment };

function Keep({ record, change }: Part) {
  return <>
    <p className={styles.warning}><strong>{APPROVED.image}</strong> Go to the <a href="/emergency">emergency signpost</a> instead.</p>
    <p>{APPROVED.keepFirst}</p>
    <p>Keep these yourself, not on this page. Tick each one when it’s done, or if it doesn’t apply.</p>
    {KEEP.map((id) => <Tick key={id} checked={record.keep.includes(id)}
      onChange={() => change({ keep: toggled(record.keep, id) })}>{KEEP_WORDS[id]}</Tick>)}
  </>;
}

function Report(part: Part) {
  const { record, change } = part;
  return <>
    <p>{APPROVED.reportWhy}</p>
    <Choice legend="Where do you live?" options={NATIONS} words={NATION_WORDS} value={record.nation}
      onChange={(nation) => change({ nation })} />
    {record.nation === "scotland" && <p className={styles.lead}>Call Police Scotland on <a href="tel:101">101</a>.</p>}
    {record.nation && record.nation !== "scotland" && <p className={styles.lead}>
      <a href="https://www.reportfraud.police.uk/" target="_blank" rel="noopener noreferrer">Report Fraud</a> online, or call <a href="tel:03001232040">0300 123 2040</a>.
    </p>}
    {record.nation && <ContactForm id="report" {...part} />}
  </>;
}

function Chase(part: Part) {
  const { record, change, today, copy } = part;
  const { contacts, payment, outcome } = record;
  const claim = contacts.bank;
  const due = bankDate(record);
  const refused = outcome === "part" || outcome === "refused";
  const complaintDue = complaintDate(record);
  return <>
    <p>{APPROVED.refund}</p>
    <p className={styles.warning}>{APPROVED.second}</p>
    <Choice legend="How was the money paid?" options={PAYMENTS} words={PAYMENT_WORDS} value={payment}
      onChange={(next) => change({ payment: next })} />
    {payment === "transfer" && <>
      <p>{NEW.transfer} {NEW.pause}</p>
      <p>{NEW.covers}</p>
      <p>{NEW.deductions}</p>
      <p>{NEW.thirteen}</p>
    </>}
    {payment === "not-agreed" && <p>{NEW.notAgreed}</p>}
    {payment === "card" && <><p>{APPROVED.cardPayment}</p><p>{NEW.cardTime}</p></>}
    {(payment === "other" || payment === "transfer-outside") && <p>{NEW.noFixed}</p>}
    {payment && !claim && <p>Add the date you called the bank in step 1 to see your dates.</p>}
    {payment && claim && <>
      <DateField key={`promised-${copy}`} label="If the bank gave you a date, put it here" value={record.promisedOn} min={claim.on}
        onChange={(promisedOn) => change({ promisedOn })} />
      <Due label={due?.from === "bank" ? "The bank said you’d hear by" : "You should hear by"} on={due?.on ?? null} context="Bank’s answer" />
      {payment === "transfer" && !outcome && <Due label="A decision is due no later than" on={lastBankDate(record)} context="Bank’s last date" />}
      <Choice legend="What did the bank say?" options={["none", ...OUTCOMES] as const} words={OUTCOME_WORDS} value={outcome ?? "none"}
        onChange={(next) => change({ outcome: next === "none" ? null : next })} />
    </>}
    {refused && <>
      <h4>If you disagree with the bank</h4>
      <p>{NEW.complaint}</p>
      <ContactForm id="complaint" {...part} />
      {contacts.complaint && <>
        <Due label="The bank should reply by" on={complaintDue} context="Answer to your complaint" />
        <DateField key={`final-${copy}`} label="Date on the bank’s final answer, once you have it" value={record.finalOn} min={contacts.complaint.on} max={today}
          onChange={(finalOn) => change({ finalOn })} />
        <p>{NEW.ombudsman} <a href="https://www.financial-ombudsman.org.uk/" target="_blank" rel="noopener noreferrer">Financial Ombudsman Service</a></p>
        <Due label="Ask the ombudsman before" on={ombudsmanDate(record)} context="Ombudsman" />
        <ContactForm id="ombudsman" {...part} />
      </>}
      <Tick checked={record.settled} onChange={() => change({ settled: !record.settled })}>
        The money part is finished, or I don’t want to take it further.
      </Tick>
    </>}
  </>;
}

const CHECK_IN_TITLES = { today: "Today", week: "In a week", month: "In a month" };
const CHECK_IN_WORDS = {
  me: { today: NEW.meStart, week: NEW.meWeek, month: NEW.meMonth },
  adult: { today: NEW.adultStart, week: NEW.adultWeek, month: NEW.adultMonth },
  child: { today: NEW.childStart, week: NEW.childWeek, month: NEW.childMonth },
};

function After({ record, change, today }: Part) {
  const { who, nation } = record;
  return <>
    <p>{APPROVED.tell}</p>
    <p>{APPROVED.low}</p>
    <p>{APPROVED.crisis}</p>
    <Choice legend="Who did it happen to?" options={PEOPLE} words={PEOPLE_WORDS} value={who} onChange={(next) => change({ who: next })} />
    {(who === "child" || who === "adult") && <p className={styles.warning}><strong>{APPROVED.lifeAtRisk}</strong></p>}
    {who && CHECK_INS.map((id) => {
      const on = checkInDate(record, id);
      return <div key={id} className={styles.checkIn}>
        <Tick checked={record.checkIns.includes(id)} disabled={id !== "today" && (!on || today < on) && !record.checkIns.includes(id)}
          onChange={() => change({ checkIns: toggled(record.checkIns, id) })}>
          <strong>{CHECK_IN_TITLES[id]}{on && id !== "today" && <> · {longDay(on)}</>}</strong><br />{CHECK_IN_WORDS[who][id]}
        </Tick>
        {id !== "today" && !record.checkIns.includes(id) && <CalendarReminderButton date={on} context={CHECK_IN_TITLES[id]} />}
      </div>;
    })}
    {who === "child" && <p>{NEW.childTalk}</p>}
    {nation && <p>{SUPPORT[nation]}</p>}
  </>;
}

const BODIES: Record<StepId, (part: Part) => ReactNode> = { bank: Bank, secure: Secure, keep: Keep, report: Report, chase: Chase, after: After };

function reduce(record: PathRecord, next: Partial<PathRecord> | null): PathRecord {
  return next ? changed(record, next) : emptyRecord;
}

export function SomethingHappened({ initial = emptyRecord, day }: { initial?: PathRecord; day?: string }) {
  const [record, change] = useReducer(reduce, initial);
  const [today, setToday] = useState(day ?? "");
  const [open, setOpen] = useState<StepId | null>("bank");
  const [clears, setClears] = useState(0);
  const [copy, setCopy] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const steps = useRef<Partial<Record<StepId, HTMLElement | null>>>({});

  // The adult's own date, never the server's. Checked again when a page left open overnight is looked at.
  useEffect(() => {
    if (day) return;
    const read = () => setToday(todayLocal());
    read();
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, [day]);

  const kept = useKept(record, today, (next) => {
    change(next);
    // The date fields start again from the new copy, or a replaced date would be written back into it. The other
    // forms keep what is half-typed, and only a cleared page blanks them.
    if (next) setCopy((count) => count + 1);
    else setClears((count) => count + 1);
  });
  const prints = useCanPrint();
  const [unsaved, setUnsaved] = useState<readonly ContactId[]>([]);
  const typing = useCallback((id: ContactId, now: boolean) => setUnsaved((ids) =>
    ids.includes(id) === now ? ids : now ? [...ids, id] : ids.filter((other) => other !== id)), []);
  const keepTitle = prints ? "Keep, print or clear this" : "Keep or clear this";
  const started = record !== emptyRecord;
  const next = nextAction(record, today);
  const words = NEXT_WORDS[next.id];

  function go(step: StepId) {
    setOpen(step);
    requestAnimationFrame(() => {
      const section = steps.current[step];
      section?.scrollIntoView?.({ block: "start" });
      section?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    });
  }

  return <div className={styles.path}>
    <p className={styles.urgent}>{APPROVED.danger}</p>
    <p>{NEW.notThis} <a href="/emergency">Emergency signpost</a></p>

    <section className={`card ${styles.next}`} aria-labelledby="next-heading">
      <p className={styles.kicker}>Do this next</p>
      <h2 id="next-heading" ref={heading} tabIndex={-1}>{words.title}</h2>
      <p>{words.text}</p>
      {next.on && <p className={styles.nextDate}><time dateTime={next.on}>{longDay(next.on)}</time></p>}
      {next.then && <p><strong>Then: {NEXT_WORDS[next.then.id].title}</strong>{next.then.on && <> · <time dateTime={next.then.on}>{longDay(next.then.on)}</time></>}</p>}
      {open !== next.step && next.id !== "finished" && <button type="button" className="button button-primary" onClick={() => go(next.step)}>
        Open step {STEPS.indexOf(next.step) + 1}
      </button>}
    </section>

    <p className={styles.privacy}>
      {kept.behind ? <strong>{NEW.notKept}</strong> : kept.state === "on" ? NEW.keptNow : kept.state === "unavailable" ? NEW.notSaved : NEW.notKeptYet} <a href="#keep-this">{keepTitle}</a>
    </p>

    <ol className={styles.steps}>
      {STEPS.map((id, index) => {
        const Body = BODIES[id];
        const done = stepDone(record, id);
        const isOpen = open === id;
        return <li key={id} ref={(node) => { steps.current[id] = node; }} className={styles.step} data-done={done || undefined}>
          <h3>
            <button type="button" aria-expanded={isOpen} aria-controls={`step-${id}`} onClick={() => setOpen(isOpen ? null : id)}>
              <span className={styles.number} aria-hidden="true">{index + 1}</span>
              <span><span className="visually-hidden">Step {index + 1}: </span>{STEP_WORDS[id].title}
                {done && <small>{STEP_WORDS[id].done}</small>}</span>
            </button>
          </h3>
          {/* Every step stays mounted, so a half-typed reference is still there after looking at another step. */}
          <div id={`step-${id}`} className={styles.body} hidden={!isOpen}>
            <Body key={clears} record={record} change={change} today={today} typing={typing} copy={copy} />
          </div>
        </li>;
      })}
    </ol>

    <KeepPanel kept={kept} started={started} finished={next.id === "finished"} prints={prints} title={keepTitle} unsaved={unsaved} onOpen={go} onClear={() => {
      change(null);
      setClears((count) => count + 1);
      setOpen("bank");
      heading.current?.focus();
    }} />
    {started && <PrintedCopy record={record} today={today} />}

    <details className={styles.sources}>
      <summary>Where this comes from</summary>
      <p>Last checked 22 December 2026. The steps come from our <a href="/first-hour">first hour guide</a>. The dates come from:</p>
      <ul>{SOURCES.map(([label, url]) => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{label}</a></li>)}</ul>
    </details>
  </div>;
}
