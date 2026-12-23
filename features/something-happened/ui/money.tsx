"use client";

import React from "react";
import { longDay } from "../logic/days";
import { bankDate, checkInDate, complaintDate, lastBankDate, nextAction, ombudsmanDate, stepDone, STEPS } from "../logic/path";
import { changed, CONTACTS, emptyRecord, KEEP, OUTCOMES, parseRecord, PAYMENTS, SECURE, type PathRecord } from "../logic/record";
import { CHECK_INS, NATIONS, PEOPLE, toggled } from "../logic/shared";
import {
  APPROVED, CONTACT_WORDS, NATION_WORDS, NEW, NEXT_WORDS, OUTCOME_WORDS, PAYMENT_WORDS, PEOPLE_WORDS, SOURCES, STEP_WORDS, SUPPORT,
} from "../words";
import { Call, CheckIns, Choice, ContactForm, DateField, Due, Tick, type Part } from "./parts";
import { checkInRow, contactRows, dated, type Plan, type Row } from "./plan";
import styles from "./path.module.css";

type MoneyPart = Part<PathRecord>;

/** The call button never appears without the lines about a watched screen and a held landline. */
const callBank = <>
  <p>{APPROVED.screen}</p>
  <p className={styles.lead}>{APPROVED.stop}</p>
  <p className={styles.lead}>{APPROVED.callBank}</p>
  <Call number="159" />
  <p>{APPROVED.landline}</p>
</>;

function Bank(part: MoneyPart) {
  return <>
    {part.record.contacts.bank && callBank}
    <p>{APPROVED.about159}</p>
    <p>{APPROVED.askBank}</p>
    <p>{NEW.giftCard}</p>
    <h4>When you’ve called</h4>
    <ContactForm id="bank" words={CONTACT_WORDS.bank} part={part} />
  </>;
}

function Secure({ record, change }: MoneyPart) {
  return <>
    <p>Tick each one when it’s done, or if it doesn’t apply.</p>
    {SECURE.map((id) => <Tick key={id} checked={record.secure.includes(id)}
      onChange={() => change({ secure: toggled(record.secure, id) })}>{APPROVED[id]}</Tick>)}
  </>;
}

const KEEP_WORDS = { messages: APPROVED.keepMessages, numbers: APPROVED.keepNumbers, payment: APPROVED.keepPayment };

function Keep({ record, change }: MoneyPart) {
  return <>
    <p className={styles.warning}><strong>{APPROVED.image}</strong> Go to the <a href="/emergency">emergency signpost</a> instead.</p>
    <p>{APPROVED.keepFirst}</p>
    <p>Keep these yourself, not on this page. Tick each one when it’s done, or if it doesn’t apply.</p>
    {KEEP.map((id) => <Tick key={id} checked={record.keep.includes(id)}
      onChange={() => change({ keep: toggled(record.keep, id) })}>{KEEP_WORDS[id]}</Tick>)}
  </>;
}

function Report(part: MoneyPart) {
  const { record, change } = part;
  return <>
    <p>{APPROVED.reportWhy}</p>
    <Choice legend="Where do you live?" options={NATIONS} words={NATION_WORDS} value={record.nation}
      onChange={(nation) => change({ nation })} />
    {record.nation === "scotland" && <p className={styles.lead}>Call Police Scotland on <a href="tel:101">101</a>.</p>}
    {record.nation && record.nation !== "scotland" && <p className={styles.lead}>
      <a href="https://www.reportfraud.police.uk/" target="_blank" rel="noopener noreferrer">Report Fraud</a> online, or call <a href="tel:03001232040">0300 123 2040</a>.
    </p>}
    {record.nation && <ContactForm id="report" words={CONTACT_WORDS.report} part={part} />}
  </>;
}

