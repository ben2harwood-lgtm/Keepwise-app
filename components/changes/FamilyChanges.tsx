"use client";
import React, { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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

type Props = { changes: FamilyChange[]; baseSchema: MemberSchema; sharingEnabled: boolean };

function useFamilyChanges({ baseSchema, sharingEnabled }: Omit<Props, "changes">) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const member = useMember(schema);
  const here = useSharingHere(sharingEnabled);
  // A sharing record that can't be read never settles, so show the full list instead of waiting for it.
  const now = member.ready && here.unknown ? { view: "error" } as const : householdDisplay(member, here);
  // Coming back to the tab checks sharing again. Keep the list on screen meanwhile: it is only read, never edited.
  const last = useRef(now);
  if (now.view !== "checking") last.current = now;
  const display = last.current;
  const stored = member.state.version === 2 ? readFamilyUpdates(member.state.slices[UPDATES_SLICE]) : null;
  return { member, display, stored };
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
  return <article id={id} className={`kw-glass ${styles.change}`} data-answer={answer ?? undefined} aria-labelledby={`${id}-title`}>
    <p className={styles.meta}><span className={styles.kind}>{COPY[change.kind]}</span> <time dateTime={change.date}>{dateLine(change)}</time></p>
    <h3 id={`${id}-title`}>{change.title}</h3>
    {why && <p className={styles.why}><b>{COPY.why}:</b> {why}</p>}
    {change.rechecking && <p className={styles.recheck} role="note">{COPY.rechecking}</p>}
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

/** `children` is the page's older content about our own guides. It folds away for a family with a map. */
export function FamilyChanges({ children, guidesOpen = false, ...props }: Props & { children?: ReactNode; guidesOpen?: boolean }) {
  const { changes } = props;
  const { member, display, stored } = useFamilyChanges(props);
  const ids = changes.map(({ id }) => id);
  const settled = display.view !== "checking";
  // The order is set once, when the page opens, so answering one doesn't move it from under a finger or the focus.
  const [atOpen, setAtOpen] = useState<{ stored: typeof stored } | null>(null);
  useEffect(() => { if (settled) setAtOpen((before) => before ?? { stored }); }, [settled, stored]);
  // The list arrives after the browser has looked for the address's #chg-001, so go to it now.
  useEffect(() => {
    const target = settled && /^#chg-\d{3}$/.test(window.location.hash) ? document.getElementById(window.location.hash.slice(1)) : null;
    if (!target) return;
    target.closest("details")?.setAttribute("open", "");
    target.scrollIntoView();
  }, [settled]);
  const mark = (id: string) => (answer: Answer) => {
    member.update((current) => current.version !== 2 ? current
      : { ...current, slices: { ...current.slices, [UPDATES_SLICE]: toggleAnswer(readFamilyUpdates(current.slices[UPDATES_SLICE]) ?? stored, id, answer, ids) } });
  };
  const canMark = member.ready && !member.readError;
  const card = (change: FamilyChange, why?: string) =>
    <Change key={change.id} change={change} why={why} answer={answerTo(stored, change.id)} onAnswer={canMark ? mark(change.id) : undefined} />;

  let body: ReactNode;
  if (!changes.length) body = <p>{COPY.empty}</p>;
  else if (display.view === "checking") body = <p role="status">{COPY.checking}</p>;
  else if (display.view === "map") {
    const { map, viewer } = display;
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
    <p>{display.view === "empty" ? COPY.noMap : COPY.unmatched} <NextLink prefetch={false} href={HOUSEHOLD}>{COPY.openHousehold}</NextLink></p>
    <List>{changes.map((change) => card(change))}</List>
  </>;

  return <><section className={styles.section} aria-labelledby="family-changes">
    <h2 id="family-changes">{COPY.heading}</h2>
    <p>{COPY.intro}</p>
    {body}
    <p role="status" className={styles.status}>{member.message}</p>
  </section>
  {children && (display.view === "map" || display.view === "checking"
    ? <details className={styles.others} open={guidesOpen}><summary>{COPY.guides}</summary>{children}</details> : children)}
  </>;
}

/**
 * The one line on the dashboard: the newest unanswered change that matches this household, or nothing at all. Never on
 * the day the household was set up. Leaving it out for something more urgent is fine: only the parent's own answer on
 * the page marks a change, so it comes back.
 */
export function FamilyChangesGlance(props: Props) {
  const { display, stored } = useFamilyChanges(props);
  const today = useLocalDay();
  if (display.view !== "map" || display.map.madeOn === today) return null;
  const { map, viewer } = display;
  const fresh = sortForHousehold(props.changes, map).yours.filter(({ change }) => !answerTo(stored, change.id) && !change.rechecking);
  if (!fresh.length) return null;
  const [{ change, why }] = fresh;
  return <section className={`kw-glass ${styles.glance}`} aria-labelledby="family-changes-glance">
    <h2 id="family-changes-glance">{COPY.heading}</h2>
    <NextLink prefetch={false} className={styles.newest} href={`${PAGE}#${change.id.toLowerCase()}`}>
      <b>{change.title}</b>
      <small>{dateLine(change)} · {whyText(why, map, viewer)}</small>
    </NextLink>
    {fresh.length > 1 && <NextLink prefetch={false} className={styles.link} href={PAGE}>{COPY.seeAll} {fresh.length}</NextLink>}
  </section>;
}
