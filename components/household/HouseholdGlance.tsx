"use client";
import React, { useMemo } from "react";
import NextLink from "next/link";
import { sliceReaders } from "../../features/_shell/generated-state";
import { useMember } from "../../lib/member/browser";
import type { MemberSchema } from "../../lib/member/types";
import { AGE_BAND_LABELS, DEVICES } from "../../lib/household/catalogue";
import { allActions, buildPlan, nextReview } from "../../lib/household/plan";
import { modeLabel, modeOf, nightOf } from "../../lib/household/routine";
import { DEVICE_STATE_WORDS, deviceStatuses, uncoveredDevices } from "../../lib/household/device-status";
import { personLabel, type HouseholdMap, type PersonId } from "../../lib/household/state";
import { approved } from "../../lib/household/copy";
import { servedPath } from "../../lib/release";
import { useSharingHere } from "../../lib/sync/viewer";
import { householdDisplay, useLocalDay } from "./display";
import styles from "./glance.module.css";

const home = "/library/household";
const shortDay = (day: string) => new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export function HouseholdGlance({ baseSchema, childCard = false }: { baseSchema: MemberSchema; childCard?: boolean }) {
  if (!servedPath(home)) return null;
  // Keep the original, non-personalised route available during editorial review.
  if (!approved("dashboard")) return <section data-household-entry className={styles.glance}>
    <NextLink className="button button-primary" href={home}>Open your household</NextLink>
  </section>;
  return <SavedGlance baseSchema={baseSchema} childCard={childCard} />;
}

function SavedGlance({ baseSchema, childCard }: { baseSchema: MemberSchema; childCard: boolean }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const member = useMember(schema);
  const here = useSharingHere(true);
  const display = householdDisplay(member, here);
  const today = useLocalDay();
  if (display.view === "map") return <Glance map={display.map} viewer={display.viewer} childCard={childCard} today={today} />;
  return <section className={styles.glance} data-household-entry aria-busy={!here.loaded || !member.ready}>
    <h2>Your household</h2>
    {display.view === "empty" ? <>
      <p>Start with one person, choose a concern and add their devices. You can add other people later.</p>
      <NextLink href={home}>{approved("times") ? "Create a map to set phone times" : "Open your household"}</NextLink>
    </> : <NextLink href={home}>{display.view === "error"
      ? "We couldn’t read the saved plan. Open Household to restore it."
      : "Open Household to finish setting up sharing"}</NextLink>}
  </section>;
}

export function Glance({ map, viewer, today, childCard = false }: {
  map: HouseholdMap; viewer: PersonId | null; today: string; childCard?: boolean;
}) {
  if (!approved("dashboard") || !servedPath(home)) return null;
  const plan = buildPlan(map, today, allActions(map, viewer));
  const { reviewDue, deferred, next } = nextReview(map, plan, today);
  const first = plan.thisWeek[0];
  const mode = modeOf(map);
  const tonight = map.times?.[nightOf(today, mode)];
  const target = reviewDue ? "#check-in" : first ? "#this-week" : "";
  return <div className={styles.stack} data-household-entry>
    <section className={styles.today} aria-labelledby="today-heading">
      <p className={styles.eyebrow}>Today</p>
      <h2 id="today-heading">{reviewDue ? "Family check-in" : first ? first.title :
        <>Nothing to do today. Your next step returns on {shortDay(next)}</>}</h2>
      {deferred > 0 && <p>{deferred} set aside</p>}
      <NextLink className="button button-primary" href={home + target}>
        {reviewDue ? "Family check-in" : first ? "See this week’s steps" : "Open your household"}
      </NextLink>
    </section>
    <section className={styles.glance}>
      {approved("times") && <p>Phone times now: {modeLabel(mode).toLowerCase()} · {shortDay(today)} · {tonight && tonight !== "not-decided" ? tonight : "no time agreed yet"}</p>}
      <div className={styles.links}>
        {approved("times") && <NextLink href={home + "#routines"}>Change phone times</NextLink>}
        <NextLink href={home + "#the-map"}>Open the household map</NextLink>
        {approved("child") && childCard && map.people.some(p => p.role === "child") &&
          <NextLink href={home + "#child-cards"}>Open your child’s card</NextLink>}
      </div>
      <label className={styles.progress}>
        <span>{plan.done} of {plan.total} things done</span>
        <progress max={Math.max(plan.total, 1)} value={plan.done} />
      </label>
      <ul className={styles.tiles} aria-label="Everyone in your household">
        {map.people.map(person => <li key={person.k ?? person.id} className={styles.tile}>
          <h3>{personLabel(map, person, viewer)}</h3>
          {person.ageBand && <p>Age {AGE_BAND_LABELS[person.ageBand]}</p>}
          {deviceStatuses(plan, person).map(d => <p key={d.device} className={styles.device} data-state={d.state}>
            <span aria-hidden="true">▣ </span>{d.label} · {DEVICE_STATE_WORDS[d.state]}
            {d.state === "checked" && d.marked && " " + shortDay(d.marked)}
            {d.state === "checked" && d.nextLook && " · Review " + shortDay(d.nextLook)}
          </p>)}
          {uncoveredDevices(plan, person).map(device => <p key={device} className={styles.device}>
            <span aria-hidden="true">▣ </span>{DEVICES[device]} · No check recorded
          </p>)}
        </li>)}
      </ul>
    </section>
  </div>;
}
