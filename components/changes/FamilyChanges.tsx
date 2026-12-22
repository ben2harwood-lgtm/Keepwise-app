"use client";
import React, { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import NextLink from "next/link";
import { sliceReaders } from "../../features/_shell/generated-state";
import { COPY, dateLine } from "../../lib/changes/copy";
import { sortForHousehold, type Reason } from "../../lib/changes/match";
import { readFamilyUpdates, toggleRead, UPDATES_SLICE } from "../../lib/changes/state";
import type { FamilyChange } from "../../lib/changes/types";
import { personLabel, type HouseholdMap, type PersonId } from "../../lib/household/state";
import { useMember } from "../../lib/member/browser";
import type { MemberSchema } from "../../lib/member/types";
import { useSharingHere } from "../../lib/sync/viewer";
import { householdDisplay } from "../household/display";
import { formatDay } from "../household/parts";
import styles from "./changes.module.css";

const PAGE = "/library/whats-changing";
const HOUSEHOLD = "/library/household";
/** The dashboard names the newest few. The page has them all. */
const ON_DASHBOARD = 3;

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
  return { member, display, stored, read: new Set(stored?.read ?? []) };
}

/** "Child 1 (Roblox), Child 2 (Roblox)". People are named as they are on the map, never by name. */
export function whyText(why: readonly Reason[], map: HouseholdMap, viewer: PersonId | null): string {
  return why.map(({ person, because }) => {
    const found = person && map.people.find((p) => p.id === person);
    if (!found) return because.join(", ");
    return personLabel(map, found, viewer) + (because.length ? ` (${because.join(", ")})` : "");
  }).join("; ");
}

function Change({ change, why, read, onRead }: { change: FamilyChange; why?: string; read: boolean; onRead?: () => void }) {
  const id = change.id.toLowerCase();
  return <article id={id} className={`kw-glass ${styles.change}`} data-read={read || undefined} aria-labelledby={`${id}-title`}>
    <p className={styles.meta}><span className={styles.kind}>{COPY[change.kind]}</span> <time dateTime={change.date}>{dateLine(change)}</time>
      {read && <span className={styles.readMark}>{COPY.read}</span>}</p>
    <h3 id={`${id}-title`}>{change.title}</h3>
    {why && <p className={styles.why}><b>{COPY.why}:</b> {why}</p>}
    {change.rechecking && <p className={styles.recheck} role="note">{COPY.rechecking}</p>}
    <dl>
      <dt>{change.state === "planned" ? COPY.planned : COPY.changed}</dt><dd>{change.changed}</dd>
      <dt>{COPY.means}</dt><dd>{change.means}</dd>
      <dt>{COPY.todo}</dt><dd>{change.todo}</dd>
    </dl>
    {/* Prefetching would tell the server which changes match this household. */}
    {change.link && <p><NextLink prefetch={false} className={styles.link} href={change.link.href}>{change.link.label}</NextLink></p>}
    <div className={styles.foot}>
      <details>
        <summary>{COPY.sources}</summary>
        <ul>{change.sources.map((s) => <li key={s.url}>
          <a href={s.url} rel="noreferrer">{s.title}</a> ({COPY.checkedOn} <time dateTime={s.checkedOn}>{formatDay(s.checkedOn)}</time>)
        </li>)}</ul>
      </details>
      {onRead && <button type="button" className="button button-secondary" onClick={onRead} aria-describedby={`${id}-title`}>
        {read ? COPY.markUnread : COPY.markRead}</button>}
    </div>
  </article>;
}

function List({ children }: { children: ReactNode }) { return <div className={styles.list}>{children}</div>; }

export function FamilyChanges(props: Props) {
  const { changes } = props;
  const { member, display, stored, read } = useFamilyChanges(props);
  const ids = changes.map(({ id }) => id);
  const settled = display.view !== "checking";
  // The order is set once, when the page opens, so marking one as read doesn't move it from under a finger or the focus.
  const [readFirst, setReadFirst] = useState<ReadonlySet<string> | null>(null);
  useEffect(() => { if (settled) setReadFirst((before) => before ?? new Set(stored?.read ?? [])); }, [settled, stored]);
  // The list arrives after the browser has looked for the address's #chg-001, so go to it now.
  useEffect(() => {
    const target = settled && /^#chg-\d{3}$/.test(window.location.hash) ? document.getElementById(window.location.hash.slice(1)) : null;
    if (!target) return;
    target.closest("details")?.setAttribute("open", "");
    target.scrollIntoView();
  }, [settled]);
  const mark = (id: string) => () => {
    member.update((current) => current.version !== 2 ? current
      : { ...current, slices: { ...current.slices, [UPDATES_SLICE]: toggleRead(readFamilyUpdates(current.slices[UPDATES_SLICE]) ?? stored, id, ids) } });
  };
  const canMark = member.ready && !member.readError;
  const card = (change: FamilyChange, why?: string) =>
    <Change key={change.id} change={change} why={why} read={read.has(change.id)} onRead={canMark ? mark(change.id) : undefined} />;

  let body: ReactNode;
  if (!changes.length) body = <p>{COPY.empty}</p>;
  else if (display.view === "checking") body = <p role="status">{COPY.checking}</p>;
  else if (display.view === "map") {
    const { map, viewer } = display;
    const { yours, others } = sortForHousehold(changes, map);
    // Unread first. The order inside each half stays as published.
    const order = readFirst ?? read;
    const ordered = [...yours.filter(({ change }) => !order.has(change.id)), ...yours.filter(({ change }) => order.has(change.id))];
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

  return <section className={styles.section} aria-labelledby="family-changes">
    <h2 id="family-changes">{COPY.heading}</h2>
    <p>{COPY.intro}</p>
    {body}
    <p role="status" className={styles.status}>{member.message}</p>
  </section>;
}

/** On the dashboard: unread changes that match this household, or nothing at all. */
export function FamilyChangesGlance(props: Props) {
  const { display, read } = useFamilyChanges(props);
  if (display.view !== "map") return null;
  const { map, viewer } = display;
  const fresh = sortForHousehold(props.changes, map).yours.filter(({ change }) => !read.has(change.id) && !change.rechecking);
  if (!fresh.length) return null;
  return <section className={`kw-glass ${styles.glance}`} aria-labelledby="family-changes-glance">
    <h2 id="family-changes-glance">{COPY.heading}</h2>
    <ul>{fresh.slice(0, ON_DASHBOARD).map(({ change, why }) => <li key={change.id}>
      <NextLink prefetch={false} href={`${PAGE}#${change.id.toLowerCase()}`}>
        <b>{change.title}</b>
        <small>{dateLine(change)} · {whyText(why, map, viewer)}</small>
      </NextLink>
    </li>)}</ul>
    <NextLink prefetch={false} className={styles.link} href={PAGE}>{COPY.seeAll}</NextLink>
  </section>;
}
