"use client";
/**
 * Wave 3, features 7 and 8 (approval group "w3-birthday").
 * - AgeUpCards: per child, what changes as they grow older (13, 16, 18), on the Today dashboard and the household page.
 * - BandReview: after the adult confirms a child's age band at its yearly check (the anniversary of the last
 *   confirmation, never a birthday), a short rules review for that child: phone times, apps, devices, next step.
 * Nothing new is stored. Adult-held: there is no child route or account, and nothing here reads a device.
 */
import NextLink from "next/link";
import React, { useState } from "react";
import { AGE_BAND_LABELS, APPS, DEVICES } from "../../lib/household/catalogue";
import { approved } from "../../lib/household/copy";
import { AGE_UP_GUIDE, INDEPENDENCE_TOOL, ageUpMoments, cardLines, bandCheckOn, bandPack, nextStepFor, nextThreshold, type AgeUpMoment } from "../../lib/household/age-up";
import { DEVICE_STATE_WORDS, deviceStatuses } from "../../lib/household/device-status";
import type { Plan } from "../../lib/household/plan";
import type { HouseholdMap, Person } from "../../lib/household/state";
import { servedPath } from "../../lib/release";
import { formatDay } from "./parts";
import styles from "./ageup.module.css";

const home = "/library/household";
const spoken = (time: string | undefined) => {
  if (!time || time === "not-decided") return "No time agreed yet";
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}${m ? "." + String(m).padStart(2, "0") : ""} ${h < 12 ? "am" : "pm"}`;
};

/**
 * Per-child age-up cards. `onPage` is true on the household page itself, where links stay on the page.
 * `dueOnly` (the Today dashboard) shows a child's card only while their yearly age check is due.
 */
export function AgeUpCards({ map, today, label, onPage = false, dueOnly = false }: {
  map: HouseholdMap; today: string; label: (person: Person) => string; onPage?: boolean; dueOnly?: boolean;
}) {
  if (!approved("w3-birthday")) return null;
  const moments = ageUpMoments(map, today).filter((moment) => !dueOnly || moment.checkDue);
  if (!moments.length) return null;
  return <section className={`kw-glass ${styles.ageUp}`} aria-labelledby="age-up">
    <header>
      <p className={styles.eyebrow}>Growing up</p>
      <h2 id="age-up" tabIndex={-1}>What changes as they grow older</h2>
      <p className={styles.muted}>A look ahead for the children shown here, so the rules can grow with them before the change arrives.</p>
    </header>
    <ul className={styles.cards}>
      {moments.map((moment) => <li key={moment.person.k ?? moment.person.id}>
        <Card moment={moment} who={label(moment.person)} onPage={onPage} />
      </li>)}
    </ul>
  </section>;
}

function Card({ moment: { person, card, checkDue }, who, onPage }: { moment: AgeUpMoment; who: string; onPage: boolean }) {
  const links = [
    servedPath(AGE_UP_GUIDE) && <NextLink key="guide" href={AGE_UP_GUIDE}>Read the age-up cards</NextLink>,
    servedPath(bandPack(card.band)) && <NextLink key="pack" href={bandPack(card.band)}>
      Open the age pack<span className="visually-hidden"> for ages {AGE_BAND_LABELS[card.band]}</span></NextLink>,
    servedPath(INDEPENDENCE_TOOL) && <NextLink key="tool" href={INDEPENDENCE_TOOL}>Plan a step towards more independence</NextLink>,
  ].filter(Boolean);
  return <article className={styles.card} data-threshold={card.threshold}>
    <span className={styles.number} aria-hidden="true">{card.threshold}</span>
    <div>
      <p className={styles.who}>{who} · Age {AGE_BAND_LABELS[person.ageBand!]}</p>
      <h3>{card.title}</h3>
      <ul className={styles.lines}>{cardLines(card).map((line) => <li key={line}>{line}</li>)}</ul>
      {checkDue && <p className={styles.due}>
        Their yearly age check is due, so confirm the band before you plan ahead.{" "}
        <NextLink href={(onPage ? "" : home) + "#check-in"}>Confirm the age band</NextLink>
      </p>}
      {links.length > 0 && <p className={styles.links}>{links}</p>}
    </div>
  </article>;
}

/** One review per child and confirmation, so a finished review never shows for the next child (Astra roll-96 Q06 J01-3). */
export const bandReviewKey = (person: Person) => `${person.k ?? person.id}:${person.bandOn ?? ""}`;

/** The short rules review that follows a confirmed age band. */
export function BandReview({ map, plan, person, label, onEdit, onClose }: {
  map: HouseholdMap; plan: Plan; person: Person; label: string; onEdit: () => void; onClose: () => void;
}) {
  const [finished, setFinished] = useState(false);
  if (!approved("w3-birthday") || person.role !== "child") return null;
  const familyTimes = approved("times");
  const school = familyTimes ? map.times?.school : person.away;
  const weekend = familyTimes ? map.times?.weekend : person.routine?.weekend;
  const next = nextStepFor(plan, person);
  const checkOn = bandCheckOn(person);
  const devices = deviceStatuses(plan, person);
  return <section className={`kw-glass ${styles.review}`} aria-labelledby="band-review">
    <p className={styles.eyebrow}>Age band confirmed · {label} · Age {AGE_BAND_LABELS[person.ageBand!]}</p>
    <h2 id="band-review" tabIndex={-1}>Now a short rules review</h2>
    {finished ? <>
      <p role="status">Rules reviewed for this year.{checkOn ? <> The next age check is on {formatDay(checkOn)}.</> : null}</p>
      <button type="button" className="button button-secondary" onClick={onClose}>Close the review</button>
    </> : <>
      <p className={styles.muted}>The band stays as it is for another year. Take five minutes to look at these rules with them, then pick up the next step.</p>
      <ol className={styles.reviewSteps}>
        <li>
          <h3>Phone times</h3>
          <p>School nights: {spoken(school)} · Weekends: {spoken(weekend)}</p>
          <p className={styles.muted}>Do these times still fit their age and their week?</p>
          {familyTimes && <a href="#routines">Change phone times</a>}
        </li>
        <li>
          <h3>Apps and games</h3>
          <p>{person.apps.length ? person.apps.map((a) => APPS[a].label).join(", ") : "None on the map yet"}</p>
          <p className={styles.muted}>Is each one still in use, and do its settings still suit their age band?</p>
        </li>
        <li>
          <h3>Devices</h3>
          {person.devices.length ? <ul className={styles.plain}>{person.devices.map((d) => {
            const status = devices.find((s) => s.device === d);
            return <li key={d}>{DEVICES[d]}{status ? ` · ${DEVICE_STATE_WORDS[status.state]}` : ""}</li>;
          })}</ul> : <p>None on the map yet</p>}
          <p className={styles.muted}>A new or handed-down device? Add it to the map, then check whether the plan includes a step for it.</p>
          <button type="button" className="button button-secondary" onClick={onEdit}>Update apps and devices on the map</button>
        </li>
        <li>
          <h3>Next step</h3>
          {next ? <p>{next.title} · About {next.minutes} min · <a href={plan.thisWeek.includes(next) ? "#this-week" : "#whole-plan"}>Go to the step</a></p>
            : <p>Nothing is open for them in the plan right now.{nextThreshold(person.ageBand) && <> <a href="#age-up">See what changes as they grow older</a></>}</p>}
        </li>
      </ol>
      <div className={styles.actions}>
        <button type="button" className="button button-primary" onClick={() => setFinished(true)}>We’ve reviewed the rules</button>
        <button type="button" className="button button-secondary" onClick={onClose}>Not now</button>
      </div>
    </>}
  </section>;
}
