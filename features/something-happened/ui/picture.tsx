"use client";

import React from "react";
import Link from "next/link";
import {
  changedPicture, CONTACTS, emptyPicture, KINDS, nextPicture, parsePicture, pictureAnswered, pictureDone, PICTURE_STEPS, removalDate, SCHOOL, schoolDate, TALK,
  type PictureNextId, type PictureRecord, type PictureStep,
} from "../logic/picture";
import { CHECK_INS, checkInOn, toggled, YES_NO } from "../logic/shared";
import { APPROVED } from "../words";
import { BULLYING, BULLYING_COPIED } from "../words-bullying";
import {
  DOWN_WORDS, KIND_WORDS, PICTURE, PICTURE_CHECK_INS, PICTURE_CONTACT_WORDS as CONTACT_WORDS, PICTURE_COPIED as COPIED, PICTURE_NEXT,
  PICTURE_SCHOOL_WORDS, PICTURE_SOURCES, PICTURE_STEP_WORDS, PRESSURE_WORDS, PRESSURES, TALK_WORDS,
} from "../words-picture";
import { Call, CheckIns, Choice, ContactForm, DateField, Due, Outside, P, Tick, type Part } from "./parts";
import { checkInRow, contactRows, dated, type Plan, type Row } from "./plan";
import styles from "./path.module.css";

type PicturePart = Part<PictureRecord>;

const warning = <P className={styles.warning}><strong>{COPIED.warning}</strong></P>;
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

const callPolice = <>
  <P className={styles.lead}>{BULLYING.police}</P>
  <Call number="101" />
  <P>{COPIED.neverSeen}</P>
  <P>{COPIED.stop}</P>
</>;

function What(part: PicturePart) {
  const { record, change } = part;
  return <>
    <P>{PICTURE.look}</P>
    <Choice legend="What kind of picture or video is it?" options={KINDS} words={KIND_WORDS} value={record.kind} onChange={(kind) => change({ kind })} />
    <P>Is any of this happening?</P>
    <ul className={styles.list}>{PRESSURES.map((item) => <li key={item}>{item}</li>)}</ul>
    <Choice legend="Threats, pressure or an adult" options={YES_NO} words={PRESSURE_WORDS} value={record.pressure}
      onChange={(pressure) => change({ pressure })} />
    {record.pressure === "yes" && <>
      {callPolice}
      <P>{PICTURE.advice}</P>
      <P>{PICTURE.notTheirFault}</P>
      <P>{COPIED.note}</P>
      <P>{BULLYING.adult}</P>
      <P>{PICTURE.ceop} <Outside href="https://www.ceop.police.uk/ceop-reporting/">CEOP</Outside>.</P>
      <ContactForm id="police" words={CONTACT_WORDS.police} part={part} />
    </>}
    {record.kind === "sexual" && <>
      <P>{COPIED.alone}</P>
      <P>{PICTURE.trouble}</P>
      <P className={styles.warning}>{PICTURE.passedOn}</P>
    </>}
  </>;
}

function Remove(part: PicturePart) {
  const { record, change } = part;
  const { kind, contacts, down } = record;
  return <>
    {kind !== "other" && warning}
    {kind === "sexual" && <><P><strong>{PICTURE.dontOpen}</strong></P><P>{COPIED.alone}</P></>}
    {kind === null && <P>Answer the first question in step 2 to see what to do.</P>}
    {kind === "sexual" && <>
      <P>{reportRemove} {COPIED.reportRemove} {COPIED.limits}</P>
      <P>{PICTURE.beside} {COPIED.sit} {PICTURE.fake}</P>
      <P>{COPIED.iwf} <Outside href="https://www.iwf.org.uk/en/uk-report/">IWF public reporting form</Outside>, {COPIED.iwfWhy}</P>
      <P>{PICTURE.noCopy}</P>
      <P><Outside href="https://takeitdown.ncmec.org/">Take It Down</Outside> {COPIED.takeItDown}</P>
    </>}
    {/* Written down first, because asking or reporting can make it disappear. */}
    {kind === "other" && <P>{COPIED.note}</P>}
    {kind === "other" && <P>{record.pressure === "no" ? PICTURE.ask : PICTURE.dontContact}</P>}
    {kind && <>
      <P>{COPIED.button}</P>
      {kind === "other" && <P>{PICTURE.harmful} <Outside href="https://reportharmfulcontent.com/">Report Harmful Content</Outside></P>}
      {!record.left && <ContactForm id="removal" words={CONTACT_WORDS.removal} reference={false} part={part} />}
      {contacts.removal && !record.left && <>
        {kind === "sexual" && down === null && <P>{PICTURE.time} {COPIED.locker}</P>}
        <Due label="Check again on" on={removalDate(record)} context="Check again" />
        <Choice legend="Is it down?" options={["none", ...YES_NO] as const} words={DOWN_WORDS} value={down ?? "none"}
          onChange={(next) => change({ down: next === "none" ? null : next })} />
        {down === "no" && <P>{PICTURE.again}</P>}
      </>}
      <Tick checked={record.left} onChange={() => change({ left: !record.left })}>
        We’ve done what we can for now, there’s nothing online to report, or my child doesn’t want to report it.
      </Tick>
      {record.left && <P>{PICTURE.leave}</P>}
    </>}
  </>;
}

