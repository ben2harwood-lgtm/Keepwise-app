"use client";

import React from "react";
import Link from "next/link";
import { LOOK_BACK } from "../logic/account";
import { checkInOn, toggled } from "../logic/shared";
import {
  answerDate, changedSpending, CONTACTS, emptySpending, nextSpending, OUTCOMES, parseSpending, SHOPS, spendingAnswered, spendingDone, SPENDING_STEPS, STOP, TALK,
  type SpendingNextId, type SpendingRecord, type SpendingStep,
} from "../logic/spending";
import { APPROVED } from "../words";
import {
  ADVICE_LINES, SHOP_HELP, SHOP_WORDS, SPENDING, SPENDING_CHECK_INS, SPENDING_CONTACT_WORDS as CONTACT_WORDS, SPENDING_NEXT, SPENDING_OUTCOME_WORDS,
  SPENDING_SOURCES, SPENDING_STEP_WORDS, SPENDING_TALK_WORDS, STOP_WORDS,
} from "../words-spending";
import { CheckIns, Choice, ContactForm, DateField, Due, Outside, numbers, P, Tick, type Part } from "./parts";
import { checkInRow, contactRows, dated, type Plan, type Row } from "./plan";
import styles from "./path.module.css";

type SpendingPart = Part<SpendingRecord>;

function Stop({ record, change }: SpendingPart) {
  return <>
    <P>{SPENDING.calm}</P>
    <P>{SPENDING.ask}</P>
    {STOP.map((id) => <Tick key={id} checked={record.stop.includes(id)}
      onChange={() => change({ stop: toggled(record.stop, id) })}>{STOP_WORDS[id]}</Tick>)}
    <P>{SPENDING.subscription}</P>
    <P>{SPENDING.settings} <Link href="/guides/game-consoles">Consoles</Link>, <Link href="/guides/first-iphone">iPhone</Link>, <Link href="/guides/first-android">Android</Link>, <Link href="/guides/roblox-chat-and-spending">Roblox</Link>, <Link href="/guides/fortnite-settings">Fortnite</Link>.</P>
    <P>{SPENDING.notChild}</P>
  </>;
}

function Refund(part: SpendingPart) {
  const { record, change } = part;
  const help = record.shop && SHOP_HELP[record.shop];
  return <>
    <Choice legend="Where was it bought?" options={SHOPS} words={SHOP_WORDS} value={record.shop} onChange={(shop) => change({ shop })} />
    {help && <>
      <P>{help.text}</P>
      {"url" in help && <P><Outside href={help.url}>{help.link}</Outside></P>}
      <P>{SPENDING.say}</P>
      <P>{SPENDING.list}</P>
      <P className={styles.warning}>{SPENDING.notBank}</P>
      <P>{SPENDING.noPromise}</P>
      <ContactForm id="refund" words={CONTACT_WORDS.refund} part={part} />
    </>}
  </>;
}

function Answer(part: SpendingPart) {
  const { record, change, copy } = part;
  const { contacts, outcome } = record;
  const asked = contacts.again ?? contacts.refund;
  const answer = answerDate(record);
  return <>
    {!asked && <P>Add the day you asked for a refund in step 2 to see your dates.</P>}
    {asked && <>
      {!outcome && <>
        <DateField key={`answer-${copy}-${contacts.again ? 2 : 1}`} label="If they gave you a day, put it here" value={record.answerOn} min={asked.on}
          onChange={(answerOn) => change({ answerOn })} />
        <Due label="You should hear by" on={answer?.on ?? null} context="Refund answer" />
        {answer && answer.from !== "shop" && <P>{answer.from === "us" ? SPENDING.suggested : SPENDING.published}</P>}
      </>}
      <Choice legend="What did they say?" options={["none", ...OUTCOMES] as const} words={SPENDING_OUTCOME_WORDS} value={outcome ?? "none"}
        onChange={(next) => change({ outcome: next === "none" ? null : next })} />
    </>}
    {(outcome === "part" || outcome === "refused" || contacts.again) && <>
      <h4>If you disagree</h4>
      <P>{SPENDING.again}</P>
      <ContactForm id="again" words={CONTACT_WORDS.again} part={part} />
      <P>{SPENDING.advice}</P>
      <ul className={styles.list}>{ADVICE_LINES.map(([who, number, hours]) => <li key={number}>{numbers(`${who}, ${number} (${hours})`)}</li>)}</ul>
      <P>{SPENDING.authorised}</P>
    </>}
    <Tick checked={record.settled} onChange={() => change({ settled: !record.settled })}>The money part is finished, or I don’t want to take it further.</Tick>
  </>;
}

function Child({ record, change }: SpendingPart) {
  return <>
    <P>{SPENDING.calm}</P>
    {TALK.map((id) => <Tick key={id} checked={record.talk.includes(id)}
      onChange={() => change({ talk: toggled(record.talk, id) })}>{SPENDING_TALK_WORDS[id]}</Tick>)}
  </>;
}

function After({ record, change, today }: SpendingPart) {
  return <CheckIns ids={LOOK_BACK} words={SPENDING_CHECK_INS} dateFor={(id) => checkInOn(record.startedOn, id)} ticked={record.checkIns} today={today}
    onToggle={(id) => change({ checkIns: toggled(record.checkIns, id) })} />;
}

function rows(record: SpendingRecord, today: string): Row[] {
  return [
    ["Where it was bought", record.shop && SHOP_WORDS[record.shop]],
    ...contactRows(CONTACTS, record.contacts, CONTACT_WORDS),
    ["You should hear by", dated(answerDate(record)?.on)],
    ["What they said", record.outcome && SPENDING_OUTCOME_WORDS[record.outcome]],
    checkInRow(LOOK_BACK, record.checkIns, (id) => checkInOn(record.startedOn, id), today),
  ];
}

export const spending: Plan<SpendingRecord, SpendingStep, SpendingNextId> = {
  problem: "spending", parse: parseSpending, empty: emptySpending, changed: changedSpending, danger: APPROVED.danger, notThis: SPENDING.notThis,
  begin: (startedOn) => ({ startedOn }),
  steps: SPENDING_STEPS, stepWords: SPENDING_STEP_WORDS, done: spendingDone, answered: spendingAnswered, next: nextSpending, nextWords: SPENDING_NEXT,
  bodies: { stop: Stop, refund: Refund, answer: Answer, child: Child, after: After },
  contactSteps: { refund: "refund", again: "answer" },
  rows, sources: SPENDING_SOURCES,
  sourceNote: <>Last checked 22 December 2026. Shops change their rules, so follow what their own pages say.</>,
};
