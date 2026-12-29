"use client";
import NextLink from "next/link";
import React, { useEffect, useRef, useState } from "react";
import {
  ACCOUNTS, AGE_BANDS, AGE_BAND_LABELS, AI_TOOLS, APPS, APP_LABELS, AWAY_TIMES, CHARGE_PLACES, DEVICES, HOMES, RELATIONS, RELATIONS_FOR, SHARED, keys,
  type AgeBand, type Homes, type Relation, type Role,
} from "../../lib/household/catalogue";
import { approved } from "../../lib/household/copy";
import { allActions, bandsToConfirm, buildPlan, checkInState, nextReview, type Plan, type PlannedAction } from "../../lib/household/plan";
import { keepEditMarks } from "../../lib/household/store";
import { TIMES_STEP, checkInHint, orderedWeek, setupConcern, stepId, takeStepTarget, timesFirst, todaySteps, tonightAgreed } from "../../lib/household/today";
import { aimAtPerson, sameTabClick } from "../../lib/household/concern";
import {
  addDays, addPerson, confirmBand, nextPersonId, owners, removePerson, setHomes, setLater, setOwner, toggleIn,
  undoDone, updatePerson, type HouseholdMap, type Link, type Person,
} from "../../lib/household/state";
import { ActionState, CompleteButton, withdrawn } from "./ActionState";
import { AddChild, PhoneChange, type AddSomeone } from "./PersonChanges";
import { CheckIn } from "./CheckIn";
import { AgeUpCards, BandReview, bandReviewKey } from "./AgeUp";
import { Routines } from "./Routines";
import { SchoolCard, SpendingRules } from "./SchoolLink";
import { AgreementLines } from "./FirstPhoneStart";
import { RelativeView } from "./RelativeView";
import { CarerBrief, SharedRules } from "./CarerBrief";
import { CARER_HEADING, twoHomeChildren } from "../../lib/household/carer";
import { usePageFlags, useViewer } from "./viewer";
import { Chips, formatDay } from "./parts";
import { HouseholdRecord, WhoDoesWhat } from "./WhoDoesWhat";
import { Fold, SOLO_LEAVE, revealFolds, useSolo } from "./Fold";
import { afterSave, type Saving } from "../../lib/member/saving";
import styles from "./household.module.css";
import { AbuseFirst, WATCHED } from "../sync/AbuseFirst";

type Save = (next: HouseholdMap | null) => Saving;
/** The step link already opened on this page (a sharing check can remount the map; it must not jump again). */
let openedHash: string | null = null;
type Apply = (next: HouseholdMap) => unknown;
/** How long after a person is added a press on an add button counts as the same press. */
const REPEAT_MS = 600;
const TIMES_DONE = "times";
/** Leaving from the household page, as on the Sharing page and the account page (Astra roll-93 Q03 J01-4). */
export const LAST_BROWSER_ACCESS = "If this is your last browser in the household, any access another adult has through your membership ends straight away, unless they have their own, and they may notice. Any access you have through theirs ends too.";
/** Whether the first step finished on this visit is still finished now: tonight's time still agreed, or the step done or gone. */
export function stillFinished(map: HouseholdMap, plan: Plan, today: string, first: string | null): boolean {
  if (first === null) return false;
  if (first === TIMES_DONE) return tonightAgreed(map, today);
  const action = plan.actions.find((a) => a.key === first);
  return !action || action.status === "done";
}

/**
 * The remembered first step, or null once it has been undone: a step undone and then gone from the plan (its app or
 * device removed) must not count as finished again (Astra roll-109 Q02 J01-4). A step that goes while still done, such
 * as an answered question, stays finished.
 */
export function keptFirst(plan: Plan, first: string | null): string | null {
  if (first === null || first === TIMES_DONE) return first;
  const action = plan.actions.find((a) => a.key === first);
  return action && action.status !== "done" ? null : first;
}

