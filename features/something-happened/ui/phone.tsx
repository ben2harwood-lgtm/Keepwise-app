"use client";

import React from "react";
import Link from "next/link";
import { LOOK_BACK } from "../logic/account";
import {
  ACCOUNTS, bankFirst, changedPhone, CONTACTS, emptyPhone, KINDS, nextPhone, parsePhone, phoneDone, PHONE_STEPS,
  type PhoneNextId, type PhoneRecord, type PhoneStep,
} from "../logic/phone";
import { checkInOn, PEOPLE, toggled, YES_NO } from "../logic/shared";
import { APPROVED } from "../words";
import {
  ACCOUNT_TICKS, INSURED_WORDS, KIND_WORDS, OPEN_WORDS, PHONE, PHONE_CHECK_INS, PHONE_CONTACT_WORDS as CONTACT_WORDS, PHONE_COPIED as COPIED,
  PHONE_NEXT, PHONE_PEOPLE, PHONE_SOURCES, PHONE_STEP_WORDS,
} from "../words-phone";
import { Call, CheckIns, Choice, ContactForm, Tick, type Part } from "./parts";
import { checkInRow, contactRows, type Plan, type Row } from "./plan";
import styles from "./path.module.css";

type PhonePart = Part<PhoneRecord>;

function Lock(part: PhonePart) {
  const { record, change } = part;
  return <>
    <Choice legend="Whose phone is it?" options={PEOPLE} words={PHONE_PEOPLE} value={record.who} onChange={(who) => change({ who })} />
    {record.who === "child" && <p>{PHONE.child}</p>}
    <p>{PHONE.other}</p>
    <Tick checked={record.locked} onChange={() => change({ locked: !record.locked })}>{COPIED.lock}</Tick>
    <p>{PHONE.android}</p>
    <p>{PHONE.keepListed}</p>
    <p className={styles.warning}>{COPIED.map}</p>
    <h4>Then call the network</h4>
    <p>{PHONE.bankFirst}</p>
    <p className={styles.lead}>{COPIED.network}</p>
    <p>{PHONE.within}</p>
    <p>{PHONE.imei}</p>
    <p>{PHONE.sim}</p>
    <ContactForm id="network" words={CONTACT_WORDS.network} part={part} />
  </>;
}

const callBank = <>
  <p className={styles.lead}>{APPROVED.callBank}</p>
  <Call number="159" />
</>;

function Money(part: PhonePart) {
  const { record, change } = part;
  return <>
    <Choice legend="Was it lost or stolen?" options={KINDS} words={KIND_WORDS} value={record.kind} onChange={(kind) => change({ kind })} />
    <Choice legend="Was it taken unlocked, or could someone know the passcode?" options={YES_NO} words={OPEN_WORDS} value={record.open}
      onChange={(open) => change({ open })} />
    <p>{PHONE.bankToo}</p>
    {bankFirst(record) && <>
      {callBank}
      <p>{PHONE.bank}</p>
      <p>{APPROVED.about159}</p>
      <ContactForm id="bank" words={CONTACT_WORDS.bank} part={part} />
    </>}
    <p>{PHONE.found}</p>
  </>;
}

function Accounts({ record, change }: PhonePart) {
  return <>
    <p>{COPIED.passwords}</p>
    <p>{PHONE.codes}</p>
    <p>Tick each one when it’s done, or if it doesn’t apply.</p>
    {ACCOUNTS.map((id) => <Tick key={id} checked={record.accounts.includes(id)}
      onChange={() => change({ accounts: toggled(record.accounts, id) })}>{ACCOUNT_TICKS[id]}</Tick>)}
  </>;
}

const callPolice = <><p className={styles.lead}>{PHONE.police}</p><Call number="101" /></>;

function Report(part: PhonePart) {
  const { record, change } = part;
  return <>
    {record.kind === null && <p>Say in step 2 whether it was lost or stolen, to see whether to tell the police.</p>}
    {record.kind === "stolen" && <>
      {callPolice}
      <ContactForm id="police" words={CONTACT_WORDS.police} part={part} />
    </>}
    <Choice legend="Is it insured?" options={YES_NO} words={INSURED_WORDS} value={record.insured} onChange={(insured) => change({ insured })} />
    {record.insured === "yes" && <>
      <p>{PHONE.insurer}</p>
      <ContactForm id="insurer" words={CONTACT_WORDS.insurer} part={part} />
    </>}
  </>;
}

function After({ record, change, today }: PhonePart) {
  return <>
    <CheckIns ids={LOOK_BACK} words={PHONE_CHECK_INS} dateFor={(id) => checkInOn(record.startedOn, id)} ticked={record.checkIns} today={today}
      onToggle={(id) => change({ checkIns: toggled(record.checkIns, id) })} />
    <p>{COPIED.erase}</p>
    <Tick checked={record.found} onChange={() => change({ found: !record.found })}>The phone is back.</Tick>
    {record.found && <p>{PHONE.backAgain}</p>}
  </>;
}

/** The facts to have ready for the network, the police or the insurer. */
function rows(record: PhoneRecord, today: string): Row[] {
  return [
    ["Whose phone it is", record.who && PHONE_PEOPLE[record.who]],
    ["Lost or stolen", record.kind && KIND_WORDS[record.kind]],
    ...contactRows(CONTACTS, record.contacts, CONTACT_WORDS),
    checkInRow(record.found ? [] : LOOK_BACK, record.checkIns, (id) => checkInOn(record.startedOn, id), today),
  ];
}

export const phone: Plan<PhoneRecord, PhoneStep, PhoneNextId> = {
  problem: "phone", parse: parsePhone, empty: emptyPhone, changed: changedPhone, danger: APPROVED.danger, notThis: PHONE.notThis,
  begin: (startedOn) => ({ startedOn }),
  steps: PHONE_STEPS, stepWords: PHONE_STEP_WORDS, done: phoneDone, next: nextPhone, nextWords: PHONE_NEXT,
  actions: { bank: callBank, police: callPolice, lock: <p>{COPIED.lock}</p>, network: <p>{PHONE.within}</p> },
  bodies: { lock: Lock, money: Money, accounts: Accounts, report: Report, after: After },
  contactSteps: { network: "lock", bank: "money", police: "report", insurer: "report" },
  rows, sources: PHONE_SOURCES,
  sourceNote: <>Last checked 22 December 2026. Some lines come from our <a href="/first-hour">first hour guide</a> and <Link href="/guides/hacked-account-or-lost-phone">lost phone guide</Link>. The rest comes from:</>,
};
