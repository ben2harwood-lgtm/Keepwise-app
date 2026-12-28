"use client";

import React from "react";
import Link from "next/link";
import { PICTURE_HELP } from "../../../lib/safety/picture-help";
import {
  assessed, callsPolice, changedPicture, CONTACTS, emptyPicture, keepablePicture, KINDS, nextPicture, parsePicture, pictureAnswered, pictureDone, PICTURE_STEPS, removalDate, sameSchool, SCHOOL, schoolDate, TALK,
  type PictureNextId, type PictureRecord, type PictureStep,
} from "../logic/picture";
import { CHECK_INS, checkInOn, FOUR_NATIONS, toggled, YES_NO } from "../logic/shared";
import { APPROVED, KNOWN_WORDS } from "../words";
import { BULLYING, BULLYING_COPIED, COMPLAIN, FOUR_NATION_WORDS } from "../words-bullying";
import {
  ADVICE, DOWN_WORDS, KIND_WORDS, PICTURE, PICTURE_CHECK_INS, PICTURE_CONTACT_WORDS as CONTACT_WORDS, PICTURE_COPIED as COPIED, PICTURE_NEXT,
  PICTURE_SCHOOL_WORDS, PICTURE_SOURCES, PICTURE_STEP_WORDS, PRESSURE_WORDS, PRESSURES, TALK_WORDS,
} from "../words-picture";
import { SHARED } from "../words-shared";
import { longDay } from "../logic/days";
import { CheckIns, Choice, ContactForm, DateField, DontPay, Due, Earlier, Harmful, Hurting, Outside, P, Police, SchoolHelp, Threats, Tick, type Part } from "./parts";
import { checkInRow, contactRows, earlierRow, dated, type Plan, type Row } from "./plan";
import styles from "./path.module.css";

type PicturePart = Part<PictureRecord>;

const warning = <P className={styles.warning}><strong>{SHARED.warning}</strong></P>;
const reportRemove = <Outside href="https://www.childline.org.uk/info-advice/bullying-abuse-safety/online-mobile-safety/report-remove/">Report Remove</Outside>;

function Child({ record, change }: PicturePart) {
  return <>
    <div className={`${styles.warning} ${styles.stack}`}>
      <P><strong>{BULLYING.hurting}</strong></P>
      <P><strong>{APPROVED.lifeAtRisk}</strong></P>
      <P>{BULLYING_COPIED.suicidal}</P>
      <P>{APPROVED.crisis}</P>
    </div>
    <P>{COPIED.say}</P>
    <P>{COPIED.listen} {COPIED.secret}</P>
    {warning}
    <P>{PICTURE.childline}</P>
    {TALK.map((id) => <Tick key={id} checked={record.talk.includes(id)}
      onChange={() => change({ talk: toggled(record.talk, id) })}>{TALK_WORDS[id]}</Tick>)}
  </>;
}

const police = (ni = true) => <>
  <Police ni={ni}><P className={styles.lead}>{SHARED.police101} {COPIED.neverSeen}</P></Police>
  <P>{SHARED.noEvidence}</P>
  <P>{SHARED.policeShort}</P>
</>;
const meeting = <P className={styles.lead}>{SHARED.meeting}</P>;

function What(part: PicturePart) {
  const { record, change } = part;
  const { kind, pressure } = record;
  return <>
    {meeting}
    {warning}
    <P>{SHARED.ni101}</P>
    <P><strong>Threats, pressure or an adult</strong></P>
    <ul className={styles.list}>{PRESSURES.map((item) => <li key={item}>{item}</li>)}</ul>
    <Choice legend="Is any of this happening?" options={YES_NO} words={PRESSURE_WORDS} value={pressure} onChange={(next) => change({ pressure: next })} />
    {pressure === "yes" && <>
      {police(false)}
      <DontPay line={PICTURE_HELP.BLACKMAIL.ask} />
      <P>{SHARED.adult}</P>
    </>}
    <P>{PICTURE.look}</P>
    <Choice legend="What kind of picture or video is it?" options={KINDS} words={KIND_WORDS} value={kind} onChange={(next) => change({ kind: next })} />
    {kind === "sexual" && <>
      <P>{PICTURE.advice}</P>
      <ul className={styles.list}>{ADVICE.map((item) => <li key={item}>{item}</li>)}</ul>
      <Choice legend="Is any of this true?" options={YES_NO} words={PRESSURE_WORDS} value={record.advice} onChange={(advice) => change({ advice })} />
    </>}
    {callsPolice(record) && <>
      {pressure !== "yes" && police(false)}
      <Earlier calls={record.earlierPolice} onSame={!record.contacts.police && (() => change({
        contacts: { ...record.contacts, police: record.earlierPolice.at(-1)! }, earlierPolice: record.earlierPolice.slice(0, -1),
      }))} />
      {record.contacts.police && <Choice legend="Does your last police call cover everything that’s happening now?" options={YES_NO} words={KNOWN_WORDS} value={record.covered}
        onChange={(covered) => change({ covered })} />}
      <ContactForm key={`police-${record.earlierPolice.length}`} draft={`police-${record.earlierPolice.length}`} id="police" words={CONTACT_WORDS.police} part={part} />
    </>}
    {pressure === "yes" && <>
      <P>{COPIED.note}</P>
      <P>{SHARED.beforeCeop} {SHARED.ceop} <Outside href="https://www.ceop.police.uk/ceop-reporting/">CEOP</Outside>. {SHARED.notTwice}</P>
    </>}
    <P>{PICTURE.askAgain}</P>
    <P>{PICTURE.notTheirFault}</P>
    {kind === "sexual" && <>
      <P>{SHARED.alreadyHave}</P>
      <P>{PICTURE.trouble}</P>
      <P className={styles.warning}>{PICTURE.passedOn}</P>
    </>}
  </>;
}