export function MapHome({ map, today, justMade, save, clear, onOpen, sheet = [] }: { onOpen?: (child: Person) => void; map: HouseholdMap; today: string; justMade: boolean; save: Save; clear: () => void | Promise<void>;
  /** Saved answers from the caregiver and two-home sheet, as question and answer (lib/household/carer.ts sheetLines). */
  sheet?: [string, string][] }) {
  const { viewer, label, phrase, me } = useViewer(map);
  const { shared, pausedHere, unknownHere, clearedHere, childCard } = usePageFlags();
  // Clearing here also stops sharing (or leaves the household) on this browser.
  const enrolled = shared || pausedHere || clearedHere;
  const plan = buildPlan(map, today, allActions(map, viewer));
  const [adding, setAdding] = useState(false);
  // A quick second press must not add a second person. Adding moves these buttons down (a new card above them, the
  // child form closing below), so the second press of a double press lands on whichever add button is now under it.
  const added = useRef(0);
  const repeated = (event: React.MouseEvent) => event.detail > 1 || Date.now() - added.current < REPEAT_MS;
  /** Add an adult or an older relative and open them for editing; false for the second press of a double press. */
  const addSomeone = (event: Pick<React.MouseEvent, "detail">, role: "adult" | "older"): Saving => {
    if (repeated(event as React.MouseEvent)) return false;
    const next = addPerson(map, role, today);
    const before = added.current;
    // Counted from the press, as the save may wait its turn. One that fails doesn't count.
    added.current = Date.now();
    return afterSave(save(next), (saved) => {
      if (saved) setEditing(next.people[next.people.length - 1].id);
      else added.current = before;
      return saved;
    });
  };
  const [editing, setEditing] = useState<Person["id"] | null>(null);
  // The first step finished on this visit: its key, or TIMES_DONE for tonight's phone time. Kept as which step, so undoing
  // it takes the celebration away again (Astra roll-96 Q06 J01-9).
  const [firstDone, setFirstDone] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [relative, setRelative] = useState<Person["id"] | null>(null);
  // The carer brief and the shared rules for both homes. The Today dashboard opens the brief with #carer-brief.
  const [brief, setBrief] = useState<"carer" | "homes" | null>(null);
  // Separate switches: the carer brief can open before the shared rules for a child who lives in two homes.
  const carer = approved("w3-carer");
  const homes = approved("w3-two-homes");
  // The relative's view holds emergency and fraud advice: it opens only once Ben has approved every line of it.
  const relativeOpen = approved("relative");
  useEffect(() => {
    if (carer && window.location.hash === "#carer-brief" && map.people.some((p) => p.role === "child")) setBrief("carer");
    // Only on arrival: a later change of map never reopens it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const review = nextReview(map, plan, today);
  // No check-in is due, only a child's age group: ask that, as the dashboard and the check-in card do.
  const ageGroups = approved("yearly-check-in") && !checkInState(map, today).due ? bandsToConfirm(map, today) : [];
  // A confirmed age band leads straight into that child's rules review (wave 3, w3-birthday).
  const [reviewing, setReviewing] = useState<Person["id"] | null>(null);
  const reviewed = reviewing && map.people.find((p) => p.id === reviewing);
  const startReview = approved("w3-birthday") ? (id: Person["id"]) => {
    setReviewing(id);
    requestAnimationFrame(() => document.getElementById("band-review")?.focus());
  } : undefined;

  const devices = map.people.reduce((n, p) => n + p.devices.length, 0);
  const ai = map.people.reduce((n, p) => n + p.ai.length, 0);
  // The same first step as Today's "This week" (lib/household/today.ts): agreeing tonight's phone time in a home with
  // children and no time agreed yet, otherwise the leading plan step.
  const step = todaySteps(map, plan, today, approved("times") && approved("times-step"))[0];
  const first = step?.kind === "action" ? step.action : undefined;
  const timesNow = step?.kind === "times";
  const [startedWithTimes] = useState(() => timesFirst(map, today, approved("times") && approved("times-step")));
  // Done only once tonight's time is actually agreed: the step also stops applying when the last child is removed (J05-26).
  if (justMade && startedWithTimes && !timesNow && !firstDone && tonightAgreed(map, today)) setFirstDone(TIMES_DONE);
  if (keptFirst(plan, firstDone) !== firstDone) setFirstDone(null);
  const firstFinished = stillFinished(map, plan, today, keptFirst(plan, firstDone));
  const showFirst = justMade && !!step && !firstFinished;
  // The approved order (the plan's own) until "Agree tonight's phone time" opens with its reordering (Astra B05 J05-11).
  const week = approved("times") && approved("times-step") ? orderedWeek(plan, setupConcern(map)) : plan.thisWeek;
  // The folded sections (accounts, the record) wait for Ben (group household-page); closed, they show as before.
  const folded = approved("household-page");
  // With the page folded, This week's link to a due family check-in says so (CLM-3943, the check-in's one date).
  const dueHint = folded ? checkInHint(map, today) : null;
  const accounts = <ul className={styles.list}>{map.people.map((person) => <li key={person.id}>
    <span>{label(person)}: {ACCOUNTS[person.account]}</span>
    <span className={styles.muted}>{person.account === "none" ? "" : recoveryWords(map, person.recovery, label)}</span>
  </li>)}</ul>;
  // A link from Today's "This week" opens that step: scroll to it and focus its heading, once per arrival.
  // Today links to #this-week and passes the step in this tab's memory, so no step or person reaches the address, history
  // or a copied link (Astra B05 J05-4). An older #step- address still opens its step.
  useEffect(() => {
    const aimed = takeStepTarget(map);
    const hash = window.location.hash.slice(1);
    const id = aimed && hash === "this-week" ? stepId(aimed) : hash;
    if (!id.startsWith("step-") || (!aimed && openedHash === window.location.href)) return;
    openedHash = window.location.href;
    const target = document.getElementById(id) ?? document.getElementById("this-week");
    requestAnimationFrame(() => {
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "start" });
    });
  }, []);
  const openFor = (id: Person["id"]) => plan.actions.filter((a) => a.people.includes(id) && a.status !== "done" && a.status !== "later").length;
  // The first action counts as finished only once it is done or answered, never for a deferral or a change of owner.
  const finished = (next: HouseholdMap, key: string) => { const after = buildPlan(next, today, allActions(next, viewer)).actions.find((a) => a.key === key); return !after || after.status === "done"; };
  const act = (action: PlannedAction, next: HouseholdMap) => {
    const last = justMade && action.key === first?.key && finished(next, action.key);
    void afterSave(save(next), (saved) => { if (saved && last) setFirstDone(action.key); });
  };
  const olderPeople = map.people.filter((p) => p.role === "older");
  const children = map.people.filter((p) => p.role === "child");
  const twoHomes = twoHomeChildren(map);
  const closeBrief = (id: string) => () => {
    setBrief(null);
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  };
  const briefOpen = (carer && brief === "carer" && children.length > 0) || (homes && brief === "homes" && twoHomes.length > 0);
  const showing = relative && olderPeople.find((p) => p.id === relative);
  // The brief, the shared rules and the large-type view stand alone: the rest of the page hides on screen and paper.
  useSolo(!!briefOpen || !!(showing && relativeOpen));
  // A menu link to a part of this page closes the standalone view, so that part shows (Phone times, Keep a copy).
  // Our rules on paper (#carer-brief) opens the brief instead.
  useEffect(() => {
    const leave = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      if (id === "carer-brief" && carer && children.length > 0) {
        if (brief === "carer") return;
        setBrief("carer");
      } else if (briefOpen || showing) {
        setBrief(null);
      } else return;
      setRelative(null);
      event.preventDefault();
    };
    window.addEventListener(SOLO_LEAVE, leave);
    return () => window.removeEventListener(SOLO_LEAVE, leave);
  });
  if (carer && brief === "carer" && children.length > 0) return <CarerBrief map={map} today={today} onClose={closeBrief("open-carer-brief")} />;
  if (homes && brief === "homes" && twoHomes.length > 0) return <SharedRules map={map} sheet={sheet} onClose={closeBrief("open-shared-rules")} />;
  if (showing && relativeOpen) return <RelativeView map={map} person={showing} today={today} save={save}
    practice={plan.actions.find(a => a.key === `practised:${showing.id}`)!} onClose={() => {
    setRelative(null);
    requestAnimationFrame(() => document.getElementById("relative-views")?.scrollIntoView());
  }} />;

  return <>
    <section className={`${styles.glass} ${styles.tinted}`} aria-labelledby="household-summary">
      <h2 id="household-summary" className={styles.h2} tabIndex={-1}>{justMade ? "Your household, whole" : "Your household"}</h2>
      <ul className={styles.stats}>
        <li><strong>{map.people.length}</strong> {map.people.length === 1 ? "person" : "people"}</li>
        <li><strong>{devices}</strong> {devices === 1 ? "device" : "devices"}</li>
        <li><strong>{ai}</strong> AI {ai === 1 ? "tool" : "tools"}</li>
        <li><strong>{plan.done} of {plan.total}</strong> done</li>
      </ul>
      <p className={styles.small} style={{ marginBottom: 0 }}>{clearedHere
        ? <>Sharing is paused on this browser because the plan was being cleared here. Nothing is sent. <NextLink href="/library/household/sharing">Finish on the Sharing page</NextLink></>
        : shared
        ? <>Set up to share with the adults in your household. Changes here are sent end-to-end encrypted, so KeepWise can’t read them, while this browser is still in the household (the Sharing page shows the last check). <NextLink href="/library/household/sharing">Sharing</NextLink></>
        : pausedHere
          ? <>Household sharing is paused. Changes you make here may reach the other adults when sharing resumes. {WATCHED} “Leave shared households” on <NextLink href="/account">your account page</NextLink> removes all your browsers from every shared household. Other adults may notice straight away.</>
          : unknownHere
            ? <>We can’t confirm yet whether this browser shares the household plan, so changes here may be sent to the other adults. <NextLink href="/library/household/sharing">Sharing</NextLink></>
            : "Kept in this browser only. Nothing on this page is sent to KeepWise."}</p>
    </section>

    {showFirst && <section className={styles.glass} aria-labelledby="first-action">
      <h2 id="first-action" className={styles.h2}>Do one thing now</h2>
      {first ? <>
        <p className={styles.muted}>It takes about {first.minutes} {first.minutes === 1 ? "minute" : "minutes"}. Everything else waits in your plan.</p>
        <ActionCard map={map} action={first} today={today} save={(next) => act(first, next)} />
      </> : <>
        <p className={styles.muted}>It takes about {TIMES_STEP.minutes} minutes. Everything else waits in your plan.</p>
        <p style={{ margin: 0 }}><a href={TIMES_STEP.href} onClick={(e) => {
          const target = document.getElementById("routines");
          if (!target) return;
          e.preventDefault();
          // The hash doesn't change, so the Routines fold (when the page is folded) must be opened here.
          revealFolds(target);
          target.focus({ preventScroll: true });
          target.scrollIntoView({ block: "start" });
        }}>{TIMES_STEP.title}</a></p>
      </>}
    </section>}
    {justMade && firstFinished && <p className={styles.celebrate} role="status">Done. That’s the first thing in your household plan, finished today.</p>}

    <section aria-labelledby="this-week">
      <h2 tabIndex={-1} id="this-week" className={styles.h2}>This week</h2>
      {plan.thisWeek.length === 0
        ? ageGroups.length > 0 ? ageGroups.map(p => <p key={p.k ?? p.id}><a href="#check-in">Is {phrase(p)} still age {AGE_BAND_LABELS[p.ageBand!]}?</a></p>)
          : review.reviewDue ? <><a href="#check-in">Family check-in</a>{dueHint && <> {dueHint}</>}</>
          : review.deferred ? <p>{approved("dashboard")
            ? <>Nothing to do today. Your next step returns on {formatDay(review.next)} · {review.deferred} set aside</>
            : <>{review.deferred} · {formatDay(review.next)}</>}</p>
          : <p>Nothing is due this week. {plan.comingUp[0] ? `Next look: ${plan.comingUp[0].title}, on ${formatDay(plan.comingUp[0].reviewOn!)}.` : ""}</p>
        : <ol className={styles.week}>{week.filter((a) => !(showFirst && a.key === first?.key)).map((action) => <li key={action.key}>
          <ActionCard map={map} action={action} today={today} save={(next) => act(action, next)} />
        </li>)}</ol>}
    </section>

    <WhoDoesWhat map={map} plan={plan} />

    <CheckIn map={map} plan={plan} today={today} save={save} onConfirmed={startReview} onEdit={(id) => {
      setEditing(id);
      requestAnimationFrame(() => document.getElementById("the-map")?.scrollIntoView());
    }} />

    {/* Keyed to the child and the day confirmed, so a finished review never carries over to the next child (Astra roll-96 Q06 J01-3). */}
    {reviewed && <BandReview key={bandReviewKey(reviewed)} map={map} plan={plan} person={reviewed} label={label(reviewed)} onClose={() => setReviewing(null)} onEdit={() => {
      setEditing(reviewed.id);
      requestAnimationFrame(() => document.getElementById("the-map")?.scrollIntoView());
    }} />}

    <Routines map={map} today={today} save={save} />

    <AgeUpCards map={map} today={today} label={label} onPage />

    <SchoolCard map={map} plan={plan} today={today} save={save} />

    <SpendingRules map={map} save={save} />

    <section aria-labelledby="the-map">
      <h2 tabIndex={-1} id="the-map" className={styles.h2}>The map</h2>
      <ul className={styles.map}>
        {map.people.map((person) => <li key={person.k ?? person.id} className={`${styles.glass} ${styles.person}`}>
          <PersonCard map={map} person={person} open={openFor(person.id)} editing={editing === person.id} onConfirmed={startReview}
            onEdit={() => setEditing(editing === person.id ? null : person.id)} save={save} today={today} onAdd={addSomeone} />
        </li>)}
      </ul>
      <div className={`${styles.actions} ${styles.noPrint}`}>
        {(["adult", "child", "older"] as const).map((role) => <button key={role} type="button" className={`button button-secondary ${styles.button}`}
          disabled={!nextPersonId(map) || adding} onClick={(event) => {
            if (repeated(event)) return;
            if (role === "child") { setEditing(null); setAdding(true); return; }
            addSomeone(event, role);
          }}>
          {role === "adult" ? "Add an adult" : role === "child" ? "Add a child" : "Add an older relative"}
        </button>)}
      </div>
      {adding && <AddChild map={map} today={today} close={() => setAdding(false)} save={(next) => {
        return afterSave(save(next), (saved) => {
          if (saved) added.current = Date.now();
          return saved;
        });
      }} />}
      <div className={styles.glass} style={{ marginTop: "var(--kw-space-4)" }}>
        <Chips label="Shared at home" options={keys(SHARED)} labels={SHARED} selected={map.shared}
          onToggle={(s) => save({ ...map, shared: toggleIn(map.shared, s) })} />
      </div>
    </section>

    {folded ? <Fold id="accounts" headingId="unlocks" title="Which account unlocks which" hint="Who can get each person back into their main account.">
      <p className={styles.muted} style={{ margin: 0 }}>Each person’s main account opens their email, photos and backups. This is who can get them back in.</p>
      {accounts}
    </Fold> : <section className={styles.glass} aria-labelledby="unlocks">
      <h2 id="unlocks" className={styles.h2}>Which account unlocks which</h2>
      <p className={styles.muted}>Each person’s main account opens their email, photos and backups. This is who can get them back in.</p>
      {accounts}
    </section>}

    {approved("child") && childCard && children.length > 0 && <section className={`${styles.glass} ${styles.noPrint}`} aria-labelledby="child-cards">
      <h2 tabIndex={-1} id="child-cards" className={styles.h2}>Your child’s card</h2>
      <p className={styles.muted}>Look at this together. Keep the device with you.</p>
      <div className={styles.row}>{children.map((p) => <button key={p.id} type="button" className={`button button-secondary ${styles.button}`}
        id={"open-" + p.id} onClick={() => onOpen?.(p)}>Open the card for {phrase(p)}</button>)}</div>
    </section>}

    {olderPeople.length > 0 && !relativeOpen && <p className={styles.noPrint}><a href="/emergency">Free official help and emergency routes</a></p>}
    {olderPeople.length > 0 && relativeOpen && <section className={`${styles.glass} ${styles.noPrint}`} aria-labelledby="relative-views">
      <h2 id="relative-views" className={styles.h2}>Large-type view</h2>
      <p className={styles.muted}>A simple page for an older relative: what to do if something feels wrong, and who they check with. Show it on their tablet or print it for the fridge.</p>
      <div className={styles.row}>{olderPeople.map((p) => <button key={p.id} type="button" className={`button button-secondary ${styles.button}`}
        onClick={() => { setRelative(p.id); window.scrollTo(0, 0); }}>{me(p) ? "Open your large-type view" : `Open the view for ${phrase(p)}`}</button>)}</div>
    </section>}

    {carer && children.length > 0 && <section className={`${styles.glass} ${styles.noPrint}`} aria-labelledby="carers-and-homes">
      {/* With only the carer brief open, the heading is the menu's name for it (CLM-3982, group w3-carer); with the
          two-homes view open as well, or while CLM-3982 waits, the earlier heading stays. */}
      <h2 id="carers-and-homes" className={styles.h2}>{carer && !homes ? CARER_HEADING : "Carers and other homes"}</h2>
      {/* No "one-page": not checked for the fullest household (Astra B04 J04-13; CLM-422-325, group carer-safety). */}
      <p className={styles.muted}>Print a brief for a babysitter, grandparent or carer using the choices on your map.</p>
      <div className={styles.row}>
        <button type="button" id="open-carer-brief" className={`button button-primary ${styles.button}`}
          onClick={() => { setBrief("carer"); window.scrollTo(0, 0); }}>Open the carer brief</button>
        {homes && twoHomes.length > 0 && <button type="button" id="open-shared-rules" className={`button button-secondary ${styles.button}`}
          onClick={() => { setBrief("homes"); window.scrollTo(0, 0); }}>Open the rules to discuss</button>}
      </div>
      {homes && twoHomes.length === 0 && <p className={styles.small}>If a child also spends time in another home, choose that when you edit them on the map. The shared rules for both homes then open from here.</p>}
    </section>}

    <section aria-labelledby="whole-plan">
      <h2 tabIndex={-1} id="whole-plan" className={styles.h2}>Your whole plan</h2>
      <PlanList title="Still to do" map={map} today={today} save={save} items={plan.actions.filter((a) => a.status !== "done" && a.status !== "later")} />
      <PlanList title="Set aside for now" map={map} today={today} save={save} items={plan.actions.filter((a) => a.status === "later")} />
      <PlanList title="Done" map={map} today={today} save={save} items={plan.actions.filter((a) => a.status === "done")} />
    </section>

    <HouseholdRecord map={map} plan={plan} folded={folded} />

    <section className={styles.noPrint} aria-labelledby="clear-map">
      <h2 id="clear-map" className={styles.h3}>Start again</h2>
      {!clearing ? <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => setClearing(true)}>Clear the map from this browser</button>
        : <div className={styles.row}>
          {enrolled ? <div>
            {/* Leaving shows on the other adults' screens: the shared abuse question first (shared-words.md item 1). */}
            <AbuseFirst id="clear-watched" />
            <p style={{ marginTop: 0 }}>{pausedHere ? "Sharing is paused, but this browser is still in a shared household, so clearing it here also asks KeepWise to take this browser out:" : "This browser shares the plan, so clearing it here also stops sharing on this browser:"}</p>
            <ul className={styles.steps}>
              <li>Its keys are deleted first, so it can’t read or send anything new.</li>
              <li>No one is emailed. If KeepWise takes this browser off the household list, other adults may see it go straight away.</li>
              <li>The map, its done marks and programme progress are removed from this browser only. The shared plan stays while another approved browser is in the household. If this is the last one, KeepWise deletes the shared plan and its history when it leaves, so download your household first if you want a copy.</li>
              {/* Membership both ways, as on the account page and the Sharing page (Astra roll-93 Q03 J01-4). */}
              <li>{LAST_BROWSER_ACCESS}</li>
            </ul>
          </div>
            : <span>This removes the map, its done marks and programme progress from this browser. Download your household first if you want a copy.</span>}
          <button type="button" className={`button button-primary ${styles.button}`} onClick={() => { setClearing(false); void clear(); }}>{pausedHere ? "Leave the household here and clear the map" : enrolled ? "Stop sharing here and clear the map" : "Clear the map"}</button>
          <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => setClearing(false)}>Keep it</button>
        </div>}
    </section>
  </>;
}

