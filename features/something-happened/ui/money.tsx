"use client";

import React, { useState } from "react";
import { longDay } from "../logic/days";
import { bankDate, canComplain, checkInDate, lastBankDate, nextAction, ombudsmanDate, refundDate, stepAnswered, stepDone, STEPS } from "../logic/path";
import { bankSaid, changed, CONTACTS, emptyRecord, KEEP, OUTCOMES, parseRecord, PAYMENTS, SECURE, type PathRecord } from "../logic/record";
import { CHECK_INS, NATIONS, PEOPLE, toggled } from "../logic/shared";
import {
  APPROVED, CONTACT_WORDS, NATION_WORDS, NEW, NEXT_WORDS, OUTCOME_WORDS, PAYMENT_WORDS, PEOPLE_WORDS, SOURCES, STEP_WORDS, SUPPORT,
} from "../words";
import { SHARED } from "../words-shared";
import { CheckIns, Choice, ContactForm, DateField, Due, OtherPerson, P, Threats, Tick, Watched, type Part } from "./parts";
import { checkInRow, contactRows, dated, type Plan, type Row } from "./plan";
import styles from "./path.module.css";

type MoneyPart = Part<PathRecord>;

/** The number is never a button, and never appears before the lines about someone watching, a controlled screen and a held landline. */
const callBank = <>
  <P className={styles.lead}>{APPROVED.stop}</P>
  <Watched />
  <P>{APPROVED.screen}</P>
  <P>{SHARED.landline}</P>
  <P className={styles.lead}>{APPROVED.callBank}</P>
</>;

function Bank(part: MoneyPart) {
  const { record, change } = part;
  return <>
    {callBank}
    <P>{APPROVED.about159}</P>
    <P>{APPROVED.askBank}</P>
    <P>{NEW.giftCard}</P>
    <h4>When you’ve called</h4>
    <ContactForm id="bank" words={CONTACT_WORDS.bank} max={record.contacts.complaint?.on} part={part} />
    {!record.contacts.bank && <Tick checked={record.noBank} onChange={() => change(record.noBank ? { noBank: false } : { noBank: true, payment: null })}>{NEW.noBank}</Tick>}
    {record.noBank && <P>{NEW.noBankChase}</P>}
  </>;
}

function Secure({ record, change }: MoneyPart) {
  return <>
    <Watched />
    <P>Tick each one when it’s done, or if it doesn’t apply.</P>
    {SECURE.map((id) => <Tick key={id} checked={record.secure.includes(id)}
      onChange={() => change({ secure: toggled(record.secure, id) })}>{SECURE_WORDS[id]}</Tick>)}
  </>;
}

const SECURE_WORDS = { password: APPROVED.password, code: APPROVED.code, card: APPROVED.card, device: NEW.remote };
const KEEP_WORDS = { messages: APPROVED.keepMessages, numbers: APPROVED.keepNumbers, payment: APPROVED.keepPayment };

function Keep({ record, change }: MoneyPart) {
  return <>
    <P className={styles.warning}><strong>{SHARED.warning}</strong> {SHARED.alreadyHave}</P>
    <P>{APPROVED.keepFirst}</P>
    <P>Keep these yourself, not on this page. Tick each one when it’s done, or if it doesn’t apply.</P>
    {KEEP.map((id) => <Tick key={id} checked={record.keep.includes(id)}
      onChange={() => change({ keep: toggled(record.keep, id) })}>{KEEP_WORDS[id]}</Tick>)}
  </>;
}

function Report(part: MoneyPart) {
  const { record, change } = part;
  return <>
    <P>{SHARED.ni101}</P>
    <P className={styles.warning}>{SHARED.stillHappening}</P>
    <P>{APPROVED.reportWhy}</P>
    <Choice legend="Where do you live?" options={NATIONS} words={NATION_WORDS} value={record.nation}
      onChange={(nation) => change({ nation })} />
    {record.nation === "scotland" && <P className={styles.lead}>{SHARED.scotland}</P>}
    {record.nation === "england-wales" && <P>{SHARED.englandScam}</P>}
    {record.nation === "ni" && <P>{SHARED.niScam}</P>}
    {record.nation && record.nation !== "scotland" && <P>{SHARED.scotland}</P>}
    {record.nation && record.nation !== "scotland" && <P className={styles.lead}>
      Otherwise, use <a href="https://www.reportfraud.police.uk/" target="_blank" rel="noopener noreferrer">Report Fraud</a> online, or call 0300 123 2040.
    </P>}
    {record.nation && !record.noReport && <ContactForm id="report" words={CONTACT_WORDS.report} part={part} />}
    {!record.contacts.report && <Tick checked={record.noReport} onChange={() => change({ noReport: !record.noReport })}>I’m not recording a report here.</Tick>}
  </>;
}

