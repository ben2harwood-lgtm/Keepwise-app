"use client";
import React, { useEffect, useMemo, useState, type ReactNode } from "react";
import { openProblem } from "../../features/something-happened/open";
import NextLink from "next/link";
import { sliceReaders } from "../../features/_shell/generated-state";
import { MEMBER_CHANGE_EVENT, useMember } from "../../lib/member/browser";
import { checkMember } from "../../lib/household/browser-privacy";
import { sameTabClick } from "../../lib/household/concern";
import type { MemberSchema } from "../../lib/member/types";
import { AGE_BAND_LABELS, DEVICES, SPEND_RULES } from "../../lib/household/catalogue";
import { allActions, bandsToConfirm, buildPlan, checkInState, nextReview, yearlyCheckIn, type Pillar } from "../../lib/household/plan";
import { TIMES_STEP, aimAtStep, todaySteps } from "../../lib/household/today";
import { modeLabel, modeOf, nightOf } from "../../lib/household/routine";
import { DEVICE_STATE_WORDS, deviceStatuses, uncoveredDevices } from "../../lib/household/device-status";
import { personLabel, personPhrase, type HouseholdMap, type Person, type PersonId } from "../../lib/household/state";
import { approved } from "../../lib/household/copy";
import { YEARLY } from "../../lib/household/yearly-copy";
import { AgeUpCards } from "./AgeUp";
import { ACADEMY_SLICE, EMPTY_ACADEMY, readAcademyProgress, type AcademyProgress } from "../../lib/academy/progress";
import { LearnRow } from "./LearnRow";
import { servedPath } from "../../lib/release";
import { useSharingHere } from "../../lib/sync/viewer";
import { sharingHeld } from "../../lib/sync/held";
import { householdDisplay, useLocalDay } from "./display";
import { SPENDING_TOOL } from "./SchoolLink";
import { FindRow } from "./FindRow";
import { searchForHousehold } from "../../lib/member/menu";
import { DESIGN_CHANGES, type DesignChanges } from "../../lib/household/design-changes";
import type { SearchEntry } from "../../features/library-search/search";
import styles from "./glance.module.css";

const home = "/library/household";
const longDay = (day: string) => new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const shortDay = (day: string) => new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/**
 * Slots for features that open separately (each passes its part only once its own feature is open):
 * - `problem`: Something's happened (features/something-happened/open.ts, openProblem(today)): a kept problem that
 *   isn't finished, and the day of its next step (null: now). Today never names the problem or the step.
 * - `updates`: the family updates line, after "This week". Hidden whenever the problem line shows, and always on day one
 *   (the day the household map was made): placement plan rule 3, "never on day one". See updatesShown.
 * - `evening`: with the menu group open and design switch eveningBesideTimes on, the two calmer-evening links
 *   (app/library/page.tsx) sit beside Our phone times
 *   instead of in their own panel lower down. Without a map, they stay in a small panel of their own.
 */
export interface TodaySlots {
  problem?: { on: string | null } | null;
  updates?: ReactNode;
  /** The open pages Find a guide or tool searches (features/library-search, loadSearchIndex). Shown with group "search". */
  search?: readonly SearchEntry[];
  evening?: ReactNode;
}
export const PROBLEM_HREF = "/library/x/something-happened";

/** The family updates slot stays empty on day one (the map's madeOn day, or earlier) and while the problem line shows. */
export const updatesShown = (map: Pick<HouseholdMap, "madeOn">, today: string, problemShown: boolean) => !problemShown && today > map.madeOn;

export function HouseholdGlance({ baseSchema, childCard = false, problem, updates, search, evening }: { baseSchema: MemberSchema; childCard?: boolean } & TodaySlots) {
  if (!servedPath(home)) return <EveningPanel links={evening} />;
  // Keep the original, non-personalised route available during editorial review.
  if (!approved("dashboard")) return <><section data-household-entry className={`kw-glass ${styles.glance}`}>
    <NextLink className="button button-primary" href={home}>Open your household</NextLink>
  </section><EveningPanel links={evening} /></>;
  return <SavedGlance baseSchema={baseSchema} childCard={childCard} problem={problem} updates={updates} search={search} evening={evening} />;
}