function recoveryWords(map: HouseholdMap, link: Link, label: (p: Person) => string): string {
  if (link === "self") return "Gets back in with their own phone or email";
  if (link === "unsure" || link === "outside") return "Recovery: Not answered yet";
  const helper = map.people.find((p) => p.id === link);
  return helper ? `Gets back in through ${label(helper)}` : "Recovery: Not answered yet";
}

function linkOptions(map: HouseholdMap, person: Person, field: "recovery" | "checksWith", { label, me }: ReturnType<typeof useViewer>): [Link, string][] {
  const others = map.people.filter((p) => p.id !== person.id).map((p) => [p.id, label(p)] as [Link, string]);
  return field === "recovery"
    ? [["unsure", "Not answered yet"], ["self", me(person) ? "My own phone or email" : "Their own phone or email"], ...others]
    : [["unsure", "Not answered yet"], ...others, ["outside", "Someone outside the household"]];
}

function AnswerSelect({ map, person, field, save }: { map: HouseholdMap; person: Person; field: "recovery" | "checksWith" | "account"; save: Apply }) {
  const viewing = useViewer(map);
  const label = field === "account" ? "Main account" : field === "recovery" ? "Who can get them back in" : "Checks with";
  const options: [string, string][] = field === "account" ? keys(ACCOUNTS).map((a) => [a, ACCOUNTS[a]]) : linkOptions(map, person, field, viewing);
  return <label className={styles.field}>{label}
    <select className={styles.select} value={person[field]} onChange={(e) => save(updatePerson(map, person.id, { [field]: e.target.value } as Partial<Person>))}>
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  </label>;
}

