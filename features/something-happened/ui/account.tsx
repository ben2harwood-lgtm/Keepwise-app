"use client";

import React from "react";
import {
  ACCESS, accountDone, ACCOUNT_STEPS, changedAccount, CONTACTS, EMAIL, emptyAccount, LOCK, LOOK_BACK, nextAccount, OTHERS, parseAccount,
  type AccountNextId, type AccountRecord, type AccountStep,
} from "../logic/account";
import { checkInOn, NATIONS, PEOPLE, toggled, YES_NO } from "../logic/shared";
import { APPROVED, NATION_WORDS, NEW } from "../words";
import {
  ACCESS_WORDS, ACCOUNT, ACCOUNT_CHECK_INS, ACCOUNT_CONTACT_WORDS as CONTACT_WORDS, ACCOUNT_COPIED as COPIED, ACCOUNT_MONEY_WORDS, ACCOUNT_NEXT,
  ACCOUNT_PEOPLE, ACCOUNT_SOURCES, ACCOUNT_STEP_WORDS, EMAIL_CHECK, EMAIL_WORDS, HOME_LINES, LOCK_WORDS, OTHERS_WORDS, WARN,
} from "../words-account";
import { Call, CheckIns, Choice, ContactForm, DateField, Due, Outside, Tick, type Part } from "./parts";
import { checkInRow, contactRows, dated, type Plan, type Row } from "./plan";
import styles from "./path.module.css";

type AccountPart = Part<AccountRecord>;

const callBank = <>
  <p className={styles.lead}>{APPROVED.callBank}</p>
  <Call number="159" />
</>;

const homeCard = <p><strong>{ACCOUNT.homeCard}</strong></p>;

function Money(part: AccountPart) {
  const { record, change } = part;
  return <>
    <Choice legend="Whose account is it?" options={PEOPLE} words={ACCOUNT_PEOPLE} value={record.who} onChange={(who) => change({ who })} />
    {record.who === "child" && <><p>{ACCOUNT.child}</p><p>{NEW.childTalk}</p></>}
    <p>{ACCOUNT.device}</p>
    <p>{ACCOUNT.money}</p>
    <Choice legend="Could they have taken money, or seen bank or card details?" options={YES_NO} words={ACCOUNT_MONEY_WORDS} value={record.money}
      onChange={(money) => change({ money })} />
    {record.money === "yes" && <>
      {callBank}
      <p>{APPROVED.about159}</p>
      <ContactForm id="bank" words={CONTACT_WORDS.bank} part={part} />
      <p>{ACCOUNT.tricked}</p>
    </>}
  </>;
}

function Access(part: AccountPart) {
  const { record, change, copy } = part;
  const { access, contacts } = record;
  return <>
    <div className={`${styles.warning} ${styles.stack}`}>
      <p><strong>{ACCOUNT.homeAsk}</strong></p>
      <p>{ACCOUNT.home}</p>
      <details className={styles.more}>
        <summary>{ACCOUNT.homeLines}</summary>
        <p>{ACCOUNT.homeHours}</p>
        <ul className={styles.list}>{HOME_LINES.map(([who, number, hours]) => <li key={number}>
          {who}: <a href={`tel:${number.replace(/ /g, "")}`}>{number}</a>{hours && ` (${hours})`}
        </li>)}</ul>
      </details>
    </div>
    <p>{COPIED.emailFirst}</p>
    <p>{EMAIL_CHECK}</p>
    <Choice legend="Have you checked your email account?" options={EMAIL} words={EMAIL_WORDS} value={record.email} onChange={(email) => change({ email })} />
    {record.email === "cant" && access !== "out" && <p className={styles.lead}>{COPIED.recovery}</p>}
    {record.email === "gone" && <p className={styles.lead}>{ACCOUNT.emailGone}</p>}
    <Choice legend="Can you still sign in?" options={ACCESS} words={ACCESS_WORDS} value={access} onChange={(next) => change({ access: next })} />
    {access === "out" && <>
      <p className={styles.lead}>{COPIED.recovery}</p>
      <p>{ACCOUNT.helpers}</p>
      <ContactForm id="recovery" words={CONTACT_WORDS.recovery} part={part} />
      {contacts.recovery && <>
        <p>{ACCOUNT.noDate}</p>
        <DateField key={`answer-${copy}`} label="The day they said you’d hear by" value={record.answerOn} min={contacts.recovery.on}
          onChange={(answerOn) => change({ answerOn })} />
        <Due label="You should hear by" on={record.answerOn} context="Account recovery" />
      </>}
    </>}
    {(access === "in" || access === "back") && LOCK.map((id) => <Tick key={id} checked={record.lock.includes(id)}
      onChange={() => change({ lock: toggled(record.lock, id) })}>{LOCK_WORDS[id]}</Tick>)}
    {access === "lost" && <p>{ACCOUNT.lost}</p>}
  </>;
}