/** The calmer-evening links on their own, where there is no Our phone times to sit beside. */
function EveningPanel({ links }: { links?: ReactNode }) {
  if (!links) return null;
  return <section className={`kw-glass ${styles.evening}`} aria-labelledby="evening-heading">
    <h2 id="evening-heading" className={styles.eyebrow}>Make room for a calmer evening</h2>
    {links}
  </section>;
}

function SavedGlance({ baseSchema, childCard, problem, updates, search, evening }: { baseSchema: MemberSchema; childCard: boolean } & TodaySlots) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const member = useMember(schema);
  const here = useSharingHere(true);
  const display = householdDisplay(member, here);
  const today = useLocalDay();
  const slices = member.state.version === 2 ? member.state.slices : {};
  const academy = (slices[ACADEMY_SLICE] === undefined ? null : readAcademyProgress(slices[ACADEMY_SLICE])) ?? EMPTY_ACADEMY;
  const kept = useKeptProblem(problem, member.ready, today);
  if (display.view === "map") return <Glance map={display.map} viewer={display.viewer} childCard={childCard} today={today} academy={academy}
    lessons={member.state.lessons} problem={kept} updates={updates} search={search} evening={evening} />;
  return <><section className={`kw-glass ${styles.glance}`} data-household-entry aria-busy={!here.loaded || !member.ready} aria-labelledby="household-entry">
    <h2 id="household-entry">Your household</h2>
    {display.view === "empty" ? <>
      <p>Start with one person, choose a concern and add their devices. You can add other people later.</p>
      <NextLink href={home}>{approved("times") ? "Create a map to set phone times" : "Open your household"}</NextLink>
    </> : <NextLink href={home}>{display.view === "error"
      ? "We couldn’t read the saved plan. Open Household to restore it."
      // While the page is still checking, or while sharing is held off, nothing about sharing may show.
      : display.view === "checking" || sharingHeld() ? "Open your household"
      : "Open Household to finish setting up sharing"}</NextLink>}
  </section><EveningPanel links={evening} /></>;
}

/**
 * The Something's happened line's record (Astra B01 J01-1, B05 J05-15): read in this browser, for the signed-in adult,
 * once the line's wording (problem-line) and the feature are both open. Only the next step's day comes back, never the
 * problem or the step. Closed: nothing is read. A `problem` passed in by the page wins.
 */
function useKeptProblem(problem: TodaySlots["problem"], ready: boolean, today: string): TodaySlots["problem"] {
  const open = approved("problem-line") && !!servedPath(PROBLEM_HREF);
  const [kept, setKept] = useState<TodaySlots["problem"]>(null);
  useEffect(() => {
    // Read again whenever records or saved choices change, here or in another tab, and the tab comes back into view, so
    // a cleared or finished record's reminder goes; nothing shows once the account can't be checked (Astra R40 J01-8).
    if (!open || problem !== undefined || !ready) { setKept(null); return; }
    const read = () => {
      try { checkMember(); setKept(openProblem(today)); } catch { setKept(null); }
    };
    const shown = () => { if (document.visibilityState === "visible") read(); };
    read();
    window.addEventListener("storage", read);
    window.addEventListener(MEMBER_CHANGE_EVENT, read);
    window.addEventListener("pageshow", read);
    document.addEventListener("visibilitychange", shown);
    return () => {
      window.removeEventListener("storage", read);
      window.removeEventListener(MEMBER_CHANGE_EVENT, read);
      window.removeEventListener("pageshow", read);
      document.removeEventListener("visibilitychange", shown);
    };
  }, [open, problem, ready, today]);
  return problem !== undefined ? problem : open ? kept : undefined;
}