type ActionProps = { map: HouseholdMap; action: PlannedAction; today: string; save: Apply };

/** Opens Routines on this page, unfolding it if the page is folded (the hash may not change). */
function toRoutines(e: React.MouseEvent<HTMLAnchorElement>) {
  const target = document.getElementById("routines");
  if (!target) return;
  e.preventDefault();
  revealFolds(target);
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "start" });
}

function BedtimeRule({ map, action, save }: Omit<ActionProps, "today">) {
  const person = map.people.find(p => p.id === action.people[0])!;
  const { charge } = person;
  const familyTimes = approved("times");
  const away = familyTimes ? map.times?.school : person.away;
  const time = away === "not-decided" ? "Not decided yet" : away ?? "Not answered yet";
  const place = charge ? CHARGE_PLACES[charge] : "Not answered yet";
  // Where the phone stays overnight, never where it charges (CLM-422-361, group overnight-place; London Fire Brigade,
  // Astra R39 J01-3, R40 J01-10). Closed: nothing about the place shows, and its saved answer is kept as it is.
  const stays = approved("overnight-place");
  const placeLabel = "Where the phone stays overnight";
  const timeRow = familyTimes && (!away || away === "not-decided") ? <a href="#routines" onClick={toRoutines}>Phone away on school nights</a> : "Phone away on school nights";
  return <div>
    <div className={styles.noPrint}>
      <div className={styles.row}>
        {stays && <label className={styles.field}>{placeLabel}
          <select className={styles.select} value={charge ?? ""} onChange={e => save(updatePerson(map, person.id, { charge: e.target.value as Person["charge"] }))}>
            <option disabled value="">Choose a place</option>
            {keys(CHARGE_PLACES).map(id => <option key={id} value={id}>{CHARGE_PLACES[id]}</option>)}
          </select>
        </label>}
        {!familyTimes && <label className={styles.field}>Phone away on school nights
          <select className={styles.select} value={away ?? ""} onChange={e => save(updatePerson(map, person.id, { away: e.target.value as Person["away"] }))}>
            <option disabled value="">Choose a time</option>
            {AWAY_TIMES.map(id => <option key={id} value={id}>{id === "not-decided" ? "Not decided yet" : id}</option>)}
          </select>
        </label>}
      </div>
    </div>
    {!stays ? <div>{timeRow} · {time}</div>
      : away && away !== "not-decided" && charge && charge !== "not-decided"
      ? <div>Phone away at {time} on school nights, overnight in {place}</div>
      // With household-wide times (group times) the time is set once, in Routines on this page: while it is unset, the
      // row's own words link there, so a parent can answer it (flow review, 23 Dec). No new words.
      : <div>{timeRow} · {time}<br />{placeLabel} · {place}</div>}
    <strong>{action.status === "done" ? `Bedtime schedule checked on ${formatDay(action.doneOn!)}` : "Bedtime schedule still to check"}</strong>
  </div>;
}

