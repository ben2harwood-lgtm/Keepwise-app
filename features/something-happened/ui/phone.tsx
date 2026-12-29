"use client";

import React from "react";
import Link from "next/link";
import { LOOK_BACK } from "../logic/account";
import {
  ACCOUNTS, callsBank, changedPhone, CONTACTS, emptyPhone, KINDS, LOCKED, nextPhone, parsePhone, phoneAnswered, phoneDone, PHONE_STEPS,
  type PhoneNextId, type PhoneRecord, type PhoneStep,
} from "../logic/phone";
import { checkInOn, PEOPLE, toggled, YES_NO } from "../logic/shared";
import {
  ACCOUNT_TICKS, CARD_WORDS, INSURED_WORDS, KIND_WORDS, LOCKED_WORDS, OPEN_WORDS, PHONE, PHONE_CHECK_INS, PHONE_CONTACT_WORDS as CONTACT_WORDS, PHONE_COPIED as COPIED,
  PHONE_NEXT, PHONE_PEOPLE, PHONE_SOURCES, PHONE_STEP_WORDS, USED_WORDS,
} from "../words-phone";
import { KNOWN_WORDS } from "../words";
import { SHARED } from "../words-shared";
import { CheckIns, Choice, ContactForm, Earlier, OtherPerson, P, Police, Threats, Tick, Watched, type Part } from "./parts";
import { checkInRow, contactRows, earlierRow, type Plan, type Row } from "./plan";
import styles from "./path.module.css";

type PhonePart = Part<PhoneRecord>;

function Lock(part: PhonePart) {
  const { record, change } = part;
  return <>
    <Choice legend="Whose phone is it?" options={PEOPLE} words={PHONE_PEOPLE} value={record.who} onChange={(who) => change({ who })} />
    <OtherPerson asking={part.asking} />
    {(record.who === "child" || record.who === "shared") && <P>{PHONE.child}</P>}
    <P>{PHONE.other}</P>
    <P className={styles.lead}>{COPIED.lock}</P>
    <P>{PHONE.android}</P>
    <P>{PHONE.keepListed}</P>
    <P className={styles.warning}>{PHONE.mapAsk} {SHARED.map}</P>
    <Choice legend="Did it work?" options={LOCKED} words={LOCKED_WORDS} value={record.locked} onChange={(locked) => change({ locked })} />
    {record.locked === "cant" && <P>{PHONE.cantLock}</P>}
    <h4>Call the network</h4>
    <P><strong>{PHONE.bankFirst}</strong></P>
    <P className={styles.lead}>{COPIED.network}</P>
    <P>{PHONE.within}</P>
    <P>{PHONE.imei}</P>
    <P>{PHONE.sim}</P>
    <ContactForm id="network" words={CONTACT_WORDS.network} part={part} />
  </>;
}

const callBank = <>
  <Watched />
  <P className={styles.lead}>{SHARED.phoneBank}</P>
  <P>{SHARED.otherBanks}</P>
  <P>{PHONE.bank}</P>
</>;

function Money(part: PhonePart) {
  const { record, change } = part;
  return <>
    {callBank}
    <Choice legend="Was a physical bank card with the phone?" options={YES_NO} words={CARD_WORDS} value={record.card} onChange={(card) => change({ card })} />
    <Choice legend="Does the phone have banking apps or payment cards on it?" options={YES_NO} words={CARD_WORDS} value={record.apps} onChange={(apps) => change({ apps })} />
    <Choice legend="Was it lost or stolen?" options={KINDS} words={KIND_WORDS} value={record.kind} onChange={(kind) => change({ kind })} />
    <Choice legend="Was it taken unlocked, or could someone know the passcode?" options={YES_NO} words={OPEN_WORDS} value={record.open}
      onChange={(open) => change({ open })} />
    {(callsBank(record) || record.contacts.bank) && <>
      <Earlier bank calls={record.earlierBank} onSame={!record.contacts.bank && (() => change({
        contacts: { ...record.contacts, bank: record.earlierBank.at(-1)! }, earlierBank: record.earlierBank.slice(0, -1),
      }))} />
      {record.contacts.bank && callsBank(record) && <Choice legend="Does your last call to the bank cover everything you’ve said here?" options={YES_NO} words={KNOWN_WORDS} value={record.bankKnows}
        onChange={(bankKnows) => change({ bankKnows })} />}
      <ContactForm key={`bank-${record.earlierBank.length}`} draft={`bank-${record.earlierBank.length}`} id="bank" words={CONTACT_WORDS.bank} part={part} />
    </>}
    <P>{PHONE.found}</P>
  </>;
}

