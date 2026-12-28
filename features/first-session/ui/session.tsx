"use client";

import React, { useId, useMemo, useRef, useState, type FormEvent } from "react";
import { useMember } from "../../../lib/member/browser";
import { afterSave } from "../../../lib/member/saving";
import type { MemberSchema } from "../../../lib/member/types";
import { sliceReaders } from "../../_shell/generated-state";
import { readSlice } from "../../household-home/state";
import { formatDay } from "../../../lib/first-phone/assemble";
import { memberButton, memberInput } from "../../../lib/member/ui";
import { downloadCalendarReminder } from "../../calendar-reminders/download";
import { EVENTS } from "../../household-home/journeys";
import { keepCardInHome, planActionCard } from "../action-card";
import { printPage, fileMessage } from "../../../lib/files/output";

const HOME = "household-home";

export function FirstSession({ baseSchema }: { baseSchema: MemberSchema }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const member = useMember(schema);
  const [kept, setKept] = useState(false);
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const [event, setEvent] = useState("");
  const [role, setRole] = useState("adult");
  const [date, setDate] = useState("");
  const [card, setCard] = useState<ReturnType<typeof planActionCard>>(null);
  // The choices the shown card was made from. Keeping the card saves these, not later form edits.
  const [source, setSource] = useState<{ event: string; role: string; date: string } | null>(null);
  const [message, setMessage] = useState("");

  function create(eventForm: FormEvent<HTMLFormElement>) {
    eventForm.preventDefault();
    const next = planActionCard(event, role, date);
    if (!next) {
      setMessage("Choose a situation and a review date.");
      return;
    }
    setCard(next);
    setSource({ event, role, date });
    setKept(false);
    setMessage("Action card ready.");
    requestAnimationFrame(() => heading.current?.focus());
  }

  return <>
    <form className="no-print" onSubmit={create}>
      <p><label htmlFor={`${id}-event`}>What is changing?</label><br />
        <select id={`${id}-event`} style={memberInput} value={event} required onChange={(change) => setEvent(change.currentTarget.value)}>
          <option value="">Choose a situation</option>
          {Object.entries(EVENTS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </p>
      <p><label htmlFor={`${id}-role`}>Who will start?</label><br />
        <select id={`${id}-role`} style={memberInput} value={role} onChange={(change) => setRole(change.currentTarget.value)}>
          <option value="adult">An adult</option><option value="together">Do it together</option>
        </select>
      </p>
      <p><label htmlFor={`${id}-date`}>When will you review it?</label><br />
        <input id={`${id}-date`} type="date" style={memberInput} value={date} required onChange={(change) => setDate(change.currentTarget.value)} />
      </p>
      <button type="submit" className="button button-primary" style={memberButton}>Make action card</button>
    </form>
    <p role="status" className="no-print">{message}</p>
    {card && <section aria-labelledby={`${id}-card`}>
      <h2 id={`${id}-card`} ref={heading} tabIndex={-1}>Your action card</h2>
      <p>{card.situation}</p>
      <p><strong>{card.title}</strong><br />{card.why}</p>
      <dl>
        <dt>Who will start</dt><dd>{card.owner}</dd>
        <dt>Review date</dt><dd><time dateTime={card.date}>{formatDay(card.date)}</time></dd>
      </dl>
      <p className="no-print"><a href={card.href}>Open the next action</a></p>
      <p className="no-print">
        <button type="button" className="button button-secondary" style={memberButton} data-kw-print onClick={() => void printPage()}>Print action card</button>{" "}
        <button type="button" className="button button-secondary" style={memberButton} data-kw-save onClick={async () => {
          try {
            setMessage(fileMessage(await downloadCalendarReminder(card.date, "review"),
              "Calendar file prepared.", "Could not prepare a calendar file in this browser."));
          } catch {
            setMessage("Could not prepare a calendar file in this browser.");
          }
        }}>Download review date</button>{" "}
        <button type="button" className="button button-secondary" style={memberButton} disabled={!member.ready || kept} onClick={() => {
          if (!source) return;
          let changed = false;
          const stored = member.update((current) => {
            if (current.version !== 2) return current;
            const home = keepCardInHome(readSlice(current.slices[HOME]), source.event, source.role, source.date);
            if (!home) return current;
            changed = true;
            return { ...current, slices: { ...current.slices, [HOME]: home } };
          });
          void afterSave(stored, (done) => {
            const saved = done && changed;
            setKept(saved);
            setMessage(saved ? "Kept in your household plan, in this browser only." : "Could not keep this card in your household plan.");
          });
        }}>{kept ? "Kept in your household plan" : "Keep it in your household plan"}</button>
      </p>
      {kept && <p className="no-print"><a href="/library/x/household-home">Open your household plan</a></p>}
    </section>}
  </>;
}