/** "21:30" as people say it on the dashboard: "9.30 pm". */
export function spokenTime(time: string) {
  const [h, m] = time.split(":").map(Number);
  const hour = h % 12 || 12;
  return `${hour}${m ? "." + String(m).padStart(2, "0") : ""} ${h < 12 ? "am" : "pm"}`;
}
const TONIGHT = { school: "School night", weekend: "Weekend", holiday: "Holiday" } as const;
const agreed = (time: string | undefined) => time && time !== "not-decided" ? time : undefined;

/** Line icons for a step, by what kind of step it is (spot a risk, set something up, grow together). */
const PILLAR_ICONS: Record<Pillar, ReactNode> = {
  spot: <><path d="M4 6h16v10H9l-5 4z" /><path d="M9 11l2 2 4-4" /></>,
  setup: <><rect x="7" y="3" width="10" height="18" rx="2.5" /><path d="M11 18h2" /></>,
  grow: <><circle cx="9" cy="9" r="3" /><circle cx="16" cy="10" r="2.5" /><path d="M3.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5M14 15c2.6-.4 5 .9 5.8 4" /></>,
};
function StepIcon({ pillar }: { pillar: Pillar }) {
  return <span className={styles.stepIcon} data-pillar={pillar} aria-hidden="true"><svg viewBox="0 0 24 24">{PILLAR_ICONS[pillar]}</svg></span>;
}

/**
 * Picture tiles under the plan, in the order they show. Only pages switched on in this release appear, and only three
 * fit: `rank` decides which three, so Look closer takes a free place but never pushes the Guides tile off.
 */
const TILES = [
  { href: "/code-word", picture: "scam", title: "Family code word", text: "For calls and messages that feel wrong", rank: 1 },
  // Wave 3 (w3-look-closer): short "look closer" rounds from the academy's Spot the fakes cards.
  { href: "/library/academy/look-closer", picture: "scam", title: "Look closer", text: "Practise pausing before you tap or pay", group: "w3-look-closer", rank: 4 },
  { href: "/library/practice", picture: "book", title: "Learning", text: "Practise a conversation", rank: 2 },
  { href: "/research", picture: "research", title: "Research", text: "Studies explained", rank: 5 },
  { href: "/library/platforms", picture: "research", title: "Guides", text: "Apps, devices and consoles", rank: 3 },
] as const;
type Tile = (typeof TILES)[number];
export function shownTiles(open: (tile: Tile) => boolean = (t) => !!servedPath(t.href) && (!("group" in t) || approved(t.group))) {
  const chosen = TILES.filter(open).sort((a, b) => a.rank - b.rank).slice(0, 3);
  return TILES.filter((t) => chosen.includes(t));
}

