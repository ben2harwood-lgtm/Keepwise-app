"use client";

import React from "react";
import Link from "next/link";
import { BULLYING_HELP } from "../../../lib/safety/picture-help";
import {
  APP, bullyingAnswered, bullyingDone, BULLYING_STEPS, changedBullying, CONTACTS, emptyBullying, ENDED, KEEP, nextBullying, over, parseBullying, reviewDate, TALK,
  type BullyingNextId, type BullyingRecord, type BullyingStep,
} from "../logic/bullying";
import { CHECK_INS, checkInOn, FOUR_NATIONS, toggled, YES_NO } from "../logic/shared";
import { APPROVED, KNOWN_WORDS } from "../words";
import {
  APP_WORDS, BULLYING, BULLYING_CHECK_INS, BULLYING_CONTACT_WORDS as CONTACT_WORDS, BULLYING_COPIED as COPIED, BULLYING_NEXT, BULLYING_SOURCES,
  BULLYING_STEP_WORDS, COMPLAIN, CRIME_WORDS, ENDED_WORDS, FOUR_NATION_WORDS, FURTHER, KEEP_WORDS, PARENT_LINE, SCHOOL_DUTY, SCHOOL_WORDS,
  STOPPED_WORDS, TALK_WORDS,
} from "../words-bullying";
import { CRIMES, SHARED } from "../words-shared";
import { CheckIns, Choice, ContactForm, DateField, DontPay, Due, Earlier, Harmful, Hurting, Outside, P, Police, SchoolHelp, Threats, Tick, type Part } from "./parts";
import { checkInRow, contactRows, earlierRow, dated, type Plan, type Row } from "./plan";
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

const police = (ni = true) => <>
  <Police ni={ni}><P className={styles.lead}>{SHARED.police101} {SHARED.noEvidence}</P></Police>
  <P>{SHARED.policeShort}</P>
</>;
const meeting = <P className={styles.lead}>{SHARED.meeting}</P>;

function Crime(part: BullyingPart) {
  const { record, change } = part;
  return <>
    {meeting}
    <P>{SHARED.ni101}</P>
    <P>{BULLYING.crime}</P>
    <ul className={styles.list}>{CRIMES.map((crime) => <li key={crime}>{crime}</li>)}</ul>
    <P>{SHARED.notSure}</P>
    <Choice legend="Is any of this happening?" options={YES_NO} words={CRIME_WORDS} value={record.crime} onChange={(crime) => change({ crime })} />
    {record.crime === "yes" && <>
      {police(false)}
      <DontPay line={BULLYING_HELP.BLACKMAIL.ask} />
      <Earlier calls={record.earlierPolice} onSame={!record.contacts.police && (() => change({
        contacts: { ...record.contacts, police: record.earlierPolice.at(-1)! }, earlierPolice: record.earlierPolice.slice(0, -1),
      }))} />
      {record.contacts.police && <Choice legend="Does your last police call cover everything that’s happening now?" options={YES_NO} words={KNOWN_WORDS} value={record.covered}
        onChange={(covered) => change({ covered })} />}
      <ContactForm key={`police-${record.earlierPolice.length}`} draft={`police-${record.earlierPolice.length}`} id="police" words={CONTACT_WORDS.police} part={part} />
    </>}
    {record.crime === "no" && <P>{SHARED.notCrime} {BULLYING.writeFirst}</P>}
    <P className={styles.warning}>{SHARED.adult} {SHARED.police999} {SHARED.police101}</P>
    <P>{SHARED.otherWorry}</P>
    <P>{BULLYING.nspcc}</P>
  </>;
}

function Keep({ record, change }: BullyingPart) {
  return <>
    <P className={styles.warning}><strong>{SHARED.warning}</strong> {SHARED.alreadyHave}</P>
    <P>{SHARED.dontShow}</P>
    <P>{SHARED.ni101}</P>
    <P>{BULLYING.comingBack}</P>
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
    <P>{BULLYING.police}</P>
    {APP.map((id) => <Tick key={id} checked={record.app.includes(id)}
      onChange={() => change({ app: toggled(record.app, id) })}>{APP_WORDS[id]}</Tick>)}
    <Harmful first={SHARED.harmfulBullying} />
  </>;
}

