"use client";

import React from "react";
import Link from "next/link";
import {
  APP, bullyingAnswered, bullyingDone, BULLYING_STEPS, changedBullying, CONTACTS, emptyBullying, KEEP, nextBullying, parseBullying, reviewDate, TALK,
  type BullyingNextId, type BullyingRecord, type BullyingStep,
} from "../logic/bullying";
import { CHECK_INS, checkInOn, FOUR_NATIONS, toggled, YES_NO } from "../logic/shared";
import { APPROVED } from "../words";
import {
  APP_WORDS, BULLYING, BULLYING_CHECK_INS, BULLYING_CONTACT_WORDS as CONTACT_WORDS, BULLYING_COPIED as COPIED, BULLYING_NEXT, BULLYING_SOURCES,
  BULLYING_STEP_WORDS, COMPLAIN, CRIME_WORDS, CRIMES, FOUR_NATION_WORDS, FURTHER, KEEP_WORDS, PARENT_LINE, SCHOOL_DUTY, SCHOOL_WORDS,
  STOPPED_WORDS, TALK_WORDS,
} from "../words-bullying";
import { Call, CheckIns, Choice, ContactForm, DateField, Due, Outside, P, Tick, type Part } from "./parts";
import { checkInRow, contactRows, dated, type Plan, type Row } from "./plan";
import styles from "./path.module.css";

type BullyingPart = Part<BullyingRecord>;

function Listen({ record, change }: BullyingPart) {
  return <>
    <div className={`${styles.warning} ${styles.stack}`}>
      <P><strong>{BULLYING.hurting}</strong></P>
      <P><strong>{APPROVED.lifeAtRisk}</strong></P>
      <P>{COPIED.suicidal}</P>
      <P>{APPROVED.crisis}</P>
    </div>
    <P>{COPIED.glad}</P>
    <P>{BULLYING.secret}</P>
    <P>{BULLYING.joined}</P>
    <P>{COPIED.phone}</P>
    <P>{BULLYING.childline}</P>
    {TALK.map((id) => <Tick key={id} checked={record.talk.includes(id)}
      onChange={() => change({ talk: toggled(record.talk, id) })}>{TALK_WORDS[id]}</Tick>)}
  </>;
}

const callPolice = <>
  <P className={styles.lead}>{BULLYING.police}</P>
  <Call number="101" />
  <P>{BULLYING.dontPay} <a href="/emergency#child-threatened">Go to the blackmail help now.</a></P>
  <P>{COPIED.dontWait}</P>
</>;

function Crime(part: BullyingPart) {
  const { record, change } = part;
  return <>
    <P>{BULLYING.crime}</P>
    <ul className={styles.list}>{CRIMES.map((crime) => <li key={crime}>{crime}</li>)}</ul>
    <P>{BULLYING.notCrime}</P>
    <Choice legend="Is any of this happening?" options={YES_NO} words={CRIME_WORDS} value={record.crime} onChange={(crime) => change({ crime })} />
    {record.crime === "yes" && <>
      {callPolice}
      <ContactForm id="police" words={CONTACT_WORDS.police} part={part} />
    </>}
    <P className={styles.warning}>{BULLYING.adult}</P>
    <P>{BULLYING.nspcc}</P>
  </>;
}

function Keep({ record, change }: BullyingPart) {
  return <>
    <P className={styles.warning}><strong>{APPROVED.image}</strong> Go to the <a href="/emergency">emergency signpost</a> instead.</P>
    <P>{BULLYING.first}</P>
    <P>{BULLYING.noRetell}</P>
    <P>Keep these yourself, not on this page. Tick each one when it’s done, or if it doesn’t apply.</P>
    {KEEP.map((id) => <Tick key={id} checked={record.keep.includes(id)}
      onChange={() => change({ keep: toggled(record.keep, id) })}>{KEEP_WORDS[id]}</Tick>)}
    <P>{COPIED.dontReply}</P>
  </>;
}

function App({ record, change }: BullyingPart) {
  return <>
    <P>{BULLYING.app}</P>
    {APP.map((id) => <Tick key={id} checked={record.app.includes(id)}
      onChange={() => change({ app: toggled(record.app, id) })}>{APP_WORDS[id]}</Tick>)}
    <P>{BULLYING.appHelp} <Outside href="https://reportharmfulcontent.com/">Report Harmful Content</Outside></P>
  </>;
}

