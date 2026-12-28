"use client";
/**
 * /library/platforms: the guides for what your own child uses, a box to find any other by name, then every name.
 * The child's apps come from the household map in this browser. Nothing typed here is saved or sent.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { sliceReaders } from "../features/_shell/generated-state";
import { useMember } from "../lib/member/browser";
import type { MemberSchema } from "../lib/member/types";
import { askWhich, findGuides, GUIDE_GROUPS, GUIDE_LIST, guideHref, guideName, guidesFor, isGuideName, list, noGuide } from "../lib/member/guide-list";
import { AGE_BAND_LABELS } from "../lib/household/catalogue";
import { personLabel, type HouseholdMap, type PersonId } from "../lib/household/state";
import { servedPath } from "../lib/release";
import { useSharingHere } from "../lib/sync/viewer";
import { householdDisplay } from "./household/display";
import styles from "./guide-finder.module.css";

const MAP = "/library/household";

export function GuideFinder({ slugs, baseSchema }: { slugs: readonly string[]; baseSchema: MemberSchema }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const member = useMember(schema);
  const here = useSharingHere(true);
  const display = householdDisplay(member, here);
  // Sharing is read again each time someone comes back to this tab. Once shown, the page must not disappear.
  const loaded = member.ready && here.loaded;
  const [seen, setSeen] = useState(false);
  useEffect(() => { if (loaded) setSeen(true); }, [loaded]);
  // A read that fails, or takes too long to answer, counts as someone new: the box empties and can be used again.
  const looking = !here.loaded ? undefined : here.unknown ? "error" : whoIsLooking(display, here.shared);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (looking !== undefined) { setSlow(false); return; }
    const timer = setTimeout(() => setSlow(true), 3000);
    return () => clearTimeout(timer);
  }, [looking]);
  return <GuideFinderView slugs={slugs} ready={seen || loaded} looking={looking ?? (slow ? "error" : undefined)}
    household={display.view === "map" ? { map: display.map, viewer: display.viewer } : display.view === "empty" ? null : undefined} />;
}

/**
 * Who this browser is showing the page to, or undefined while that is still being read. Only a family that shares has
 * said which adult uses this browser ("map:"). Every other answer names nobody, so it never proves it's the same person.
 */
export function whoIsLooking(display: ReturnType<typeof householdDisplay>, shared: boolean): string | undefined {
  if (display.view === "checking") return undefined;
  return display.view === "map" && shared ? `map:${display.viewer ?? ""}` : display.view;
}

export function GuideFinderView({ slugs, household, looking, ready = true }: {
  slugs: readonly string[]; ready?: boolean; looking?: string;
  /** null: no map yet. undefined: a map we can't show, such as one still being read, so nothing is said about it. */
  household: { map: HouseholdMap; viewer: PersonId | null } | null | undefined;
}) {
  const [query, setQuery] = useState("");
  // What one adult typed must not be there for the next. Nothing typed shows while the browser checks who is looking,
  // and it comes back only for the same known adult.
  const known = (who?: string) => who?.startsWith("map:") ?? false;
  const [last, setLast] = useState(looking);
  const [waited, setWaited] = useState(false);
  if (looking === undefined) {
    if (!waited) setWaited(true);
  } else if (waited || looking !== last) {
    if (last !== undefined && (looking !== last || !known(looking))) setQuery("");
    setLast(looking);
    setWaited(false);
  }
  // With nobody known, nothing typed is kept once they leave the tab.
  const nobody = !known(looking ?? last);
  useEffect(() => {
    if (!nobody) return;
    const left = () => { if (document.visibilityState === "hidden") setQuery(""); };
    document.addEventListener("visibilitychange", left);
    return () => document.removeEventListener("visibilitychange", left);
  }, [nobody]);
  const box = useRef<HTMLDivElement>(null);
  const checking = looking === undefined && last !== undefined;
  const asked = checking ? "" : query.trim();
  const none = noGuide(asked);
  const found = findGuides(slugs, asked);
  const which = askWhich(asked);
  const count = found.length + (which?.options.length ?? 0);
  const byName = [...slugs].sort((a, b) => GUIDE_LIST[a].name.localeCompare(GUIDE_LIST[b].name, "en-GB"));
  const asking = query.trim() !== "";
  // The first letter brings the box to the top, so on a phone the answers are above the keyboard.
  useEffect(() => { if (asking) box.current?.scrollIntoView({ block: "start" }); }, [asking]);
  // Hidden, not missing, until the household map is read: otherwise the list jumps down when the child's apps arrive.
  return <div className={styles.page} data-ready={ready || undefined}>
    {household !== undefined && <YourChildren household={household} />}
    <div role="search" ref={box} tabIndex={-1} className={styles.find}>
      <label htmlFor="guide-query">Find an app or device</label>
      <input id="guide-query" type="search" autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search"
        value={checking ? "" : query} readOnly={checking} onChange={(event) => setQuery(event.target.value)} />
    </div>
    {checking && asking && <p aria-hidden="true">Checking who’s here…</p>}
    <p role="status" className="visually-hidden">{checking && asking ? "Checking who’s here…" : none ? `No guide yet for ${none.name}.` : asked ? count === 1 ? "1 result found" : `${count} results found` : ""}</p>
    {asked ? <div className={styles.answers}>{count > 0 && !none
      ? <>
        {which && <div className={styles.which}>
          <p><b>{which.question}</b></p>
          <Chips items={which.options} />
        </div>}
        <Names items={found.map((slug) => ({ slug, label: guideName(slug) }))} />
        {!isGuideName(asked) && <Urgent />}
      </>
      : <div className={styles.none}>
        {none ? <p><b>No guide yet for {none.name}.</b></p>
          : <p><b>No guides matched your search.</b> Try just the app or device name, or browse all guides.</p>}
        <Urgent />
        {none?.general && <p>General advice: <Entry slug={none.general} label={guideName(none.general)} /></p>}
        <button type="button" className="button button-secondary" onClick={() => { setQuery(""); box.current?.focus(); }}>Browse all guides</button>
        <h2 className={styles.group}>What to check</h2>
        <NotCovered />
      </div>}</div>
      : GUIDE_GROUPS.map((group) => <section key={group} aria-label={group}>
        <h2 className={styles.group}>{group}</h2>
        <Names items={byName.filter((slug) => GUIDE_LIST[slug].group === group).map((slug) => ({ slug, label: GUIDE_LIST[slug].name }))} />
      </section>)}
  </div>;
}