function Accounts({ record, change }: PhonePart) {
  return <>
    <P>{COPIED.passwords}</P>
    <P>{PHONE.codes}</P>
    <P>Tick each one when it’s done, or if it doesn’t apply.</P>
    {ACCOUNTS.map((id) => <Tick key={id} checked={record.accounts.includes(id)}
      onChange={() => change({ accounts: toggled(record.accounts, id) })}>{ACCOUNT_TICKS[id]}</Tick>)}
    <Tick checked={record.waiting} onChange={() => change({ waiting: !record.waiting })}>
      I’m waiting for a code or a new SIM, so I’ll come back to the rest.
    </Tick>
  </>;
}

const callPolice = <Police first={SHARED.theft}><P>{SHARED.theftLater}</P></Police>;

function Report(part: PhonePart) {
  const { record, change } = part;
  return <>
    {record.kind !== "lost" && callPolice}
    {record.kind === "stolen" && <ContactForm id="police" words={CONTACT_WORDS.police} part={part} />}
    {record.kind === null && <P>Say in step 2 whether it was lost or stolen. If it was stolen, you can add the day you reported it.</P>}
    <Choice legend="Is it insured?" options={YES_NO} words={INSURED_WORDS} value={record.insured} onChange={(insured) => change({ insured })} />
    {record.insured === "yes" && <>
      <P>{PHONE.insurer}</P>
      <ContactForm id="insurer" words={CONTACT_WORDS.insurer} part={part} />
    </>}
  </>;
}

function After({ record, change, today }: PhonePart) {
  return <>
    <CheckIns ids={LOOK_BACK} words={PHONE_CHECK_INS} dateFor={(id) => checkInOn(record.startedOn, id)} ticked={record.checkIns} today={today }
      onToggle={(id) => change({ checkIns: toggled(record.checkIns, id) })} />
    <P>{COPIED.erase}</P>
    <Tick checked={record.found} onChange={() => change({ found: !record.found })}>The phone is back.</Tick>
    {record.found && <>
      <Choice legend="While it was missing, could someone else have had it, used it or taken its SIM?" options={YES_NO} words={USED_WORDS} value={record.used}
        onChange={(used) => change({ used })} />
      {record.used === "yes" && <P>{PHONE.backAgain}</P>}
      <Tick checked={record.told} onChange={() => change({ told: !record.told })}>{PHONE.afterCalls}</Tick>
    </>}
  </>;
}

/** The facts to have ready for the network, the police or the insurer. */
function rows(record: PhoneRecord, today: string): Row[] {
  return [
    ["Whose phone it is", record.who && PHONE_PEOPLE[record.who]],
    ["Lost or stolen", record.kind && KIND_WORDS[record.kind]],
    ...contactRows(CONTACTS, record.contacts, CONTACT_WORDS),
    ["Called the bank before", earlierRow(record.earlierBank)],
    checkInRow(record.found ? [] : LOOK_BACK, record.checkIns, (id) => checkInOn(record.startedOn, id), today),
  ];
}

export const phone: Plan<PhoneRecord, PhoneStep, PhoneNextId> = {
  problem: "phone", parse: parsePhone, empty: emptyPhone, changed: changedPhone, 
  first: <>
    <P className={styles.urgent}>{SHARED.theft} {PHONE.missing} {SHARED.missing}</P>
    <div className={`${styles.warning} ${styles.stack}`}><Watched /><P>{SHARED.lockAlert}</P></div>
  </>,
  notThis: <><Threats /> {PHONE.unsafe} <a href="/emergency">See emergency help.</a></>,
  begin: (startedOn) => ({ startedOn }),
  steps: PHONE_STEPS, stepWords: PHONE_STEP_WORDS, done: phoneDone, answered: phoneAnswered, next: nextPhone, nextWords: PHONE_NEXT,
  actions: { bank: callBank, "bank-again": callBank, police: callPolice, lock: <P>{COPIED.lock}</P>, network: <P>{PHONE.within}</P> },
  person: { words: PHONE_PEOPLE }, bodies: { lock: Lock, money: Money, accounts: Accounts, report: Report, after: After },
  contactSteps: { network: "lock", bank: "money", police: "report", insurer: "report" },
  rows, sources: PHONE_SOURCES,
  sourceNote: <>Last checked 22 December 2026. Some lines come from our <a href="/first-hour">first hour guide</a> and <Link prefetch={false} href="/guides/hacked-account-or-lost-phone">lost phone guide</Link>. The rest comes from:</>,
};
