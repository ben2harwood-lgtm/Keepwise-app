"use client";

import React from "react";
import {
  ACCESS, accountAnswered, accountDone, ACCOUNT_STEPS, changedAccount, CONTACTS, EMAIL, emptyAccount, LOCK, LOOK_BACK, nextAccount, sameRequest, OTHERS, parseAccount,
  type AccountNextId, type AccountRecord, type AccountStep,
} from "../logic/account";
import { longDay } from "../logic/days";
import { checkInOn, NATIONS, PEOPLE, planOf, toggled, YES_NO } from "../logic/shared";
import { APPROVED, NATION_WORDS, NEW } from "../words";
import {
  ACCESS_WORDS, ACCOUNT, ACCOUNT_CHECK_INS, ACCOUNT_CONTACT_WORDS as CONTACT_WORDS, ACCOUNT_COPIED as COPIED, ACCOUNT_MONEY_WORDS, ACCOUNT_NEXT,
  ACCOUNT_PEOPLE, ACCOUNT_SOURCES, ACCOUNT_STEP_WORDS, EMAIL_CHECK, EMAIL_WORDS, LOCK_WORDS, OTHERS_WORDS, WARN,
} from "../words-account";
import { SHARED } from "../words-shared";
import { CheckIns, Choice, ContactForm, DateField, Due, OtherPerson, Outside, P, Threats, Tick, Watched, type Part } from "./parts";
import { beforeRows, checkInRow, contactRows, dated, earlierRow, type Plan, type Row } from "./plan";
import styles from "./path.module.css";

type AccountPart = Part<AccountRecord>;

/** Read before anything in this path is changed, on a first visit and on every one after it. */
const first = <div className={`${styles.warning} ${styles.stack}`}>
  <Watched />
  <P>{SHARED.device}</P>
</div>;

const callBank = <>
  <P><strong>{SHARED.watched}</strong></P>
  <P className={styles.lead}>{SHARED.thenBank}</P>
  <P>{SHARED.landline}</P>
  <P>{APPROVED.callBank}</P>
</>;

function Money(part: AccountPart) {
  const { record, change } = part;
  return <>
    <Choice legend="Whose account is it?" options={PEOPLE} words={ACCOUNT_PEOPLE} value={record.who} onChange={(who) => change({ who })} />
    <OtherPerson record={record} change={change} />
    {(record.who === "child" || record.who === "shared") && <><P>{ACCOUNT.child}</P><P>{NEW.childTalk}</P></>}
    <P>{ACCOUNT.moneyAsk}</P>
    <Choice legend="Could the person who got into the account have taken money, or seen bank or card details?" options={YES_NO} words={ACCOUNT_MONEY_WORDS} value={record.money}
      onChange={(money) => change({ money })} />
    {record.money === "yes" && <>
      {callBank}
      <P>{APPROVED.about159}</P>
      <ContactForm key={planOf(record)} id="bank" words={CONTACT_WORDS.bank} part={part} />
      <P>{ACCOUNT.tricked}</P>
    </>}
    {record.money && <P>{ACCOUNT.money}</P>}
  </>;
}

function Access(part: AccountPart) {
  const { record, change } = part;
  const { access, contacts } = record;
  return <>
    <P>{COPIED.emailFirst}</P>
    <P>{EMAIL_CHECK}</P>
    <Choice legend="Have you checked the email account used to recover the hacked account?" options={EMAIL} words={EMAIL_WORDS} value={record.email} onChange={(email) => change({ email })} />
    {record.email === "cant" && access !== "out" && <P className={styles.lead}>{COPIED.recovery}</P>}
    {record.email === "gone" && <>
      <P className={styles.lead}>{ACCOUNT.emailGone}</P>
      <Tick checked={record.moved} onChange={() => change({ moved: !record.moved })}>{ACCOUNT.moved}</Tick>
    </>}
    <Choice legend="Can you sign in to the hacked account?" options={ACCESS} words={ACCESS_WORDS} value={access} onChange={(next) => change({ access: next })} />
    {(access === null || access === "untried") && <P>{ACCOUNT.try}</P>}
    {access === "out" && <>
      <P className={styles.lead}>{COPIED.recovery}</P>
      <P>{ACCOUNT.helpers}</P>
      {record.earlier.map((request, index) => <P key={index}>You asked for the account back before, on {longDay(request.on)}.{request.ref && <> Reference: <span className={styles.ref}>{request.ref}</span></>}</P>)}
      {record.earlier.length > 0 && !contacts.recovery && <P><button type="button" className="button button-secondary"
        onClick={() => change(sameRequest(record))}>Use the last request again</button></P>}
      <ContactForm id="recovery" words={CONTACT_WORDS.recovery} part={part} />
      {contacts.recovery && <>
        <P>{ACCOUNT.noDate}</P>
        <DateField label="The day they said you’d hear by" value={record.answerOn} min={contacts.recovery.on}
          onChange={(answerOn) => change({ answerOn })} />
        <Due label="You should hear by" on={record.answerOn} context="Account recovery" />
      </>}
    </>}
    {(access === "in" || access === "back") && <P>{ACCOUNT.passkey}</P>}
    {(access === "in" || access === "back") && LOCK.map((id) => <Tick key={id} checked={record.lock.includes(id)}
      onChange={() => change({ lock: toggled(record.lock, id) })}>{LOCK_WORDS[id]}</Tick>)}
    {access === "lost" && <P>{ACCOUNT.lost}</P>}
  </>;
}