function Remove(part: PicturePart) {
  const { record, change } = part;
  const { kind, contacts, down } = record;
  // Someone who opens this step first might report the post before getting help with a threat.
  if (!assessed(record)) return <>
    {warning}
    <P><strong>{PICTURE.assess}</strong></P>
  </>;
  return <>
    {kind === "sexual" && <>
      {warning}
      <P>{SHARED.alreadyHave}</P>
      <P>{BULLYING.police}</P>
      <P>{SHARED.ni101}</P>
      <P>{reportRemove} {SHARED.reportRemove} {COPIED.limits}</P>
      <P>{PICTURE.beside} {COPIED.sit}</P>
      <P><Outside href="https://takeitdown.ncmec.org/">Take It Down</Outside> {SHARED.takeItDown} {SHARED.ownCopy}</P>
      <P>{SHARED.iwf} <Outside href="https://www.iwf.org.uk/en/uk-report/">{SHARED.iwfLink}</Outside>. {SHARED.iwfWhy} {PICTURE.yourReport}</P>
      <P>{SHARED.noAddress}</P>
    </>}
    {/* Written down first, because asking or reporting can make it disappear. */}
    {kind === "other" && <P>{COPIED.note}</P>}
    {kind === "other" && <P>{BULLYING.police}</P>}
    <P>{COPIED.button}</P>
    <P>{PICTURE.ask}</P>
    {kind === "other" && <Harmful first={SHARED.harmfulPicture} />}
    {!record.left && <ContactForm id="removal" words={CONTACT_WORDS.removal} reference={false} part={part} />}
    {contacts.removal && !record.left && <>
      {kind === "sexual" && down === null && <P>{PICTURE.time}</P>}
      <Due label="Suggested day to check" on={removalDate(record)} context="Check again" />
      {down === null && <P>{PICTURE.suggested}</P>}
      <Choice legend="Is it down?" options={["none", ...YES_NO] as const} words={DOWN_WORDS} value={down ?? "none"}
        onChange={(next) => change({ down: next === "none" ? null : next })} />
      {down === "no" && <P>{PICTURE.again}{kind === "sexual" && ` ${PICTURE.againRemove}`}</P>}
    </>}
    <Tick checked={record.left} onChange={() => change({ left: !record.left })}>
      We’ve done what we can for now, there’s nothing online to report, or my child doesn’t want to report it.
    </Tick>
    {record.left && <>
      <P>{PICTURE.paused}</P>
      <button type="button" className="button button-secondary" onClick={() => change({ left: false, down: contacts.removal ? "no" : null })}>Report another post</button>
    </>}
  </>;
}