function Chase(part: MoneyPart) {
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
      <ContactForm id="complaint" words={CONTACT_WORDS.complaint} part={part} />
      {contacts.complaint && <>
        <Due label="The bank should reply by" on={complaintDue} context="Answer to your complaint" />
        <DateField key={`final-${copy}`} label="Date on the bank’s final answer, once you have it" value={record.finalOn} min={contacts.complaint.on} max={today}
          onChange={(finalOn) => change({ finalOn })} />
        <p>{NEW.ombudsman} <a href="https://www.financial-ombudsman.org.uk/" target="_blank" rel="noopener noreferrer">Financial Ombudsman Service</a></p>
        <Due label="Ask the ombudsman before" on={ombudsmanDate(record)} context="Ombudsman" />
        <ContactForm id="ombudsman" words={CONTACT_WORDS.ombudsman} part={part} />
      </>}
      <Tick checked={record.settled} onChange={() => change({ settled: !record.settled })}>
        The money part is finished, or I don’t want to take it further.
      </Tick>
    </>}
  </>;
}

const CHECK_IN_WORDS = {
  me: { today: NEW.meStart, week: NEW.meWeek, month: NEW.meMonth },
  adult: { today: NEW.adultStart, week: NEW.adultWeek, month: NEW.adultMonth },
  child: { today: NEW.childStart, week: NEW.childWeek, month: NEW.childMonth },
};

function After({ record, change, today }: MoneyPart) {
  const { who, nation } = record;
  return <>
    <p>{APPROVED.tell}</p>
    <p>{APPROVED.low}</p>
    <p>{APPROVED.crisis}</p>
    <Choice legend="Who did it happen to?" options={PEOPLE} words={PEOPLE_WORDS} value={who} onChange={(next) => change({ who: next })} />
    {(who === "child" || who === "adult") && <p className={styles.warning}><strong>{APPROVED.lifeAtRisk}</strong></p>}
    {who && <CheckIns ids={CHECK_INS} words={CHECK_IN_WORDS[who]} dateFor={(id) => checkInDate(record, id)} ticked={record.checkIns} today={today}
      onToggle={(id) => change({ checkIns: toggled(record.checkIns, id) })} />}
    {who === "child" && <p>{NEW.childTalk}</p>}
    {nation && <p>{SUPPORT[nation]}</p>}
  </>;
}

/** The facts to have ready when ringing the bank. */
function rows(record: PathRecord, today: string): Row[] {
  const { contacts, payment, outcome, who } = record;
  const bank = bankDate(record);
  const challenging = (outcome === "part" || outcome === "refused") && !record.settled;
  return [
    ["Who it happened to", who && PEOPLE_WORDS[who]],
    ["How the money was paid", payment && PAYMENT_WORDS[payment]],
    ...contactRows(CONTACTS, contacts, CONTACT_WORDS),
    [bank?.from === "bank" ? "The bank said you’d hear by" : "You should hear by", bank && !outcome && !record.settled ? longDay(bank.on) : null],
    ["A decision is due no later than", payment === "transfer" && !outcome ? dated(lastBankDate(record)) : null],
    ["What the bank said", outcome && OUTCOME_WORDS[outcome]],
    ["The bank should reply to your complaint by", challenging && !record.finalOn ? dated(complaintDate(record)) : null],
    ["Date on the bank’s final answer", dated(record.finalOn)],
    ["Ask the ombudsman before", challenging && !contacts.ombudsman ? dated(ombudsmanDate(record)) : null],
    checkInRow(CHECK_INS, record.checkIns, (id) => checkInDate(record, id), today),
  ];
}

export const money: Plan<PathRecord, (typeof STEPS)[number], keyof typeof NEXT_WORDS> = {
  problem: "money", parse: parseRecord, empty: emptyRecord, changed, danger: APPROVED.danger, notThis: NEW.notThis,
  steps: STEPS, stepWords: STEP_WORDS, done: stepDone, next: nextAction, nextWords: NEXT_WORDS,
  actions: { bank: callBank },
  bodies: { bank: Bank, secure: Secure, keep: Keep, report: Report, chase: Chase, after: After },
  contactSteps: { bank: "bank", report: "report", complaint: "chase", ombudsman: "chase" },
  rows, sources: SOURCES,
  sourceNote: <>Last checked 22 December 2026. The steps come from our <a href="/first-hour">first hour guide</a>. The dates come from:</>,
};
