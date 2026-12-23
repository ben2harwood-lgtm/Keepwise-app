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
import { findGuides, GUIDE_GROUPS, GUIDE_LIST, guideHref, guideName, guidesFor, list } from "../lib/member/guide-list";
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
  return <GuideFinderView slugs={slugs} ready={seen || loaded}
    household={display.view === "map" ? { map: display.map, viewer: display.viewer } : display.view === "empty" ? null : undefined} />;
}

export function GuideFinderView({ slugs, household, ready = true }: {
  slugs: readonly string[]; ready?: boolean;
  /** null: no map yet. undefined: a map we can't show, such as one still being read, so nothing is said about it. */
  household: { map: HouseholdMap; viewer: PersonId | null } | null | undefined;
}) {
  const [query, setQuery] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const asked = query.trim();
  const found = findGuides(slugs, asked);
  const byName = [...slugs].sort((a, b) => GUIDE_LIST[a].name.localeCompare(GUIDE_LIST[b].name, "en-GB"));
  const asking = asked !== "";
  // The first letter brings the box to the top, so on a phone the answers are above the keyboard.
  useEffect(() => { if (asking) box.current?.scrollIntoView({ block: "start" }); }, [asking]);
  // Hidden, not missing, until the household map is read: otherwise the list jumps down when the child's apps arrive.
  return <div className={styles.page} data-ready={ready || undefined}>
    {household !== undefined && <YourChildren household={household} />}
    <div role="search" ref={box} tabIndex={-1} className={styles.find}>
      <label htmlFor="guide-query">Find an app or device</label>
      <input id="guide-query" type="search" autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search"
        value={query} onChange={(event) => setQuery(event.target.value)} />
    </div>
    <p role="status" className="visually-hidden">{asked ? found.length === 1 ? "1 result found" : `${found.length} results found` : ""}</p>
    {asked ? <div className={styles.answers}>{found.length > 0
      ? <Names items={found.map((slug) => ({ slug, label: guideName(slug) }))} />
      : <div className={styles.none}>
        <p><b>No guides matched your search.</b> Try just the app or device name, or browse all guides.</p>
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

const NotCovered = () => <>
  <p>Check who can contact your child or see their posts or location. Find out how to block and report someone. Check the app’s age rules, what your child might see and whether they can spend money in it.</p>
  <p><a href="/emergency">Something happening now? Official help</a></p>
</>;

function Names({ items }: { items: { slug: string; label: string }[] }) {
  return <ul className={styles.names}>{items.map(({ slug, label }) =>
    <li key={slug}><Link prefetch={false} href={guideHref(slug)}>{label}</Link></li>)}</ul>;
}

const Chips = ({ items }: { items: { slug: string; label: string }[] }) =>
  <ul className={styles.chips}>{items.map(({ slug, label }) =>
    <li key={slug}><Link prefetch={false} href={guideHref(slug)}>{label}</Link></li>)}</ul>;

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
  return <section className={`kw-glass ${styles.yours}`} aria-label="What your children use">
    {known.map(({ person, guides, unsure, missing }) => <div key={person.k ?? person.id}>
      <h2>{personLabel(household!.map, person, household!.viewer)}{person.ageBand && <small> Age {AGE_BAND_LABELS[person.ageBand]}</small>}</h2>
      {guides.length > 0 && <Chips items={guides} />}
      {unsure.map(({ device, question, options }) => <div key={device} className={styles.which}>
        <p><b>{device}.</b> {question}</p>
        <Chips items={options} />
      </div>)}
      {missing.length > 0 && <details className={styles.missing}>
        <summary><span>No guide yet for {list(missing)}.</span> <u>What to check</u></summary>
        <NotCovered />
      </details>}
    </div>)}
    {canAdd && <Link prefetch={false} className={styles.change} href={`${MAP}#the-map`}>Change what they use</Link>}
  </section>;
}