export function Glance({ map, viewer, today, childCard = false, academy = EMPTY_ACADEMY, lessons, problem, updates, search, evening, design = DESIGN_CHANGES }: {
  map: HouseholdMap; viewer: PersonId | null; today: string; childCard?: boolean; academy?: AcademyProgress;
  lessons?: Readonly<Record<string, string>>;
  /** Design changes waiting for Ben (lib/household/design-changes.ts). Tests and Ben's pictures pass their own. */
  design?: DesignChanges;
} & TodaySlots) {
  if (!approved("dashboard") || !servedPath(home)) return null;
  const plan = buildPlan(map, today, allActions(map, viewer), undefined, design);
  const { reviewDue, deferred, next } = nextReview(map, plan, today);
  const mode = modeOf(map);
  const night = nightOf(today, mode);
  const tonight = agreed(map.times?.[night]);
  const school = agreed(map.times?.school);
  const weekend = agreed(map.times?.weekend);
  const checkIn = checkInState(map, today);
  const fuller = approved("yearly-check-in");
  const yearlyNow = fuller && yearlyCheckIn(map, today);
  const yearlyNext = fuller && yearlyCheckIn(map, checkIn.dueOn);
  // No check-in is due, only a child's age group: Today asks about each one, as the household page does.
  const ageGroups = fuller && !checkIn.due ? bandsToConfirm(map, today) : [];
  const name = (id: PersonId) => {
    const person = map.people.find(p => p.id === id);
    return person ? personLabel(map, person, viewer) : null;
  };
  const devices = map.people.reduce((n, p) => n + p.devices.length, 0);
  // A device no step covers (an adult's phone, a laptop, a second phone) can never be marked done, so the approved count
  // says "1 to check" for ever. With design.checkedDevicesOnly on, it counts only devices a step checks, and the tiles
  // still list the others by name alone, without "No check recorded", together. Off: both exactly as approved.
  const uncovered = (p: Person) => uncoveredDevices(plan, p);
  const toCheck = map.people.reduce((n, p) => n + (design.checkedDevicesOnly ? 0 : uncovered(p).length) +
    deviceStatuses(plan, p).filter(d => d.state === "due" || d.state === "not-checked").length, 0);
  const tiles = shownTiles();
  // The singular summary words (CLM-3977) wait for their own group: until then the line reads as before.
  const plural = approved("plurals");
  // The first step matches the picture: in a home with children and no time agreed tonight, agree it first.
  // "Agree tonight's phone time" leads only once its wording (CLM-3897) is approved; until then This week lists the
  // plan's own steps, as before.
  const timesStep = approved("times") && approved("times-step");
  const steps = todaySteps(map, plan, today, timesStep);
  // The approved count is the plan's own steps. Counting the phone-time step too (agreed tonight: one more done) is a
  // change to that panel, so it waits behind its switch (design.timesStepCounts).
  const timesCounted = design.timesStepCounts && timesStep && map.people.some(p => p.role === "child");
  const counted = { done: plan.done + (timesCounted && tonight ? 1 : 0), total: plan.total + (timesCounted ? 1 : 0) };
  // The Something's happened line (CLM-3896) waits for its own group as well as for its feature.
  const problemHref = approved("problem-line") && problem && servedPath(PROBLEM_HREF);
  // Wave 3 school link: each child's spending rule on their tile, and the way into the school and spending cards.
  const rules = approved("w3-school");
  const kids = map.people.some(p => p.role === "child");
  const spendingTool = servedPath(SPENDING_TOOL);
  // With Holidays on, the holiday time the picture shows (CLM-3990) waits for its own group. Closed: as before.
  const holiday = approved("holiday-times") && mode === "holiday" ? agreed(map.times?.holiday) : null;
  const phoneTimes = approved("times") && (kids || !design.phoneTimesNeedChildren) && (school || weekend || holiday);
  const awayBy = [
    school && `${spokenTime(school)} on school nights`,
    weekend && `${spokenTime(weekend)} at weekends`,
    holiday && `${spokenTime(holiday)} on holiday nights`,
  ].filter(Boolean);
  return <div className={styles.stack} data-household-entry>
    {problemHref && <p className={`kw-glass ${styles.problem}`}>
      {/* Never prefetched: showing the link must not tell the server an unfinished record exists (Astra roll-96 Q06 J01-2). */}
      <NextLink href={problemHref} prefetch={false}>Carry on where you left off</NextLink> · {shortDay(problem!.on ?? today)}
    </p>}
    <div className={styles.top}>
      <section className={styles.hero} aria-labelledby="tonight-heading">
        <p className={styles.kicker}>Tonight <span aria-hidden="true">/</span> {TONIGHT[night]}</p>
        <h2 id="tonight-heading">{approved("times") && tonight
          ? <>{spokenTime(tonight)}. <br />Phones away.</>
          : <>Agree tonight’s <br />phone time.</>}</h2>
        {approved("times") && <p className={styles.now}>
          Phone times now: {modeLabel(mode).toLowerCase()} · {shortDay(today)}{tonight ? "" : " · no time agreed yet"}
        </p>}
        {approved("times") && <NextLink className={styles.heroLink} href={home + "#routines"}>
          Change phone times<span aria-hidden="true"> →</span></NextLink>}
        {approved("w3-carer") && map.people.some(p => p.role === "child") && <NextLink className={styles.heroAside} href={home + "#carer-brief"}>
          Print a carer brief for tonight</NextLink>}
      </section>

      <section className={`kw-glass ${styles.week}`} aria-labelledby="today-heading">
        <header>
          <div>
            <p className={styles.eyebrow}>Today</p>
            <h2 id="today-heading">This week</h2>
          </div>
          <p className={styles.count}>{counted.done} of {counted.total} things done</p>
        </header>
        <progress className={styles.bar} max={Math.max(counted.total, 1)} value={counted.done} aria-hidden="true" />
        {ageGroups.length > 0 ? <ol className={styles.steps}>{ageGroups.map(p => <li key={p.k ?? p.id}>
          <NextLink href={home + "#check-in"}><StepIcon pillar="grow" />
            <span><b>Is {personPhrase(map, p, viewer)} still age {AGE_BAND_LABELS[p.ageBand!]}?</b><small>{YEARLY.ageGroup}</small></span><span aria-hidden="true">→</span></NextLink>
        </li>)}</ol> : reviewDue ? <ol className={styles.steps}><li>
          <NextLink href={home + "#check-in"}><StepIcon pillar="grow" />
            <span><b>{yearlyNow ? YEARLY.heading : "Family check-in"}</b><small>{yearlyNow ? YEARLY.minutes : "About 15 min · Everyone"}</small></span><span aria-hidden="true">→</span></NextLink>
        </li></ol> : steps.length > 0 ? <ol className={styles.steps}>
          {steps.map(step => {
            if (step.kind === "times") return <li key="times">
              <NextLink href={home + TIMES_STEP.href}><StepIcon pillar="setup" />
                <span><b>{TIMES_STEP.title}</b><small>About {step.minutes} min</small></span>
                <span aria-hidden="true">→</span></NextLink>
            </li>;
            const a = step.action;
            const owner = a.owner ? name(a.owner) : null;
            // Opens this step on the household page, not just the top of it.
            return <li key={a.key}>
              <NextLink href={home + "#this-week"} onClick={(e) => { if (sameTabClick(e)) aimAtStep(a.key, map); }}><StepIcon pillar={a.pillar} />
                <span><b>{a.title}</b><small>About {a.minutes} min{owner ? " · " + owner : ""}</small></span>
                <span aria-hidden="true">→</span></NextLink>
            </li>;
          })}
        </ol> : <p className={styles.quiet}>Nothing to do today. Your next step returns on {shortDay(next)}</p>}
        {deferred > 0 && <p className={styles.muted}>{deferred} set aside</p>}
        {!reviewDue && steps.length > 0 && <NextLink className={styles.more} href={home + "#this-week"}>See this week’s steps</NextLink>}
      </section>
    </div>

    {updatesShown(map, today, !!problemHref) && updates}

    {tiles.length > 0 && <nav className={styles.tools} aria-label="Family tools">
      {tiles.map(t => <NextLink key={t.href} href={t.href} className={styles.tool} data-picture={t.picture}>
        <img src={`/images/dashboard/${t.picture}.webp`} alt="" width={92} height={100} />
        <span><b>{t.title}</b><small>{t.text}</small></span>
        <span className={styles.arrow} aria-hidden="true">↗</span>
      </NextLink>)}
    </nav>}

    {approved("search") && search && <FindRow entries={searchForHousehold(search, { known: true, map: true, child: kids })} />}

    <LearnRow map={map} plan={plan} today={today} academy={academy} lessons={lessons} />

    <section className={`kw-glass ${styles.household}`} aria-labelledby="household-heading">
      <header>
        <h2 id="household-heading">Your household</h2>
        <p className={styles.summary}>{plural && map.people.length === 1 ? "1 person · " : `${map.people.length} people · `}{plural && devices === 1 ? "1 device · " : <>{devices}{" devices · "}</>}{toCheck} to check</p>
      </header>
      <ul className={styles.tiles} aria-label="Everyone in your household">
        {map.people.map(person => {
          const label = personLabel(map, person, viewer);
          return <li key={person.k ?? person.id} className={styles.tile}>
            <span className={styles.avatar} data-role={person.role} aria-hidden="true">{label.slice(0, 1)}</span>
            <div>
              <h3>{label}</h3>
              {person.ageBand && <p className={styles.age}>Age {AGE_BAND_LABELS[person.ageBand]}</p>}
              {deviceStatuses(plan, person).map(d => <p key={d.device} className={styles.device} data-state={d.state}>
                <span className={styles.dot} aria-hidden="true" />{d.label} · {DEVICE_STATE_WORDS[d.state]}
                {d.state === "checked" && d.marked && " " + shortDay(d.marked)}
                {d.state === "checked" && d.nextLook && " · Review " + shortDay(d.nextLook)}
              </p>)}
              {uncovered(person).map(device => design.checkedDevicesOnly
                ? <p key={device} className={styles.device} data-state="no-step">
                  <span className={styles.dot} aria-hidden="true" />{DEVICES[device]}
                </p>
                : <p key={device} className={styles.device} data-state="not-checked">
                  <span className={styles.dot} aria-hidden="true" />{DEVICES[device]} · No check recorded
                </p>)}
              {rules && person.spend && <p className={styles.device} data-spend={person.spend}>Spending · {SPEND_RULES[person.spend]}</p>}
            </div>
          </li>;
        })}
      </ul>
      <div className={styles.links}>
        <NextLink href={home + "#the-map"}>Open the household map</NextLink>
        {approved("child") && childCard && map.people.some(p => p.role === "child") &&
          <NextLink href={home + "#child-cards"}>Open your child’s card</NextLink>}
        {rules && kids && <NextLink href={home + "#school"}>Open the school card</NextLink>}
        {rules && kids && <NextLink href={home + "#spending"}>Agree spending rules</NextLink>}
        {rules && spendingTool && map.people.some(p => p.spend) && <NextLink href={spendingTool}>Plan a spending limit</NextLink>}
      </div>
    </section>

    <AgeUpCards map={map} today={today} label={(person) => personLabel(map, person, viewer)} dueOnly={design.ageUpDueOnly} />

    <div className={styles.bottom}>
      {phoneTimes ? <section className={styles.agreement} aria-labelledby="agreement-heading">
        <h2 id="agreement-heading" className={styles.eyebrow}>Our phone times</h2>
        <p className={styles.paper}>Phones away by {awayBy.length > 2
          ? `${awayBy.slice(0, -1).join(", ")} and ${awayBy[awayBy.length - 1]}` : awayBy.join(" and ")}.</p>
        {evening && <div className={styles.eveningLinks}>{evening}</div>}
      </section> : <EveningPanel links={evening} />}
      <section className={`kw-glass ${styles.review}`} aria-labelledby="review-heading">
        <h2 id="review-heading" className={styles.eyebrow}>{fuller && checkIn.due ? (yearlyNow ? YEARLY.due : YEARLY.usualDue) : "Next family check-in"}</h2>
        {!(fuller && checkIn.due) && <p className={styles.reviewDate}>{longDay(checkIn.dueOn)}</p>}
        <p>{(checkIn.due ? yearlyNow : yearlyNext) ? YEARLY.next : "Fifteen minutes together to keep the plan current."}</p>
        <NextLink href={home + "#check-in"}>Open the check-in</NextLink>
      </section>
    </div>
  </div>;
}
