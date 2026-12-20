"use client";
/**
 * The family dashboard's top: one thing to do today, a tile for each person, and how much of the plan is done.
 * Read-only. It reads the household map saved in this browser (lib/member/browser.ts) and sends nothing anywhere.
 * Every change happens on the household page, which handles sharing; this view only links there.
 */
import React, { useMemo } from "react";
import NextLink from "next/link";
import { sliceReaders } from "../../features/_shell/generated-state";
import { todayLocal } from "../../lib/first-phone/progress";
import { useMember } from "../../lib/member/browser";
import type { MemberSchema } from "../../lib/member/types";
import { AGE_BAND_LABELS } from "../../lib/household/catalogue";
import { allActions, buildPlan } from "../../lib/household/plan";
import { modeLabel, modeOf, tonightWords } from "../../lib/household/routine";
import { DEVICE_STATE_WORDS, deviceStatuses } from "../../lib/household/device-status";
import {
  MARKS_SLICE, OUTSIDE_VIEWER, SLICE, joinHousehold, personLabel, readHouseholdMap, readHouseholdMarks, viewerStands, type HouseholdMap, type PersonId,
} from "../../lib/household/state";
import { useSharingHere } from "../../lib/sync/viewer";
import styles from "./glance.module.css";

export function HouseholdGlance({ baseSchema, syncOn = false, syncPaused = false, childCard = false }: { baseSchema: MemberSchema; syncOn?: boolean; syncPaused?: boolean; childCard?: boolean }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready } = useMember(schema);
  const sharing = syncOn || syncPaused;
  const here = useSharingHere(sharing);
  const slices = state.version === 2 ? state.slices : {};
  const stored = slices[SLICE] === undefined ? null : readHouseholdMap(slices[SLICE]);
  const map = stored && joinHousehold(stored, slices[MARKS_SLICE] === undefined ? null : readHouseholdMarks(slices[MARKS_SLICE]));
  // On a shared plan, "You" is only said once this browser's adult has chosen who they are; until then nobody reads as "You".
  // A chosen person another adult has since removed no longer stands: nobody is "You" until this adult chooses again.
  const settled = !sharing || (here.loaded && !here.unknown && !here.unchosen && !here.waiting && (!map || viewerStands(map, here.viewer)));
  const viewer: PersonId | null = !settled ? OUTSIDE_VIEWER : sharing ? here.viewer : null;

  if (!ready) return <section className={`kw-glass ${styles.glance}`} aria-busy="true" aria-labelledby="glance-heading">
    <h2 id="glance-heading">Your household</h2>
    <p className={styles.muted}>Opening what’s saved in this browser…</p>
  </section>;

  if (!map) return <section className={`kw-glass ${styles.glance}`} aria-labelledby="glance-heading" data-household-entry>
    <h2 id="glance-heading">Start with your household map</h2>
    <p>Three questions draw your household: each person, their devices, apps and AI tools. Then this page shows one thing to do today, everyone’s phone times and how far your plan has come.</p>
    <NextLink className="button button-primary" href="/library/household">Draw your household map</NextLink>
  </section>;

  return <Glance map={map} viewer={viewer} childCard={childCard} />;
}

/** The dashboard view of a household map. `today` is the local day; exported for tests. */
export function Glance({ map, viewer, today = todayLocal(), childCard = false }: { map: HouseholdMap; viewer: PersonId | null; today?: string; childCard?: boolean }) {
  const plan = buildPlan(map, today, allActions(map, viewer));
  const first = plan.thisWeek[0];
  const openFor = (id: PersonId) => plan.actions.filter((a) => a.people.includes(id) && a.status !== "done" && a.status !== "later").length;
  return <div className={styles.stack} data-household-entry>
    <section className={`kw-glass ${styles.today}`} aria-labelledby="today-heading">
      <p className={styles.eyebrow}>Today</p>
      {first ? <>
        <h2 id="today-heading">{first.title}</h2>
        <p className={styles.muted}>About {first.minutes} {first.minutes === 1 ? "minute" : "minutes"}. {first.why}</p>
        <NextLink className="button button-primary" href="/library/household#this-week">Do it now</NextLink>
      </> : <>
        <h2 id="today-heading">Nothing is due this week</h2>
        <p className={styles.muted}>{plan.comingUp[0] ? `Next look: ${plan.comingUp[0].title}.` : "Your plan is up to date."}</p>
        <NextLink className="button button-secondary" href="/library/household">Open your household</NextLink>
      </>}
    </section>

    <section className={`kw-glass ${styles.glance}`} aria-labelledby="progress-heading">
      <div className={styles.head}>
        <h2 id="progress-heading">Your plan</h2>
        <span className={styles.muted}>Phone times now: {modeLabel(modeOf(map)).toLowerCase()}</span>
      </div>
      <label className={styles.progress}>
        <span><strong>{plan.done} of {plan.total}</strong> things done</span>
        <progress max={Math.max(plan.total, 1)} value={plan.done}>{plan.done} of {plan.total}</progress>
      </label>
      <ul className={styles.tiles} aria-label="Everyone in your household">
        {map.people.map((person) => {
          const open = openFor(person.id);
          const tonight = person.role === "older" ? undefined : tonightWords(map, person, today);
          return <li key={person.k ?? person.id} className={styles.tile}>
            <h3>{personLabel(map, person, viewer)}</h3>
            {person.ageBand && <p className={styles.muted}>Age {AGE_BAND_LABELS[person.ageBand]}</p>}
            {person.role !== "older" && <p>Tonight: {tonight ?? "no time agreed yet"}</p>}
            {deviceStatuses(plan, person).map((d) => <p key={d.device} className={styles.device} data-state={d.state}>
              {d.label}: {DEVICE_STATE_WORDS[d.state]}{d.nextLook ? `, next look ${shortDay(d.nextLook)}` : ""}
            </p>)}
            <p className={styles.muted}>{open === 0 ? "All done for now" : `${open} ${open === 1 ? "thing" : "things"} to do`}</p>
          </li>;
        })}
      </ul>
      <p className={styles.links}>
        <NextLink href="/library/household#routines">Change phone times</NextLink>
        <NextLink href="/library/household#the-map">Open the household map</NextLink>
        {/* The child's card is held: linked only where the household page shows it (preview site, LAUNCH_ALL). */}
        {childCard && map.people.some((p) => p.role === "child") && <NextLink href="/library/household#child-cards">Open your child’s card</NextLink>}
      </p>
    </section>
  </div>;
}

const shortDay = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
