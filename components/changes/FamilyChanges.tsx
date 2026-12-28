"use client";
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import NextLink from "next/link";
import { sliceReaders } from "../../features/_shell/generated-state";
import { COPY, dateLine } from "../../lib/changes/copy";
import { sortForHousehold, type Reason } from "../../lib/changes/match";
import { answerTo, readFamilyUpdates, toggleAnswer, UPDATES_SLICE, type Answer } from "../../lib/changes/state";
import type { FamilyChange } from "../../lib/changes/types";
import { personLabel, type HouseholdMap, type PersonId } from "../../lib/household/state";
import { useMember } from "../../lib/member/browser";
import type { MemberSchema } from "../../lib/member/types";
import { useSharingHere } from "../../lib/sync/viewer";
import { householdDisplay, useLocalDay } from "../household/display";
import { formatDay } from "../household/parts";
import styles from "./changes.module.css";

const PAGE = "/library/whats-changing";
const HOUSEHOLD = "/library/household";

/** React warns about layout effects on the server, where there is nothing to paint. */
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

type Props = { changes: FamilyChange[]; baseSchema: MemberSchema; sharingEnabled: boolean };

function useFamilyChanges({ changes: sent, baseSchema, sharingEnabled }: Props) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const member = useMember(schema);
  const here = useSharingHere(sharingEnabled);
  // A sharing record that can't be read never settles, so show the full list instead of waiting for it.
  const now = member.ready && here.unknown ? { view: "error" } as const : householdDisplay(member, here);
  // A tab left open past a notice's last day stops showing it.
  const today = useLocalDay();
  const changes = sent.filter(({ reviewBy }) => today <= reviewBy);
  const stored = member.state.version === 2 ? readFamilyUpdates(member.state.slices[UPDATES_SLICE]) : null;
  return { member, now, stored, changes, today };
}

/** "Child 1 (Roblox), Child 2 (Roblox)". People are named as they are on the map, never by name. */
export function whyText(why: readonly Reason[], map: HouseholdMap, viewer: PersonId | null): string {
  return why.map(({ person, because }) => {
    const found = person && map.people.find((p) => p.id === person);
    if (!found) return because.join(", ");
    return personLabel(map, found, viewer) + (because.length ? ` (${because.join(", ")})` : "");
  }).join("; ");
}

function Change({ change, why, answer, onAnswer }: { change: FamilyChange; why?: string; answer: Answer | null; onAnswer?: (answer: Answer) => void }) {
  const id = change.id.toLowerCase();
  return <article id={id} className={`kw-glass ${styles.change}`} data-answer={answer ?? undefined} aria-labelledby={`${id}-title`} tabIndex={-1}>
    <p className={styles.meta}><span className={styles.kind}>{COPY[change.kind]}</span> <time dateTime={change.date}>{dateLine(change)}</time></p>
    <h3 id={`${id}-title`}>{change.title}</h3>
    {/* Folded, so a glance at the screen doesn't say which child uses what. */}
    {why && <details className={styles.why}><summary>{COPY.why}</summary><p>{why}</p></details>}
    {/* Advice being checked again can't be followed or ticked off. Its official pages stay below. */}
    {change.rechecking ? <p className={styles.recheck} role="note">{COPY.rechecking}</p> : <>
    <dl>
      <dt>{change.state === "planned" ? COPY.planned : COPY.changed}</dt><dd>{change.changed}</dd>
      <dt>{COPY.means}</dt><dd>{change.means}</dd>
      <dt>{COPY.todo}</dt><dd>{change.todo}</dd>
    </dl>
    {/* Prefetching would tell the server which changes match this household. */}
    {change.link && <p>{change.link.href.startsWith("https://")
      ? <a className={styles.link} href={change.link.href} rel="noreferrer">{change.link.label}</a>
      : <NextLink prefetch={false} className={styles.link} href={change.link.href}>{change.link.label}</NextLink>}</p>}
    {/* Toggles, so the button someone pressed stays where it is and keeps the focus. */}
    {onAnswer && <div className={styles.answers} role="group" aria-labelledby={`${id}-title`}>
      {(["done", "notForUs"] as const).map((kind) => <button key={kind} type="button" className="button button-secondary"
        aria-pressed={answer === kind} onClick={() => onAnswer(kind)}>{COPY[kind]}</button>)}
    </div>}
    </>}
    <div className={styles.foot}>
      <details>
        <summary>{COPY.sources}</summary>
        <ul>{change.sources.map((s) => <li key={s.url}>
          <a href={s.url} rel="noreferrer">{s.title}</a> ({COPY.checkedOn} <time dateTime={s.checkedOn}>{formatDay(s.checkedOn)}</time>)
        </li>)}</ul>
      </details>
    </div>
  </article>;
}