function School(part: PicturePart) {
  const { record, change, copy } = part;
  const { contacts } = record;
  const review = schoolDate(record);
  return <>
    <Choice legend="Is anyone from your child’s school involved?" options={SCHOOL} words={PICTURE_SCHOOL_WORDS} value={record.school}
      onChange={(school) => change({ school })} />
    {(record.school === "yes" || record.school === "later") && <>
      <P>{PICTURE.now}</P>
      {/* An ordinary picture is bullying, so it starts with the class teacher and isn't a police matter by itself. */}
      {record.kind === "other" ? <><P>{BULLYING.who}</P><P>{BULLYING.childSaysNo}</P>{record.pressure === "yes" && <P>{BULLYING.lead}</P>}</>
        : <>{record.school === "yes" && <P>{PICTURE.schoolYes}</P>}<P>{PICTURE.schoolNo}</P></>}
      <P>{PICTURE.staff}</P>
    </>}
    {record.school === "yes" && <>
      {record.kind !== "other" && <P>If your child agrees, or any child may be unsafe, call the school and {COPIED.schoolWho}</P>}
      <P>{COPIED.schoolAsk}</P>
      <P>{BULLYING.holiday}</P>
      <ContactForm id="school" words={CONTACT_WORDS.school} reference={false} part={part} />
      {contacts.school && !record.schoolDone && <>
        <DateField key={`review-${copy}`} label="The day you agreed to look at it again" value={record.reviewOn} min={contacts.school.on}
          onChange={(reviewOn) => change({ reviewOn })} />
        {review?.from === "us" && <P>{PICTURE.ourReview}</P>}
        <Due label="Go back to the school on" on={review?.on ?? null} context="Go back to the school" />
      </>}
      <P>{PICTURE.bullying}</P>
    </>}
    {(record.school === "yes" || record.school === "later") && <Tick checked={record.schoolDone}
      onChange={() => change({ schoolDone: !record.schoolDone })}>The school part is finished.</Tick>}
  </>;
}

function After({ record, change, today }: PicturePart) {
  return <>
    <P className={styles.warning}><strong>{APPROVED.lifeAtRisk}</strong></P>
    <P>{BULLYING_COPIED.suicidal}</P>
    <P>{APPROVED.crisis}</P>
    <P>{COPIED.after}</P>
    <CheckIns ids={CHECK_INS} words={PICTURE_CHECK_INS} dateFor={(id) => checkInOn(record.startedOn, id)} ticked={record.checkIns} today={today}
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
    ["Check again on", dated(removalDate(record))],
    ["Is it down?", record.contacts.removal && record.down && DOWN_WORDS[record.down]],
    [review?.from === "school" ? "The day you agreed with the school" : "Go back to the school on", dated(review?.on)],
    checkInRow(CHECK_INS, record.checkIns, (id) => checkInOn(record.startedOn, id), today),
  ];
}

export const picture: Plan<PictureRecord, PictureStep, PictureNextId> = {
  problem: "picture", parse: parsePicture, empty: emptyPicture, changed: changedPicture, danger: BULLYING_COPIED.danger, notThis: PICTURE.notThis, keepNote: PICTURE.keepNote,
  begin: (startedOn) => ({ startedOn }),
  steps: PICTURE_STEPS, stepWords: PICTURE_STEP_WORDS, done: pictureDone, answered: pictureAnswered, next: nextPicture, nextWords: PICTURE_NEXT,
  actions: { police: callPolice, child: warning },
  bodies: { child: Child, what: What, remove: Remove, school: School, after: After },
  contactSteps: { police: "what", removal: "remove", school: "school" },
  rows, sources: PICTURE_SOURCES,
  sourceNote: <>Last checked 22 December 2026. Many lines come from our <a href="/emergency">emergency signpost</a> and <Link href="/guides/deepfake-of-your-child">guide to fake pictures</Link>. The rest comes from:</>,
};