function School(part: BullyingPart) {
  const { record, change, copy } = part;
  const { contacts, nation, stopped } = record;
  const review = reviewDate(record);
  const again = stopped === "no" || (stopped === null && contacts.complaint !== undefined);
  const further = nation && FURTHER[nation];
  return <>
    <Choice legend="Is anyone from your child’s school involved?" options={YES_NO} words={SCHOOL_WORDS} value={record.school}
      onChange={(school) => change({ school })} />
    {record.school === "no" && <P>{BULLYING.notSchool}</P>}
    {record.school === "yes" && <>
      <Choice legend="Where is the school?" options={FOUR_NATIONS} words={FOUR_NATION_WORDS} value={nation} onChange={(next) => change({ nation: next })} />
      {nation && <P>{SCHOOL_DUTY[nation]}</P>}
      <P>{BULLYING.who}</P>
      <P>{BULLYING.childSaysNo}</P>
      <P>{BULLYING.lead}</P>
      <P>{BULLYING.staff}</P>
      <P>{BULLYING.ask}</P>
      <P>{BULLYING.family}</P>
      <P>{BULLYING.holiday}</P>
      <ContactForm id="school" words={CONTACT_WORDS.school} reference={false} part={part} />
      {contacts.school && !contacts.complaint && stopped === null && <>
        <DateField key={`review-${copy}`} label="The day you agreed to look at it again" value={record.reviewOn} min={contacts.school.on}
          onChange={(reviewOn) => change({ reviewOn })} />
        {review?.from === "us" && <P>{BULLYING.ourDate}</P>}
        <Due label="Go back to the school on" on={review?.on ?? null} context="Go back to the school" />
      </>}
    </>}
    {record.school && <Choice legend="Has it stopped?" options={["none", ...YES_NO] as const} words={STOPPED_WORDS} value={stopped ?? "none"}
      onChange={(next) => change({ stopped: next === "none" ? null : next })} />}
    {record.school === "yes" && again && <>
      <h4>If it hasn’t stopped</h4>
      {nation ? <P>{COMPLAIN[nation]}</P> : <P>Choose where the school is to see what you can do.</P>}
      <P>{BULLYING.private}</P>
      <ContactForm id="complaint" words={CONTACT_WORDS.complaint} reference={false} part={part} />
      {contacts.complaint && <>
        <P>{BULLYING.answer}</P>
        <DateField key={`answer-${copy}`} label="The day they said you’d hear by" value={record.answerOn} min={contacts.complaint.on}
          onChange={(answerOn) => change({ answerOn })} />
        <Due label="The school should answer by" on={record.finalAnswer ? null : record.answerOn} context="School’s answer" />
        <Tick checked={record.finalAnswer} onChange={() => change({ finalAnswer: !record.finalAnswer })}>
          The school has given its final answer, and I’m still not happy with it.
        </Tick>
        {record.finalAnswer && further && <>
          <P>{further.text} <Outside href={further.url}>{further.link}</Outside></P>
          <ContactForm id="further" words={CONTACT_WORDS.further} part={part} />
        </>}
      </>}
    </>}
    {stopped === "no" && <Tick checked={record.settled} onChange={() => change({ settled: !record.settled })}>
      I don’t want to take this any further for now.
    </Tick>}
  </>;
}

function After({ record, change, today }: BullyingPart) {
  const home = record.home ?? record.nation;
  return <>
    <P className={styles.warning}><strong>{APPROVED.lifeAtRisk}</strong></P>
    <P>{COPIED.suicidal}</P>
    <P>{APPROVED.crisis}</P>
    <CheckIns ids={CHECK_INS} words={BULLYING_CHECK_INS} dateFor={(id) => checkInOn(record.startedOn, id)} ticked={record.checkIns} today={today}
      onToggle={(id) => change({ checkIns: toggled(record.checkIns, id) })} />
    <P>{BULLYING.childline}</P>
    <h4>For you</h4>
    <P>{BULLYING.parent}</P>
    {/* Stays on show once answered, so a wrong answer can be put right where it was given. */}
    <Choice legend="Where do you live?" options={FOUR_NATIONS} words={FOUR_NATION_WORDS} value={home} onChange={(next) => change({ home: next })} />
    {home && <P>{PARENT_LINE[home]}</P>}
  </>;
}

/** The facts to take to a meeting. */
function rows(record: BullyingRecord, today: string): Row[] {
  const { contacts, stopped, settled } = record;
  const over = stopped === "yes" || settled;
  const review = record.school !== "yes" || contacts.complaint || stopped !== null ? null : reviewDate(record);
  return [
    ...contactRows(CONTACTS, contacts, CONTACT_WORDS, ["school", "complaint"]),
    [review?.from === "school" ? "The day you agreed with the school" : "Go back to the school on", dated(review?.on)],
    ["The school should answer by", over || record.finalAnswer ? null : dated(record.answerOn)],
    ["The school has given its final answer", record.finalAnswer ? "Yes" : null],
    ["Has it stopped?", stopped && STOPPED_WORDS[stopped]],
    checkInRow(CHECK_INS, record.checkIns, (id) => checkInOn(record.startedOn, id), today),
  ];
}

export const bullying: Plan<BullyingRecord, BullyingStep, BullyingNextId> = {
  problem: "bullying", parse: parseBullying, empty: emptyBullying, changed: changedBullying, danger: COPIED.danger, notThis: BULLYING.notThis,
  begin: (startedOn) => ({ startedOn }),
  steps: BULLYING_STEPS, stepWords: BULLYING_STEP_WORDS, done: bullyingDone, answered: bullyingAnswered, next: nextBullying, nextWords: BULLYING_NEXT,
  actions: { police: callPolice },
  bodies: { listen: Listen, crime: Crime, keep: Keep, app: App, school: School, after: After },
  contactSteps: { police: "crime", school: "school", complaint: "school", further: "school" },
  rows, sources: BULLYING_SOURCES,
  sourceNote: <>Last checked 22 December 2026. The first steps come from our <Link href="/guides/cyberbullying">online bullying guide</Link> and <a href="/emergency">emergency signpost</a>. The rest comes from:</>,
};