function Others({ record, change }: AccountPart) {
  return <>
    <p>{ACCOUNT.homeCard}</p>
    <p>Tick each one when it’s done, or if it doesn’t apply.</p>
    {OTHERS.map((id) => <Tick key={id} checked={record.others.includes(id)}
      onChange={() => change({ others: toggled(record.others, id) })}>{OTHERS_WORDS[id]}</Tick>)}
  </>;
}

function Report(part: AccountPart) {
  const { record, change } = part;
  return <>
    <Tick checked={record.warned} onChange={() => change({ warned: !record.warned })}>{WARN}</Tick>
    <p>{ACCOUNT.report}</p>
    <Choice legend="Where do you live?" options={NATIONS} words={NATION_WORDS} value={record.nation} onChange={(nation) => change({ nation })} />
    {record.nation === "scotland" && <p className={styles.lead}>Call Police Scotland on <a href="tel:101">101</a>.</p>}
    {record.nation && record.nation !== "scotland" && <p className={styles.lead}>
      <Outside href="https://www.reportfraud.police.uk/">Report Fraud</Outside> online, or call <a href="tel:03001232040">0300 123 2040</a>.
    </p>}
    {record.nation && !record.noReport && <ContactForm id="report" words={CONTACT_WORDS.report} part={part} />}
    {!record.contacts.report && <Tick checked={record.noReport} onChange={() => change({ noReport: !record.noReport })}>I don’t want to report it.</Tick>}
  </>;
}

function After({ record, change, today }: AccountPart) {
  return <>
    <CheckIns ids={LOOK_BACK} words={ACCOUNT_CHECK_INS} dateFor={(id) => checkInOn(record.startedOn, id)} ticked={record.checkIns} today={today}
      onToggle={(id) => change({ checkIns: toggled(record.checkIns, id) })} />
  </>;
}

/** The facts to have ready for the service, the bank or the police. */
function rows(record: AccountRecord, today: string): Row[] {
  return [
    ["Whose account it is", record.who && ACCOUNT_PEOPLE[record.who]],
    ["Can you sign in?", record.access && ACCESS_WORDS[record.access]],
    ...contactRows(CONTACTS, record.contacts, CONTACT_WORDS),
    ["The service said you’d hear by", record.access === "out" ? dated(record.answerOn) : null],
    checkInRow(LOOK_BACK, record.checkIns, (id) => checkInOn(record.startedOn, id), today),
  ];
}

export const account: Plan<AccountRecord, AccountStep, AccountNextId> = {
  problem: "account", parse: parseAccount, empty: emptyAccount, changed: changedAccount, danger: APPROVED.danger, notThis: NEW.notThis,
  begin: (startedOn) => ({ startedOn }),
  steps: ACCOUNT_STEPS, stepWords: ACCOUNT_STEP_WORDS, done: accountDone, next: nextAccount, nextWords: ACCOUNT_NEXT,
  actions: { bank: callBank, email: homeCard, "email-again": homeCard, lock: homeCard, others: homeCard },
  bodies: { money: Money, access: Access, others: Others, report: Report, after: After },
  contactSteps: { bank: "money", recovery: "access", report: "report" },
  rows, sources: ACCOUNT_SOURCES,
  sourceNote: <>Last checked 22 December 2026. Some lines come from our <a href="/first-hour">first hour guide</a>. The rest comes from:</>,
};