function School(part: PicturePart) {
  const { record, change } = part;
  const { contacts, school } = record;
  const review = schoolDate(record);
  return <>
    <Choice legend="Is anyone from your child’s school involved?" options={SCHOOL} words={PICTURE_SCHOOL_WORDS} value={school}
      onChange={(next) => change({ school: next })} />
    {(school === "yes" || school === "later") && <>
      <SchoolHelp sexual={record.kind !== "other"} />
      <h4>What to ask</h4>
      <P>{COPIED.schoolAsk}</P>
      {record.earlierSchool.map((call, index) => <P key={index}>You also told the school on {longDay(call.on)}. Tell them about anything new.</P>)}
      {record.earlierSchool.length > 0 && !contacts.school && <P><button type="button" className="button button-secondary"
        onClick={() => change(sameSchool(record))}>{PICTURE.sameTalk}</button></P>}
      <ContactForm key={`school-${record.earlierSchool.length}`} id="school" draft={`school-${record.earlierSchool.length}`} words={CONTACT_WORDS.school} reference={false} part={part} />
      {contacts.school && callsPolice(record) && <Choice legend="Does the school know about everything that’s happening now?" options={YES_NO} words={KNOWN_WORDS} value={record.schoolKnows}
        onChange={(schoolKnows) => change({ schoolKnows })} />}
      {contacts.school && !record.schoolDone && <>
        <DateField label="The day you agreed to look at it again" value={record.reviewOn} min={contacts.school.on}
          onChange={(reviewOn) => change({ reviewOn })} />
        {review?.from === "us" && <P>{PICTURE.ourReview}</P>}
        <Due label="Go back to the school on" on={review?.on ?? null} context="Go back to the school" />
      </>}
      <details className={styles.more}>
        <summary>{PICTURE.bullying}</summary>
        <P><strong>{BULLYING.involved}</strong></P>
        {FOUR_NATIONS.map((nation) => <P key={nation}><strong>{FOUR_NATION_WORDS[nation]}.</strong> {COMPLAIN[nation]}</P>)}
        <P>{BULLYING.private}</P>
      </details>
      {/* A child's "not yet" can't close this while someone may be hurting them. */}
      {!contacts.school && !assessed(record) && <P>{PICTURE.unsafeFirst}</P>}
      {(contacts.school || (assessed(record) && record.pressure !== "yes")) && <Tick checked={record.schoolDone}
        onChange={() => change({ schoolDone: !record.schoolDone })}>The school part is finished.</Tick>}
    </>}
  </>;
}

function After({ record, change, today }: PicturePart) {
  return <>
    <P className={styles.warning}><strong>{APPROVED.lifeAtRisk}</strong></P>
    <P>{BULLYING_COPIED.suicidal}</P>
    <P>{APPROVED.crisis}</P>
    <P>{COPIED.after}</P>
    <CheckIns ids={CHECK_INS} words={PICTURE_CHECK_INS} dateFor={(id) => checkInOn(record.startedOn, id)} ticked={record.checkIns} today={today }
      onToggle={(id) => change({ checkIns: toggled(record.checkIns, id) })} />
    <P>{PICTURE.childline}</P>
    <h4>For you</h4>
    <P>{COPIED.nspcc}</P>
  </>;
}

/** Says nothing about what the picture shows, because paper can be found. */
function rows(record: PictureRecord, today: string): Row[] {
  const review = schoolDate(record);
  return [
    ...contactRows(CONTACTS, record.contacts, CONTACT_WORDS, ["removal", "school"]),
    ["Called the police before", earlierRow(record.earlierPolice)],
    ["Told the school before", earlierRow(record.earlierSchool)],
    ["Check again on", dated(removalDate(record))],
    ["Is it down?", record.contacts.removal && record.down && DOWN_WORDS[record.down]],
    [review?.from === "school" ? "The day you agreed with the school" : "Go back to the school on", dated(review?.on)],
    checkInRow(CHECK_INS, record.checkIns, (id) => checkInOn(record.startedOn, id), today),
  ];
}

export const picture: Plan<PictureRecord, PictureStep, PictureNextId> = {
  problem: "picture", parse: parsePicture, keepable: keepablePicture, asking: (record) => !assessed(record) && !callsPolice(record), empty: emptyPicture, changed: changedPicture, first: <>{meeting}<Hurting /></>, notThis: <Threats />, keepNote: PICTURE.keepNote, neverKept: PICTURE.askAgain,
  begin: (startedOn) => ({ startedOn }),
  steps: PICTURE_STEPS, stepWords: PICTURE_STEP_WORDS, done: pictureDone, answered: pictureAnswered, next: nextPicture, nextWords: PICTURE_NEXT,
  actions: { what: <>{meeting}{warning}</>, police: <>{meeting}{warning}{police()}</>, "police-again": <>{meeting}{police()}</>, child: warning },
  bodies: { child: Child, what: What, remove: Remove, school: School, after: After },
  contactSteps: { police: "what", removal: "remove", school: "school" },
  rows, sources: PICTURE_SOURCES,
  sourceNote: <>Last checked 22 December 2026. Many lines come from our <a href="/emergency">emergency signpost</a> and <Link href="/guides/picture-help">guide to fake pictures</Link>. The rest comes from:</>,
};
