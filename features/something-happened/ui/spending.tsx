"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { LOOK_BACK } from "../logic/account";
import { checkInOn, toggled } from "../logic/shared";
import {
  answerDate, changedSpending, CONTACTS, emptySpending, newRequest, nextSpending, OUTCOMES, parseSpending, SHOPS, spendingAnswered, spendingDone, SPENDING_STEPS, STOP, TALK,
  type SpendingNextId, type SpendingRecord, type SpendingStep,
} from "../logic/spending";
import {
  ADVICE_LINES, ANSWER_WORDS, SHOP_HELP, SHOP_WORDS, SPENDING, SPENDING_CHECK_INS, SPENDING_CONTACT_WORDS as CONTACT_WORDS, SPENDING_NEXT, SPENDING_OUTCOME_WORDS,
  SPENDING_SOURCES, SPENDING_STEP_WORDS, SPENDING_TALK_WORDS, STOP_WORDS,
} from "../words-spending";
import { SHARED } from "../words-shared";
import { CheckIns, Choice, ContactForm, DateField, Due, Outside, numbers, P, Threats, Tick, type Part } from "./parts";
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
    <P>{SPENDING.settings} <Link prefetch={false} href="/guides/game-consoles">Consoles</Link>, <Link prefetch={false} href="/guides/first-iphone">iPhone</Link>, <Link prefetch={false} href="/guides/first-android">Android</Link>, <Link prefetch={false} href="/guides/roblox-chat-and-spending">Roblox</Link>, <Link prefetch={false} href="/guides/fortnite-settings">Fortnite</Link>.</P>
  </>;
}

function Refund(part: SpendingPart) {
  const { record, change, typing, drafts } = part;
  const help = record.shop && SHOP_HELP[record.shop];
  const other = record.contacts.refund && record.askedShop && record.askedShop !== record.shop;
  /** What is half-typed belongs to one company, and stays while the adult looks at someone else's plan. */
  const draft = `refund-${record.shop}`;
  const [typed, setTyped] = useState(false);
  /** Chosen while a request to a different company is half-typed. */
  const [wanted, setWanted] = useState<SpendingRecord["shop"]>(null);
  const noted = useCallback((id: string, unsaved: boolean) => { setTyped(unsaved); typing(id, unsaved); }, [typing]);
  return <>
    <Choice legend="Which company took the payment? Check the receipt or bank statement if you’re not sure." options={SHOPS} words={SHOP_WORDS} value={record.shop}
      onChange={(shop) => { if (typed && shop !== record.shop) setWanted(shop); else { setWanted(null); change({ shop }); } }} />
    {wanted && <div className={`${styles.warning} ${styles.ask}`} role="status">
      <P>{SPENDING.unfinished}</P>
      <button type="button" className="button button-primary" onClick={() => { drafts.delete(draft); setWanted(null); change({ shop: wanted }); }}>{SPENDING.changeShop}</button>
      <button type="button" className="button button-secondary" onClick={() => setWanted(null)}>{SPENDING.keepShop}</button>
    </div>}
    {help && <>
      <P>{help.text}</P>
      {"url" in help && <P><Outside href={help.url}>{help.link}</Outside></P>}
      <P>{SPENDING.say}</P>
      <P>{SPENDING.list}</P>
      <P className={styles.warning}>{SPENDING.notBank}</P>
      <P>{SPENDING.noPromise}</P>
      {other && <>
        <P className={styles.warning}>{SPENDING.otherShop} <strong>{SHOP_WORDS[record.askedShop!]}</strong>. {SPENDING.otherShopHow}</P>
        <button type="button" className="button button-secondary" onClick={() => change({ askedShop: record.shop })}>{SPENDING.sameRequest}</button>
        <P>{SPENDING.newClears}</P>
        {/* A second request half-typed for the old company would otherwise come back for the new one. */}
        <button type="button" className="button button-secondary" onClick={() => { drafts.delete("again"); change(newRequest); }}>{SPENDING.newRequest}</button>
      </>}
      {!other && <ContactForm key={record.shop} draft={draft} id="refund" words={CONTACT_WORDS.refund} max={record.contacts.again?.on} part={{ ...part, typing: noted }} />}
    </>}
  </>;
}