function SetAsideButton({ map, action, today, save }: ActionProps) {
  return <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => save(setLater(map, action.key, addDays(today, 7), today))}>
    {action.key.startsWith("bedtime:") ? "I can't check it now" : "Not this week"}
  </button>;
}

function ActionCard({ map, action, today, save }: ActionProps) {
  const person = action.answer && map.people.find((p) => p.id === action.answer!.person);
  return <article className={styles.task}>
    <div className={styles.taskHead}>
      <h3 className={styles.h3} id={stepId(action.key)} tabIndex={-1}>{action.title}</h3>
      <span className={styles.small}>
        {action.status === "recheck" && <span className={`${styles.tag} ${styles.tagDue}`}>Time to look again</span>}
        {action.correction ? <span className={`${styles.tag} ${styles.tagDue}`}>{withdrawn(action) ? "Guide withdrawn" : "Guide corrected"}</span>
          : action.status === "updated" && !action.swapped && <span className={`${styles.tag} ${styles.tagDue}`}>Guidance updated</span>}{" "}
        About {action.minutes} min
      </span>
    </div>
    <ActionState map={map} action={action} today={today} />
    <p style={{ margin: 0 }}>{action.why}</p>
    {!withdrawn(action) && action.steps.length > 0 && <ol className={styles.steps}>{action.steps.map((s) => <li key={s}>{s}</li>)}</ol>}
    {action.key.startsWith("agreement:") && <AgreementLines />}
    {action.key.startsWith("bedtime:") && <BedtimeRule map={map} action={action} save={save} />}
    {action.link && !withdrawn(action) && <p style={{ margin: 0 }}><a href={action.link.href}>{action.link.label}</a></p>}
    {action.programme && <p className={styles.noPrint} style={{ margin: 0 }}>
      {/* The person goes in this tab's memory, never the address (Astra R40 J01-6). */}
      <NextLink href="/library/programmes" onClick={(e) => { if (sameTabClick(e)) aimAtPerson(action.people[0], map); }}>Or follow it step by step in Programmes<span className="visually-hidden"> ({action.title})</span></NextLink>
    </p>}
    <div className={`${styles.row} ${styles.noPrint}`}>
      {owners(map).length > 0 && <OwnerSelect map={map} action={action} today={today} save={save} />}
      {person ? <AnswerSelect map={map} person={person} field={action.answer!.field} save={save} />
        : <CompleteButton map={map} action={action} today={today} save={save} />}
      <SetAsideButton map={map} action={action} today={today} save={save} />
    </div>
  </article>;
}