function Others({ record, change }: AccountPart) {
  return <>
    <P>Tick each one when it’s done, or if it doesn’t apply.</P>
    {OTHERS.map((id) => <Tick key={id} checked={record.others.includes(id)}
      onChange={() => change({ others: toggled(record.others, id) })}>{OTHERS_WORDS[id]}</Tick>)}
  </>;
}

function Report(part: AccountPart) {
  const { record, change } = part;
  return <>
    <Tick checked={record.warned} onChange={() => change({ warned: !record.warned })}>{WARN}</Tick>
    <P>{ACCOUNT.report}</P>
    <P>{ACCOUNT.close}</P>
    <P>{SHARED.ongoing}</P>
    <Choice legend="Where do you live?" options={NATIONS} words={NATION_WORDS} value={record.nation} onChange={(nation) => change({ nation })} />
    {record.nation === "scotland" && <P className={styles.lead}>{SHARED.scotland}</P>}
    {record.nation === "england-wales" && <P>{SHARED.englandScam}</P>}
    {record.nation === "ni" && <P>{SHARED.niScam} {SHARED.ni101}</P>}
    {record.nation && record.nation !== "scotland" && <P>{SHARED.scotland}</P>}
    {record.nation && record.nation !== "scotland" && <P className={styles.lead}>
      Otherwise, use <Outside href="https://www.reportfraud.police.uk/">Report Fraud</Outside> online, or call 0300 123 2040.
    </P>}
    {record.nation && !record.noReport && <ContactForm id="report" words={CONTACT_WORDS.report} part={part} />}
    {!record.contacts.report && <Tick checked={record.noReport} onChange={() => change({ noReport: !record.noReport })}>I’m not recording a report here.</Tick>}
  </>;
}

function After({ record, change, today }: AccountPart) {
  return <>
    <CheckIns ids={LOOK_BACK} words={ACCOUNT_CHECK_INS} dateFor={(id) => checkInOn(record.startedOn, id)} ticked={record.checkIns} today={today }
      onToggle={(id) => change({ checkIns: toggled(record.checkIns, id) })} />
  </>;
}

/** The facts to have ready for the service, the bank or the police. */
function rows(record: AccountRecord, today: string): Row[] {
  return [
    ["Whose account it is", record.who && ACCOUNT_PEOPLE[record.who]],
    ["Can you sign in?", record.access && ACCESS_WORDS[record.access]],
    ...contactRows(CONTACTS, record.contacts, CONTACT_WORDS),
    ...beforeRows(CONTACTS, record.before, CONTACT_WORDS, ACCOUNT_PEOPLE),
    ["Asked for the account back before", earlierRow(record.earlier)],
    ["The service said you’d hear by", record.access === "out" ? dated(record.answerOn) : null],
    checkInRow(LOOK_BACK, record.checkIns, (id) => checkInOn(record.startedOn, id), today),
  ];
}

export const account: Plan<AccountRecord, AccountStep, AccountNextId> = {
  problem: "account", parse: parseAccount, empty: emptyAccount, changed: changedAccount, first, notThis: <Threats />,
  begin: (startedOn) => ({ startedOn }),
  steps: ACCOUNT_STEPS, stepWords: ACCOUNT_STEP_WORDS, done: accountDone, answered: accountAnswered, next: nextAccount, nextWords: ACCOUNT_NEXT,
  actions: { bank: callBank },
  personStep: "money", bodies: { money: Money, access: Access, others: Others, report: Report, after: After },
  contactSteps: { bank: "money", recovery: "access", report: "report" },
  rows, sources: ACCOUNT_SOURCES,
  sourceNote: <>Last checked 22 December 2026. Some lines come from our <a href="/first-hour">first hour guide</a>. The rest comes from:</>,
};