function Chase(part: MoneyPart) {
  const { record, change, today, another } = part;
  const { contacts, payment, outcome } = record;
  const claim = contacts.bank;
  const due = bankDate(record);
  const arrives = outcome === "agreed" ? refundDate(record) : null;
  const warned = (!outcome && due?.from === "rules") || arrives?.from === "rules";
  /** How it was paid, changed after the bank has said something. It may be a correction, or a payment of its own. */
  const [wanted, setWanted] = useState<PathRecord["payment"]>(null);
  const paid = (next: PathRecord["payment"]) => { setWanted(null); change({ payment: next }); };
  if (record.noBank) return <>
    <P>{NEW.noBankChase}</P>
    <P className={styles.warning}>{APPROVED.second}</P>
  </>;
  return <>
    <P>{APPROVED.refund}</P>
    <P className={styles.warning}>{APPROVED.second}</P>
    <Choice legend="How was the money paid?" options={PAYMENTS} words={PAYMENT_WORDS} value={payment}
      onChange={(next) => { if (payment && next !== payment && bankSaid(record)) setWanted(next); else paid(next); }} />
    {wanted && <div className={`${styles.warning} ${styles.ask}`} role="status">
      <P>{NEW.whichPayment}</P>
      <button type="button" className="button button-primary" onClick={() => paid(wanted)}>{NEW.samePayment}</button>
      {another ? <button type="button" className="button button-secondary" onClick={() => { setWanted(null); another({ who: record.who, payment: wanted }); }}>{NEW.newPayment}</button>
        : <P>{NEW.noRoom}</P>}
      <button type="button" className="button button-secondary" onClick={() => setWanted(null)}>{NEW.cancel}</button>
    </div>}
    {payment === "transfer" && <>
      <P>{NEW.transfer} {NEW.pause}</P>
      <P>{NEW.covers}</P>
      <P>{NEW.deductions} {SHARED.vulnerable}</P>
      <P>{NEW.thirteen}</P>
    </>}
    {payment === "not-agreed" && <P>{NEW.notAgreed}</P>}
    {payment === "card" && <><P>{APPROVED.cardPayment}</P><P>{NEW.cardTime}</P></>}
    {(payment === "other" || payment === "transfer-outside" || payment === "unsure") && <P>{NEW.noFixed}</P>}
    {payment && !claim && <P>If you’ve reported the payment to your bank, add the day you made the claim in step 1.</P>}
    {payment && claim && <>
      {outcome !== "agreed" && <DateField label="When did the bank say it would answer your claim? Leave this blank if it didn’t say." value={record.promisedOn} min={claim.on}
        onChange={(promisedOn) => change({ promisedOn })} />}
      {payment === "transfer" && !outcome && record.promisedOn && due?.from === "rules" && <P>{NEW.lateDay}</P>}
      {payment === "transfer" && !outcome && <Tick checked={record.paused} onChange={() => change({ paused: !record.paused })}>{NEW.paused}</Tick>}
      <Due label={due?.from === "bank" ? "The bank said you’d hear by" : "You should hear by"} on={outcome ? null : due?.on ?? null} context="Bank’s answer" />
      {payment === "transfer" && !outcome && <Due label="A decision is due no later than" on={lastBankDate(record)} context="Bank’s last date" />}
      <Choice legend="Has the bank decided whether to refund you?" options={["none", ...OUTCOMES] as const} words={OUTCOME_WORDS} value={outcome ?? "none"}
        onChange={(next) => change({ outcome: next === "none" ? null : next })} />
      {!outcome && warned && <P>{NEW.holidays}</P>}
      {outcome === "agreed" && <><P>{NEW.agreed}</P>
        <DateField label="When did the bank say the money would arrive? Leave this blank if it didn’t say." value={record.arrivesOn} min={claim.on}
          onChange={(arrivesOn) => change({ arrivesOn })} />
        <Due label={arrives?.from === "rules" ? "The money should arrive by" : "The bank said the money would arrive by"} on={arrives?.on ?? null} context="Bank’s payment" />
        {arrives?.from === "rules" && record.arrivesOn && <P>{NEW.lateRefund}</P>}
        {warned && <P>{NEW.holidays}</P>}
      </>}
    </>}
    {canComplain(record, today) && <>
      <h4>{outcome === "part" || outcome === "refused" ? "If you disagree with the bank" : "If the bank is taking too long"}</h4>
      <P>{outcome === "part" || outcome === "refused" ? NEW.disagree : NEW.delay} {NEW.complaint}{payment === "card" && ` ${NEW.cardComplaint}`}</P>
      <ContactForm id="complaint" words={CONTACT_WORDS.complaint} min={claim?.on} max={[contacts.ombudsman?.on, record.finalOn].filter((day) => day != null).sort()[0]} part={part} />
      {contacts.complaint && <>
        {!record.finalOn && <DateField label="When did the bank say it would answer your complaint? Leave this blank if it didn’t say." value={record.replyOn} min={contacts.complaint.on}
          onChange={(replyOn) => change({ replyOn })} />}
        <Due label="The bank said it would answer your complaint by" on={record.finalOn ? null : record.replyOn} context="Answer to your complaint" />
        <DateField label="Date on the bank’s final response to your complaint" value={record.finalOn} min={contacts.complaint.on} max={today }
          onChange={(finalOn) => change({ finalOn })} />
        <P>{NEW.ombudsman} <a href="https://www.financial-ombudsman.org.uk/" target="_blank" rel="noopener noreferrer">Financial Ombudsman Service</a></P>
        <Due label="Send your complaint to the ombudsman by" on={ombudsmanDate(record)} context="Ombudsman" />
        <ContactForm id="ombudsman" words={CONTACT_WORDS.ombudsman} min={contacts.complaint.on} part={part} />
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
  shared: { today: NEW.adultStart, week: NEW.adultWeek, month: NEW.adultMonth },
};

function After(part: MoneyPart) {
  const { record, change, today } = part;
  const { who, nation } = record;
  return <>
    <P>{APPROVED.tell}</P>
    <P>{APPROVED.low}</P>
    <P>{APPROVED.crisis}</P>
    <Choice legend="Who did it happen to?" options={PEOPLE} words={PEOPLE_WORDS} value={who} onChange={(next) => change({ who: next })} />
    <OtherPerson asking={part.asking} />
    {who && who !== "me" && <P className={styles.warning}><strong>{APPROVED.lifeAtRisk}</strong></P>}
    {who && <CheckIns ids={CHECK_INS} words={CHECK_IN_WORDS[who]} dateFor={(id) => checkInDate(record, id)} ticked={record.checkIns} today={today }
      onToggle={(id) => change({ checkIns: toggled(record.checkIns, id) })} />}
    {(who === "child" || who === "shared") && <P>{NEW.childTalk}</P>}
    {nation && <P>{SUPPORT[nation]}</P>}
  </>;
}

/** The facts to have ready when ringing the bank. */
function rows(record: PathRecord, today: string): Row[] {
  const { contacts, payment, outcome, who } = record;
  const bank = bankDate(record);
  const arrives = outcome === "agreed" && !record.settled ? refundDate(record) : null;
  const challenging = outcome !== "refunded" && contacts.complaint !== undefined && !record.settled;
  return [
    ["Who it happened to", who && PEOPLE_WORDS[who]],
    ["How the money was paid", payment && PAYMENT_WORDS[payment]],
    ...contactRows(CONTACTS, contacts, CONTACT_WORDS),
    [bank?.from === "bank" ? "The bank said you’d hear by" : "You should hear by", bank && !outcome && !record.settled ? longDay(bank.on) : null],
    ["A decision is due no later than", payment === "transfer" && !outcome ? dated(lastBankDate(record)) : null],
    ["What the bank said", outcome && OUTCOME_WORDS[outcome]],
    [arrives?.from === "rules" ? "The money should arrive by" : "The bank said the money would arrive by", dated(arrives?.on)],
    ["The bank said it would answer your complaint by", challenging && !record.finalOn ? dated(record.replyOn) : null],
    ["Date on the bank’s final response", dated(record.finalOn)],
    ["Send your complaint to the ombudsman by", challenging && !contacts.ombudsman ? dated(ombudsmanDate(record)) : null],
    checkInRow(CHECK_INS, record.checkIns, (id) => checkInDate(record, id), today),
  ];
}

export const money: Plan<PathRecord, (typeof STEPS)[number], keyof typeof NEXT_WORDS> = {
  problem: "money", parse: parseRecord, empty: emptyRecord, changed, first: <P className={styles.urgent}>{SHARED.stillHappening}</P>, notThis: <><Threats /> {SHARED.threatsMoney}</>,
  begin: (startedOn) => ({ startedOn }),
  steps: STEPS, stepWords: STEP_WORDS, done: stepDone, answered: stepAnswered, next: nextAction, nextWords: NEXT_WORDS,
  actions: { bank: callBank },
  person: { words: PEOPLE_WORDS }, bodies: { bank: Bank, secure: Secure, keep: Keep, report: Report, chase: Chase, after: After },
  contactSteps: { bank: "bank", report: "report", complaint: "chase", ombudsman: "chase" },
  rows, sources: SOURCES,
  sourceNote: <>Last checked 22 December 2026. The steps come from our <a href="/first-hour">first hour guide</a>. The dates come from:</>,
};