function OwnerSelect({ map, action, today, save }: { map: HouseholdMap; action: PlannedAction; today: string; save: Apply }) {
  const { label } = useViewer(map);
  return <label className={styles.field}>Who’s doing this
    <select className={styles.select} value={action.owner ?? ""}
      onChange={(e) => save(setOwner(map, action.key, (e.target.value || null) as Person["id"] | null, today))}>
      <option value="">Not decided yet</option>
      {owners(map).map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}
    </select>
  </label>;
}

function ownerWords(map: HouseholdMap, a: PlannedAction, { label, me }: ReturnType<typeof useViewer>): string {
  const owner = a.owner && map.people.find((p) => p.id === a.owner);
  if (!owner || a.status === "done") return "";
  return me(owner) ? " · you’re doing this" : ` · ${label(owner)} is doing this`;
}

function PlanList({ title, items, map, today, save }: { title: string; items: PlannedAction[]; map: HouseholdMap; today: string; save: Save }) {
  const [open, setOpen] = useState(false);
  const viewing = useViewer(map);
  if (!items.length) return null;
  return <div className={styles.glass} style={{ marginTop: "var(--kw-space-3)" }}>
    <button type="button" className={`button button-secondary ${styles.button}`} aria-expanded={open} onClick={() => setOpen(!open)}>
      <strong>{title}</strong> ({items.length})
    </button>
    <ul className={`${styles.list} ${open ? "" : styles.collapsed}`}>{items.map((a) => <li key={a.key}>
      <span>{a.link && !withdrawn(a) ? <a href={a.link.href}>{a.title}{a.key.startsWith("bedtime:") && ` · ${a.link.label}`}</a> : a.title}{" "}
        <span className={styles.muted}>
          {a.status === "done" && `· marked done on ${formatDay(a.doneOn!)}, look again ${formatDay(a.reviewOn!)}`}
          {a.status === "later" && `· back on ${formatDay(a.laterUntil!)}`}
          {a.answer && a.status === "open" && "· answer it on the map"}
          {ownerWords(map, a, viewing)}
        </span>
        <ActionState map={map} action={a} today={today} />
      </span>
      {a.key.startsWith("agreement:") && <AgreementLines />}
      {a.key.startsWith("bedtime:") && <BedtimeRule map={map} action={a} save={save} />}
      <span className={styles.noPrint}>
        {a.key.startsWith("bedtime:") && a.status !== "done" && <OwnerSelect map={map} action={a} today={today} save={save} />}
        {a.status === "done" && <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => save(undoDone(map, a.key))}>Undo</button>}
        {a.status === "later" && <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => save(setLater(map, a.key, null))}>Bring back</button>}
        {a.status !== "later" && <CompleteButton map={map} action={a} today={today} save={save} secondary />}
        {a.key.startsWith("bedtime:") && a.status !== "later" && a.status !== "done" && <SetAsideButton map={map} action={a} today={today} save={save} />}
      </span>
    </li>)}</ul>
  </div>;
}