function School(part: BullyingPart) {
  const { record, change } = part;
  const { contacts, nation, stopped } = record;
  const review = reviewDate(record);
  const again = stopped === "no" || contacts.complaint !== undefined;
  const further = nation && FURTHER[nation];
  return <>
    <Choice legend="Is anyone from your child’s school involved?" options={YES_NO} words={SCHOOL_WORDS} value={record.school}
      onChange={(school) => change({ school })} />
    {record.school === "no" && <><P>{SHARED.ni101}</P><P>{BULLYING.notSchool}</P></>}
    {/* Also asked for a complaint already made, because who comes next depends on it. */}
    {(record.school === "yes" || contacts.complaint) && <Choice legend="Where is the school?" options={FOUR_NATIONS} words={FOUR_NATION_WORDS} value={nation} onChange={(next) => change({ nation: next })} />}
    {record.school === "yes" && <>
      {nation && <P>{SCHOOL_DUTY[nation]}</P>}
      <SchoolHelp />
      <h4>What to ask</h4>
      <P>{BULLYING.ask}</P>
      <P>{BULLYING.family}</P>
      <ContactForm id="school" words={CONTACT_WORDS.school} reference={false} max={contacts.complaint?.on} part={part} />
      {contacts.school && !contacts.complaint && stopped === null && <>
        <DateField label="The day you agreed to look at it again" value={record.reviewOn} min={contacts.school.on}
          onChange={(reviewOn) => change({ reviewOn })} />
        {review?.from === "us" && <P>{BULLYING.ourDate}</P>}
        <Due label="Go back to the school on" on={review?.on ?? null} context="Go back to the school" />
      </>}
    </>}
    {record.school && <Choice legend="Has it stopped?" options={["none", ...YES_NO] as const} words={STOPPED_WORDS} value={stopped ?? "none"}
      onChange={(next) => change({ stopped: next === "none" ? null : next })} />}
    {(contacts.complaint || (record.school === "yes" && again)) && <>
      <h4>If it hasn’t stopped</h4>
      <P className={styles.warning}>{BULLYING.involved}</P>
      {nation ? <P>{COMPLAIN[nation]}</P> : <P>Choose where the school is to see what you can do.</P>}
      <P>{BULLYING.private}</P>
      <ContactForm id="complaint" words={CONTACT_WORDS.complaint} reference={false} min={contacts.school?.on} max={contacts.further?.on} part={part} />
      {contacts.complaint && <>
        <P>{BULLYING.answer}</P>
        <DateField label="The day they said you’d hear by" value={record.answerOn} min={contacts.complaint.on}
          onChange={(answerOn) => change({ answerOn })} />
        <Due label="The school should answer by" on={record.finalAnswer ? null : record.answerOn} context="School’s answer" />
        <Tick checked={record.finalAnswer} onChange={() => change({ finalAnswer: !record.finalAnswer })}>
          The school has given its final answer, and I’m still not happy with it.
        </Tick>
        {record.finalAnswer && further && <>
          <P>{further.text} <Outside href={further.url}>{further.link}</Outside></P>
          <ContactForm id="further" words={CONTACT_WORDS.further} min={contacts.complaint.on} part={part} />
          <P>{BULLYING.further}</P>
          {contacts.further && <DateField label="The day whoever you took it to said you’d hear by" value={record.furtherOn} min={contacts.further.on}
            onChange={(furtherOn) => change({ furtherOn })} />}
          <Due label="You should hear by" on={record.furtherOn} context="Answer about your complaint" />
        </>}
      </>}
    </>}
    {(stopped === "no" || contacts.complaint) && <Choice legend="Is this over for you?" options={["none", ...ENDED] as const} words={ENDED_WORDS} value={record.ended ?? "none"}
      onChange={(next) => change({ ended: next === "none" ? null : next })} />}
  </>;
}

function After({ record, change, today }: BullyingPart) {
  const home = record.home ?? record.nation;
  return <>
    <P className={styles.warning}><strong>{APPROVED.lifeAtRisk}</strong></P>
    <P>{COPIED.suicidal}</P>
    <P>{APPROVED.crisis}</P>
    <CheckIns ids={CHECK_INS} words={BULLYING_CHECK_INS} dateFor={(id) => checkInOn(record.startedOn, id)} ticked={record.checkIns} today={today }
      onToggle={(id) => change({ checkIns: toggled(record.checkIns, id) })} />
    <P>{BULLYING.childline}</P>
    <h4>For you</h4>
    <P>{BULLYING.parent} {SHARED.hours}</P>
    {/* Stays on show once answered, so a wrong answer can be put right where it was given. */}
    <Choice legend="Where do you live?" options={FOUR_NATIONS} words={FOUR_NATION_WORDS} value={home} onChange={(next) => change({ home: next })} />
    {home && <P>{PARENT_LINE[home]}</P>}
  </>;
}

/** The facts to take to a meeting. */
function rows(record: BullyingRecord, today: string): Row[] {
  const { contacts, stopped } = record;
  const review = record.school !== "yes" || contacts.complaint || stopped !== null ? null : reviewDate(record);
  return [
    ...contactRows(CONTACTS, contacts, CONTACT_WORDS, ["school", "complaint"]),
    ["Called the police before", earlierRow(record.earlierPolice)],
    [review?.from === "school" ? "The day you agreed with the school" : "Go back to the school on", dated(review?.on)],
    ["The school should answer by", over(record) || record.finalAnswer ? null : dated(record.answerOn)],
    ["The school has given its final answer", record.finalAnswer ? "Yes" : null],
    ["You should hear by", over(record) ? null : dated(record.furtherOn)],
    ["Has it stopped?", stopped && STOPPED_WORDS[stopped]],
    checkInRow(CHECK_INS, record.checkIns, (id) => checkInOn(record.startedOn, id), today),
  ];
}

export const bullying: Plan<BullyingRecord, BullyingStep, BullyingNextId> = {
  problem: "bullying", parse: parseBullying, empty: emptyBullying, changed: changedBullying, first: <>{meeting}<Hurting /></>,
  notThis: <><Threats /> {BULLYING.sexual} {BULLYING.grooming} <a href="/emergency#grooming">{BULLYING.help}</a></>,
  begin: (startedOn) => ({ startedOn }),
  steps: BULLYING_STEPS, stepWords: BULLYING_STEP_WORDS, done: bullyingDone, answered: bullyingAnswered, next: nextBullying, nextWords: BULLYING_NEXT,
  actions: { crime: meeting, police: <>{meeting}{police()}</>, "police-again": <>{meeting}{police()}</> },
  bodies: { listen: Listen, crime: Crime, keep: Keep, app: App, school: School, after: After },
  contactSteps: { police: "crime", school: "school", complaint: "school", further: "school" },
  rows, sources: BULLYING_SOURCES,
  sourceNote: <>Last checked 22 December 2026. The first steps come from our <Link prefetch={false} href="/guides/cyberbullying">online bullying guide</Link> and <a href="/emergency">emergency signpost</a>. The rest comes from:</>,
};
