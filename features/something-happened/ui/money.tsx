"use client";

import React from "react";
import { longDay } from "../logic/days";
import { bankDate, canComplain, checkInDate, complaintDate, lastBankDate, nextAction, ombudsmanDate, stepDone, STEPS } from "../logic/path";
import { changed, CONTACTS, emptyRecord, KEEP, OUTCOMES, parseRecord, PAYMENTS, SECURE, type PathRecord } from "../logic/record";
import { CHECK_INS, NATIONS, PEOPLE, toggled } from "../logic/shared";
import {
  APPROVED, CONTACT_WORDS, NATION_WORDS, NEW, NEXT_WORDS, OUTCOME_WORDS, PAYMENT_WORDS, PEOPLE_WORDS, SOURCES, STEP_WORDS, SUPPORT,
} from "../words";
import { Call, CheckIns, Choice, ContactForm, DateField, Due, P, Tick, type Part } from "./parts";
import { checkInRow, contactRows, dated, type Plan, type Row } from "./plan";
import styles from "./path.module.css";

type MoneyPart = Part<PathRecord>;

/** The call button never appears without the lines about a watched screen and a held landline. */
const callBank = <>
  <P>{APPROVED.screen}</P>
  <P className={styles.lead}>{APPROVED.stop}</P>
  <P className={styles.lead}>{APPROVED.callBank}</P>
  <Call number="159" />
  <P>{APPROVED.landline}</P>
</>;

function Bank(part: MoneyPart) {
  return <>
    {part.record.contacts.bank && callBank}
    <P>{APPROVED.about159}</P>
    <P>{APPROVED.askBank}</P>
    <P>{NEW.giftCard}</P>
    <h4>When you’ve called</h4>
    <ContactForm id="bank" words={CONTACT_WORDS.bank} part={part} />
  </>;
}

function Secure({ record, change }: MoneyPart) {
  return <>
    <P>Tick each one when it’s done, or if it doesn’t apply.</P>
    {SECURE.map((id) => <Tick key={id} checked={record.secure.includes(id)}
      onChange={() => change({ secure: toggled(record.secure, id) })}>{APPROVED[id]}</Tick>)}
  </>;
}

const KEEP_WORDS = { messages: APPROVED.keepMessages, numbers: APPROVED.keepNumbers, payment: APPROVED.keepPayment };

function Keep({ record, change }: MoneyPart) {
  return <>
    <P className={styles.warning}><strong>{APPROVED.image}</strong> Go to the <a href="/emergency">emergency signpost</a> instead.</P>
    <P>{APPROVED.keepFirst}</P>
    <P>Keep these yourself, not on this page. Tick each one when it’s done, or if it doesn’t apply.</P>
    {KEEP.map((id) => <Tick key={id} checked={record.keep.includes(id)}
      onChange={() => change({ keep: toggled(record.keep, id) })}>{KEEP_WORDS[id]}</Tick>)}
  </>;
}

function Report(part: MoneyPart) {
  const { record, change } = part;
  return <>
    <P>{APPROVED.reportWhy}</P>
    <Choice legend="Where do you live?" options={NATIONS} words={NATION_WORDS} value={record.nation}
      onChange={(nation) => change({ nation })} />
    {record.nation === "scotland" && <P className={styles.lead}>Call Police Scotland on 101.</P>}
    {record.nation && record.nation !== "scotland" && <P className={styles.lead}>
      <a href="https://www.reportfraud.police.uk/" target="_blank" rel="noopener noreferrer">Report Fraud</a> online, or call 0300 123 2040.
    </P>}
    {record.nation && <ContactForm id="report" words={CONTACT_WORDS.report} part={part} />}
  </>;
}

function Chase(part: MoneyPart) {
  const { record, change, today, copy } = part;
  const { contacts, payment, outcome } = record;
  const claim = contacts.bank;
  const due = bankDate(record);
  const complaintDue = complaintDate(record);
  return <>
    <P>{APPROVED.refund}</P>
    <P className={styles.warning}>{APPROVED.second}</P>
    <Choice legend="How was the money paid?" options={PAYMENTS} words={PAYMENT_WORDS} value={payment}
      onChange={(next) => change({ payment: next })} />
    {payment === "transfer" && <>
      <P>{NEW.transfer} {NEW.pause}</P>
      <P>{NEW.covers}</P>
      <P>{NEW.deductions}</P>
      <P>{NEW.thirteen}</P>
    </>}
    {payment === "not-agreed" && <P>{NEW.notAgreed}</P>}
    {payment === "card" && <><P>{APPROVED.cardPayment}</P><P>{NEW.cardTime}</P></>}
    {(payment === "other" || payment === "transfer-outside") && <P>{NEW.noFixed}</P>}
    {payment && !claim && <P>Add the date you called the bank in step 1 to see your dates.</P>}
    {payment && claim && <>
      <DateField key={`promised-${copy}`} label="If the bank gave you a date, put it here" value={record.promisedOn} min={claim.on}
        onChange={(promisedOn) => change({ promisedOn })} />
      <Due label={due?.from === "bank" ? "The bank said you’d hear by" : "You should hear by"} on={due?.on ?? null} context="Bank’s answer" />
      {payment === "transfer" && !outcome && <Due label="A decision is due no later than" on={lastBankDate(record)} context="Bank’s last date" />}
      <Choice legend="What did the bank say?" options={["none", ...OUTCOMES] as const} words={OUTCOME_WORDS} value={outcome ?? "none"}
        onChange={(next) => change({ outcome: next === "none" ? null : next })} />
    </>}
    {canComplain(record, today) && <>
      <h4>{outcome ? "If you disagree with the bank" : "If the bank doesn’t answer"}</h4>
      <P>{outcome ? NEW.disagree : NEW.delay} {NEW.complaint}</P>
      <ContactForm id="complaint" words={CONTACT_WORDS.complaint} part={part} />
      {contacts.complaint && <>
        <Due label="The bank should reply by" on={complaintDue} context="Answer to your complaint" />
        <DateField key={`final-${copy}`} label="Date on the bank’s final answer, once you have it" value={record.finalOn} min={contacts.complaint.on} max={today}
          onChange={(finalOn) => change({ finalOn })} />
        <P>{NEW.ombudsman} <a href="https://www.financial-ombudsman.org.uk/" target="_blank" rel="noopener noreferrer">Financial Ombudsman Service</a></P>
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
    <P>{APPROVED.tell}</P>
    <P>{APPROVED.low}</P>
    <P>{APPROVED.crisis}</P>
    <Choice legend="Who did it happen to?" options={PEOPLE} words={PEOPLE_WORDS} value={who} onChange={(next) => change({ who: next })} />
    {(who === "child" || who === "adult") && <P className={styles.warning}><strong>{APPROVED.lifeAtRisk}</strong></P>}
    {who && <CheckIns ids={CHECK_INS} words={CHECK_IN_WORDS[who]} dateFor={(id) => checkInDate(record, id)} ticked={record.checkIns} today={today}
      onToggle={(id) => change({ checkIns: toggled(record.checkIns, id) })} />}
    {who === "child" && <P>{NEW.childTalk}</P>}
    {nation && <P>{SUPPORT[nation]}</P>}
  </>;
}

/** The facts to have ready when ringing the bank. */
function rows(record: PathRecord, today: string): Row[] {
  const { contacts, payment, outcome, who } = record;
  const bank = bankDate(record);
  const challenging = outcome !== "refunded" && contacts.complaint !== undefined && !record.settled;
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