/** Always in view, before any routine check. The first line is the one signed for /emergency (CLM-421-001), word for word. */
const Urgent = () => <div className={styles.urgent}>
  <p>If anyone is in immediate danger or someone is threatening violence, call 999 now.</p>
  <p><a href="/emergency">Something happening now? Get official help</a></p>
</div>;

const NotCovered = () =>
  <p>Check the app’s age rules. Together, check who can contact your child, see their posts or find their location. Show them how to report and block someone. Check what they might see and whether they can spend money.</p>;

function Names({ items }: { items: { slug: string; label: string }[] }) {
  return <ul className={styles.names}>{items.map(({ slug, label }) =>
    <li key={slug}><Entry slug={slug} label={label} /></li>)}</ul>;
}

/** Maker's help we have no checked address for is named, not linked. */
function Entry({ slug, label }: { slug: string; label: string }) {
  const href = guideHref(slug);
  return href ? <Link prefetch={false} href={href}>{label}</Link> : <span>{label}</span>;
}

const Chips = ({ items }: { items: { slug: string; label: string }[] }) =>
  <ul className={styles.chips}>{items.map(({ slug, label }) =>
    <li key={slug}><Entry slug={slug} label={label} /></li>)}</ul>;

function YourChildren({ household }: { household: { map: HouseholdMap; viewer: PersonId | null } | null }) {
  const canAdd = servedPath(MAP);
  const children = household?.map.people.filter(({ role }) => role === "child") ?? [];
  if (household && children.length === 0) return null; // Adults only: nothing to add for a child.
  const known = children.map((person) => ({ person, ...guidesFor(person) }))
    .filter(({ guides, unsure, missing }) => guides.length || unsure.length || missing.length);
  if (known.length === 0) return canAdd ? <section className={`kw-glass ${styles.yours}`}>
    <p>Add the apps your child uses. If we have a guide, it will appear here at the top.</p>
    <Link prefetch={false} className="button button-primary" href={household ? `${MAP}#the-map` : MAP}>Add your child’s apps</Link>
  </section> : null;
  const firstMissing = known.find(({ missing }) => missing.length);
  return <section className={`kw-glass ${styles.yours}`} aria-label="What your children use">
    {known.map((child) => { const { person, guides, unsure, missing } = child; return <div key={person.k ?? person.id}>
      <h2>{personLabel(household!.map, person, household!.viewer)}{person.ageBand && <small> Age {AGE_BAND_LABELS[person.ageBand]}</small>}</h2>
      {guides.length > 0 && <Chips items={guides} />}
      {unsure.map(({ device, question, options }) => <div key={device} className={styles.which}>
        <p><b>{device}.</b> {question}</p>
        <Chips items={options} />
      </div>)}
      {child === firstMissing && <Urgent />}
      {missing.length > 0 && <details className={styles.missing}>
        <summary><span>No guide yet for {list(missing)}.</span> <u>What to check</u></summary>
        <NotCovered />
      </details>}
    </div>; })}
    {canAdd && <Link prefetch={false} className={styles.change} href={`${MAP}#the-map`}>Change what they use</Link>}
  </section>;
}