function List({ children }: { children: ReactNode }) { return <div className={styles.list}>{children}</div>; }

type Screen = { children?: ReactNode; guidesOpen?: boolean };

/** `children` is the page's older content about our own guides. It folds away for a family with a map. */
export function FamilyChanges({ children, guidesOpen, ...props }: Props & Screen) {
  const page = useFamilyChanges(props);
  const { now } = page;
  const settled = now.view !== "checking";
  // Whose page this is. Null when we can't confirm it.
  const home = now.view === "map" ? JSON.stringify([now.map, now.viewer]) : now.view === "empty" ? "empty" : null;
  const confirmed = useRef<string | null>(null);
  if (settled) confirmed.current = home;
  // A different household or viewer, or one we can't confirm, starts at the heading. The reader's place would show the
  // next person what was being read. This runs before the browser paints.
  const heading = useRef<HTMLHeadingElement>(null);
  const last = useRef<{ home: string | null; checking: boolean } | null>(null);
  useBeforePaint(() => {
    const before = last.current;
    if (!settled) { if (before) before.checking = true; return; }
    last.current = { home, checking: false };
    if (!before || (before.home === home && (home !== null || !before.checking))) return;
    // Focus too, or the next Tab press would carry on from the notice that was being read.
    if (document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
    // On a zoomed-in phone the visible part can start below the top of the page's own window.
    if (heading.current && heading.current.getBoundingClientRect().top < (window.visualViewport?.offsetTop ?? 0)) heading.current.scrollIntoView({ behavior: "instant" });
  }, [settled, home]);
  // The key makes React start again for anyone else, so nothing the list remembers can pass from one to the other.
  return <ChangesScreen key={confirmed.current ?? "unconfirmed"} page={page} home={home} heading={heading} guidesOpen={guidesOpen}>{children}</ChangesScreen>;
}

/** Everything in here is forgotten when the household or viewer changes. Keep all state for the list inside it. */
function ChangesScreen({ children, guidesOpen = false, page, home, heading }: Screen & { page: ReturnType<typeof useFamilyChanges>; home: string | null; heading: RefObject<HTMLHeadingElement> }) {
  const { member, now, stored, changes } = page;
  // Coming back to the tab checks again whose household this is. Until that settles, nothing of the last household stays
  // in the page. Only the height of its list and the reader's place are kept, so the page doesn't jump.
  const settled = now.view !== "checking";
  const list = useRef<HTMLDivElement>(null);
  const kept = useRef<{ height: number; at?: string } | null>(null);
  const folds = useRef(true);
  if (settled) folds.current = now.view === "map";
  else if (!kept.current && list.current) kept.current = { height: list.current.offsetHeight, at: list.current.contains(document.activeElement) ? document.activeElement?.closest("article")?.id : undefined };
  useEffect(() => {
    if (!settled || !kept.current) return;
    const { at } = kept.current;
    kept.current = null;
    if (at && home && document.activeElement === document.body) document.getElementById(at)?.focus({ preventScroll: true });
  }, [settled, home]);
  // The order is set once, when the page opens, so answering one doesn't move it from under a finger or the focus.
  const [atOpen, setAtOpen] = useState<{ stored: typeof stored } | null>(null);
  useEffect(() => { if (settled) setAtOpen((before) => before ?? { stored }); }, [settled, stored]);
  // "Saved" is only for the person who just answered.
  const [answeredHere, setAnsweredHere] = useState(false);
  useEffect(() => { if (!settled) setAnsweredHere(false); }, [settled]);
  const mark = (id: string) => (answer: Answer) => {
    setAnsweredHere(true);
    member.update((current) => current.version !== 2 ? current
      : { ...current, slices: { ...current.slices, [UPDATES_SLICE]: toggleAnswer(readFamilyUpdates(current.slices[UPDATES_SLICE]) ?? stored, id, answer) } });
  };
  const canMark = now.view === "map" || now.view === "empty";
  const card = (change: FamilyChange, why?: string) =>
    <Change key={change.id} change={change} why={why} answer={canMark ? answerTo(stored, change.id) : null} onAnswer={canMark ? mark(change.id) : undefined} />;

  let body: ReactNode;
  if (!changes.length) body = <p>{COPY.empty}</p>;
  else if (!settled) body = <p role="status" className={styles.wait}>{COPY.checking}</p>;
  else if (now.view === "map") {
    const { map, viewer } = now;
    const { yours, others } = sortForHousehold(changes, map);
    // Unanswered first. The order inside each half stays as published.
    const answered = ({ change }: { change: FamilyChange }) => answerTo(atOpen ? atOpen.stored : stored, change.id) !== null;
    const ordered = [...yours.filter((entry) => !answered(entry)), ...yours.filter(answered)];
    body = <>
      {ordered.length ? <List>{ordered.map(({ change, why }) => card(change, whyText(why, map, viewer)))}</List> : <p>{COPY.none}</p>}
      {others.length > 0 && <details className={styles.others} open={!ordered.length}>
        <summary>{COPY.others} ({others.length})</summary>
        <List>{others.map((change) => card(change))}</List>
      </details>}
    </>;
  } else body = <>
    <p>{now.view === "empty" ? COPY.noMap : COPY.unmatched} <NextLink prefetch={false} href={HOUSEHOLD}>{COPY.openHousehold}</NextLink></p>
    <List>{changes.map((change) => card(change))}</List>
  </>;

  return <><section className={styles.section} aria-labelledby="family-changes">
    <h2 id="family-changes" ref={heading} tabIndex={-1}>{COPY.heading}</h2>
    <p>{COPY.intro}</p>
    <div ref={list} style={!settled && kept.current ? { minHeight: kept.current.height } : undefined}>{body}</div>
    <p role="status" className={styles.status}>{settled && (answeredHere || member.readError) ? member.message : ""}</p>
  </section>
  {children && (folds.current
    ? <details className={styles.others} open={guidesOpen}><summary>{COPY.guides}</summary>{children}</details> : children)}
  </>;
}

/**
 * The one line on the dashboard: how many unanswered changes match this household, or nothing at all. It names no app,
 * device or child, because anyone may see an open dashboard. Never on the day the household was set up. Leaving it out
 * for something more urgent is fine: only the parent's own answer on the page marks a change, so it comes back.
 */
export function FamilyChangesGlance(props: Props) {
  const { now, stored, changes, today } = useFamilyChanges(props);
  if (now.view !== "map" || now.map.madeOn === today) return null;
  const waiting = sortForHousehold(changes, now.map).yours.filter(({ change }) => !answerTo(stored, change.id) && !change.rechecking).length;
  if (!waiting) return null;
  return <section className={`kw-glass ${styles.glance}`} aria-labelledby="family-changes-glance">
    <h2 id="family-changes-glance">{COPY.heading}</h2>
    <NextLink prefetch={false} className={styles.link} href={PAGE}>{waiting === 1 ? COPY.toCheckOne : `${waiting} ${COPY.toCheck}`}</NextLink>
  </section>;
}