function Answer(part: SpendingPart) {
  const { record, change } = part;
  const { contacts, outcome } = record;
  const asked = contacts.again ?? contacts.refund;
  const answer = answerDate(record);
  return <>
    {!asked && !record.settled && <P>Add the date you asked for a refund in step 2 to see when to follow it up.</P>}
    {asked && <>
      {!outcome && !record.settled && <>
        <DateField key={`answer-${contacts.again ? 2 : 1}`} label="When did the shop say it would reply?" value={record.answerOn} min={asked.on}
          onChange={(answerOn) => change({ answerOn })} />
        <Due label={ANSWER_WORDS[answer?.from ?? "us"]} on={answer?.on ?? null} context="Refund answer" />
        {answer && answer.from !== "shop" && <P>{answer.from === "us" ? SPENDING.suggested : SPENDING.published}</P>}
      </>}
      <Choice legend="Has the shop decided whether to refund you?" options={["none", ...OUTCOMES] as const} words={SPENDING_OUTCOME_WORDS} value={outcome ?? "none"}
        onChange={(next) => change({ outcome: next === "none" ? null : next })} />
    </>}
    {outcome === "agreed" && !record.settled && <>
      <P>{SPENDING.agreed}</P>
      <DateField key={`arrives-${contacts.again ? 2 : 1}`} label="When did the shop say the money would arrive?" value={record.arrivesOn} min={asked?.on ?? ""}
        onChange={(arrivesOn) => change({ arrivesOn })} />
      <Due label="They said the money would arrive by" on={record.arrivesOn} context="Refund arriving" />
    </>}
    {(outcome === "part" || outcome === "refused" || contacts.again) && <>
      <h4>If you disagree</h4>
      <P>{SPENDING.again}</P>
      <ContactForm id="again" words={CONTACT_WORDS.again} min={contacts.refund?.on} part={part} />
      <P>{SPENDING.authorised}</P>
    </>}
    <P>{SPENDING.advice}</P>
    <ul className={styles.list}>{ADVICE_LINES.map(([who, number, hours]) => <li key={number}>{numbers(`${who}, ${number} (${hours})`)}</li>)}</ul>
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
  return <CheckIns ids={LOOK_BACK} words={SPENDING_CHECK_INS} dateFor={(id) => checkInOn(record.startedOn, id)} ticked={record.checkIns} today={today }
    onToggle={(id) => change({ checkIns: toggled(record.checkIns, id) })} />;
}

function rows(record: SpendingRecord, today: string): Row[] {
  const answer = answerDate(record);
  return [
    ["Which company took the payment", (record.askedShop ?? record.shop) && SHOP_WORDS[(record.askedShop ?? record.shop)!]],
    ...contactRows(CONTACTS, record.contacts, CONTACT_WORDS),
    [ANSWER_WORDS[answer?.from ?? "us"], dated(answer?.on)],
    ["What they said", record.outcome && SPENDING_OUTCOME_WORDS[record.outcome]],
    ["They said the money would arrive by", record.outcome === "agreed" && !record.settled ? dated(record.arrivesOn) : null],
    checkInRow(LOOK_BACK, record.checkIns, (id) => checkInOn(record.startedOn, id), today),
  ];
}

export const spending: Plan<SpendingRecord, SpendingStep, SpendingNextId> = {
  problem: "spending", parse: parseSpending, empty: emptySpending, changed: changedSpending, first: <P>{SPENDING.notChild}</P>, notThis: <><Threats /> {SHARED.threatsMoney}</>,
  begin: (startedOn) => ({ startedOn }),
  steps: SPENDING_STEPS, stepWords: SPENDING_STEP_WORDS, done: spendingDone, answered: spendingAnswered, next: nextSpending, nextWords: SPENDING_NEXT,
  bodies: { stop: Stop, refund: Refund, answer: Answer, child: Child, after: After },
  contactSteps: { refund: "refund", again: "answer" },
  rows, sources: SPENDING_SOURCES,
  sourceNote: <>Last checked 22 December 2026. Shops change their rules, so follow what their own pages say.</>,
};