export function PersonCard({ map, person, open, editing, onEdit, save, today, onConfirmed, onAdd }: {
  map: HouseholdMap; person: Person; open: number; editing: boolean; onEdit: () => void; save: Save; today: string; onConfirmed?: (id: Person["id"]) => void;
  onAdd?: AddSomeone;
}) {
  const viewing = useViewer(map);
  const label = viewing.label(person);
  const { shared, pausedHere, unknownHere, clearedHere } = usePageFlags();
  const sharingHere = shared || pausedHere || unknownHere || clearedHere;
  const fields = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (editing) fields.current?.querySelector<HTMLElement>("select,button")?.focus();
  }, [editing]);
  // Remove asks first (CLM-422-302) once its group (remove-confirm) is open. Closed: one press removes, as before, except
  // in a browser that shares or may share the plan, which always asks, so the access warning is never skipped (Astra
  // roll-109 Q01 J01-14).
  const [removing, setRemoving] = useState(false);
  const question = useRef<HTMLParagraphElement>(null);
  const askButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!editing) setRemoving(false); }, [editing]);
  useEffect(() => { if (removing) question.current?.focus(); }, [removing]);
  const remove = () => { void afterSave(save(removePerson(map, person.id)), (saved) => { if (saved) document.getElementById("the-map")?.focus(); }); };
  // Keep it or Escape: focus goes back to Remove from the map once React has put that button back in the page. A timer
  // could run first and find no button, and focus fell to the page body (Ben's Mac, 23 Dec).
  const returnFocus = useRef(false);
  const keepPerson = () => { returnFocus.current = true; setRemoving(false); };
  useEffect(() => {
    if (removing || !returnFocus.current) return;
    returnFocus.current = false;
    askButton.current?.focus();
  }, [removing]);
  // The map as this edit began: switching an app or device off and on again within one edit keeps its ticks.
  const started = useRef<HouseholdMap | null>(null);
  if (!editing) started.current = null;
  else started.current ??= map;
  const keep = (next: HouseholdMap) => save(started.current ? keepEditMarks(started.current, map, next) : next);
  const set = (change: Partial<Person>) => keep(updatePerson(map, person.id, change));
  const checks = person.checksWith === "unsure" ? "Not answered yet" : person.checksWith === "outside" ? "Someone outside the household"
    : (() => { const found = map.people.find((p) => p.id === person.checksWith); return found ? viewing.label(found) : "Not answered yet"; })();
  const bandDue = person.role === "child" && person.bandOn && addDays(person.bandOn, 365) <= today;
  return <>
    <div className={styles.personHead}>
      <span className={styles.avatar} aria-hidden="true">{label.replace(/[^A-Z0-9]/g, "").slice(0, 2) || label[0]}</span>
      <div>
        <h3 className={styles.h3}>{label}</h3>
        {person.ageBand && <span className={styles.small}>Age {AGE_BAND_LABELS[person.ageBand]}</span>}
      </div>
    </div>
    {!editing ? <>
      <Tags items={person.devices.map((d) => DEVICES[d])} apps={person.apps.map((a) => APPS[a].label)} ai={person.ai.map((t) => AI_TOOLS[t])} />
      <p className={styles.line}>Main account: {ACCOUNTS[person.account]}</p>
      {person.account !== "none" && <p className={styles.line}>{recoveryWords(map, person.recovery, viewing.label)}</p>}
      <p className={styles.line}>Checks with: {checks}</p>
      {approved("w3-two-homes") && person.homes === "two" && <p className={styles.line}>{HOMES.two}</p>}
      <PhoneChange map={map} person={person} today={today} save={save} onAdd={onAdd} />
      {bandDue && <div className={styles.row}>
        <span className={`${styles.tag} ${styles.tagDue}`}>Still age {AGE_BAND_LABELS[person.ageBand!]}?</span>
        <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => { void afterSave(save(confirmBand(map, person.id, today)), (saved) => { if (saved) onConfirmed?.(person.id); }); }}>Yes, still right</button>
      </div>}
      {open > 0 ? <p className={styles.open} style={{ margin: 0 }}>{open} {open === 1 ? "action" : "actions"} to do</p> : null}
    </> : <div ref={fields}>
      {person.role === "child" && <label className={styles.field}>Age band
        <select className={styles.select} value={person.ageBand} onChange={(e) => set({ ageBand: e.target.value as AgeBand, bandOn: today })}>
          {AGE_BANDS.map((b) => <option key={b} value={b}>{AGE_BAND_LABELS[b]}</option>)}
        </select></label>}
      {person.role === "child" && approved("w3-two-homes") && <label className={styles.field}>Homes
        <select className={styles.select} value={person.homes ?? "one"} onChange={(e) => keep(setHomes(map, person.id, e.target.value as Homes))}>
          {keys(HOMES).map((h) => <option key={h} value={h}>{HOMES[h]}</option>)}
        </select></label>}
      {(person.role === "adult" || person.role === "older") && <label className={styles.field}>Shown as
        <select className={styles.select} value={person.relation} onChange={(e) => set({ relation: e.target.value as Relation })}>
          {RELATIONS_FOR[person.role as Exclude<Role, "you" | "child">].map((r) => <option key={r} value={r}>{RELATIONS[r]}</option>)}
        </select></label>}
      <Chips label="Devices" options={keys(DEVICES)} labels={DEVICES} selected={person.devices} onToggle={(d) => set({ devices: toggleIn(person.devices, d) })} />
      <Chips label="Apps and games" options={keys(APPS)} labels={APP_LABELS} selected={person.apps} onToggle={(a) => set({ apps: toggleIn(person.apps, a) })} />
      <Chips label="AI tools" options={keys(AI_TOOLS)} labels={AI_TOOLS} selected={person.ai} onToggle={(t) => set({ ai: toggleIn(person.ai, t) })} />
      <div className={styles.fields}>
        <AnswerSelect map={map} person={person} field="account" save={keep} />
        {person.account !== "none" && person.account !== "unsure" && <AnswerSelect map={map} person={person} field="recovery" save={keep} />}
        <AnswerSelect map={map} person={person} field="checksWith" save={keep} />
      </div>
    </div>}
    <div className={`${styles.row} ${styles.noPrint}`}>
      <button type="button" className={`button button-secondary ${styles.button}`} aria-expanded={editing} onClick={onEdit}>{editing ? "Done editing" : viewing.me(person) ? "Edit your details" : `Edit ${label}`}</button>
      {!editing && <NextLink className={`${styles.small} ${styles.tapLink}`} href="/library/programmes"
        onClick={(e) => { if (sameTabClick(e)) aimAtPerson(person.id, map); }}>
        Start a programme{viewing.me(person) ? "" : <span className="visually-hidden"> for {label}</span>}
      </NextLink>}
      {editing && person.role !== "you" && !viewing.me(person) && !removing && <button type="button" ref={askButton} className={`button button-secondary ${styles.button}`}
        onClick={() => { if (approved("remove-confirm") || sharingHere) setRemoving(true); else remove(); }}>Remove from the map</button>}
    </div>
    {editing && removing && <div className={`${styles.row} ${styles.noPrint}`} role="group" aria-labelledby={`remove-${person.id}`}
      onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); keepPerson(); } }}>
      <p id={`remove-${person.id}`} ref={question} tabIndex={-1} style={{ margin: 0 }}>Remove {label} from the map? Their completed steps and programme progress will be deleted. Any ‘Checks with’ or ‘Who can get them back in’ answers naming them will reset to ‘Not answered yet’.</p>
      {/* Taking someone off the map isn't taking away their access (Astra roll-93 Q03 J01-5). */}
      {sharingHere && <p className={styles.small} style={{ margin: 0 }}>This only changes the map. It doesn’t take away anyone’s access to the shared plan. To do that, remove their browsers on the Sharing page. The other adults may see this change on the map. <a href="/library/household/sharing">Open Sharing</a></p>}
      <button type="button" className={`button button-primary ${styles.button}`} onClick={remove}>Remove from the map</button>
      <button type="button" className={`button button-secondary ${styles.button}`} onClick={keepPerson}>Keep it</button>
    </div>}
  </>;
}

function Tags({ items, apps, ai }: { items: string[]; apps: string[]; ai: string[] }) {
  if (!items.length && !apps.length && !ai.length) return <p className={`${styles.line} ${styles.muted}`}>Not answered yet</p>;
  return <ul className={styles.chips} aria-label="Devices, apps and AI tools">
    {items.map((t) => <li key={t} className={styles.tag}>{t}</li>)}
    {apps.map((t) => <li key={t} className={styles.tag}>{t}</li>)}
    {ai.map((t) => <li key={t} className={`${styles.tag} ${styles.tagAi}`}>{t} <span className="visually-hidden">(AI tool)</span></li>)}
  </ul>;
}
