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
import { findGuides, GUIDE_GROUPS, GUIDE_LIST, guidesFor, list } from "../lib/member/guide-list";
import { AGE_BAND_LABELS, APPS } from "../lib/household/catalogue";
import { personLabel, type HouseholdMap, type PersonId } from "../lib/household/state";
import { servedPath } from "../lib/release";
import { useSharingHere } from "../lib/sync/viewer";
import { householdDisplay } from "./household/display";
import styles from "./guide-finder.module.css";

const guideHref = (slug: string) => `/library/platforms/${slug}`;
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
    <div role="search" ref={box} className={styles.find}>
      <label htmlFor="guide-query">Find an app or device</label>
      <input id="guide-query" type="search" autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search"
        value={query} onChange={(event) => setQuery(event.target.value)} />
    </div>
    <p role="status" className="visually-hidden">{asked ? found.length === 1 ? "1 guide found" : `${found.length} guides found` : ""}</p>
    {asked ? <div className={styles.answers}>{found.length > 0
      ? <Names items={found.map((slug) => ({ slug, label: GUIDE_LIST[slug].name }))} />
      : <div className={styles.none}>
        <p><b>We don’t have a guide for that yet.</b> Try a shorter name.</p>
        <NotCovered />
        <p><a href="/emergency">Something happening now? Official help</a></p>
      </div>}</div>
      : GUIDE_GROUPS.map((group) => <section key={group} aria-label={group}>
        <h2 className={styles.group}>{group}</h2>
        <Names items={byName.filter((slug) => GUIDE_LIST[slug].group === group).map((slug) => ({ slug, label: GUIDE_LIST[slug].name }))} />
      </section>)}
  </div>;
}

const NotCovered = () =>
  <p>For an app we don’t cover, look at its minimum age, who can contact your child and what it costs before they join.</p>;

function Names({ items }: { items: { slug: string; label: string }[] }) {
  return <ul className={styles.names}>{items.map(({ slug, label }) =>
    <li key={slug}><Link prefetch={false} href={guideHref(slug)}>{label}</Link></li>)}</ul>;
}

function YourChildren({ household }: { household: { map: HouseholdMap; viewer: PersonId | null } | null }) {
  const canAdd = servedPath(MAP);
  const children = household?.map.people.filter(({ role }) => role === "child") ?? [];
  const known = children.map((person) => ({ person, ...guidesFor(person) }))
    .filter(({ guides, missing }) => guides.length || missing.length);
  if (known.length === 0) return canAdd ? <section className={`kw-glass ${styles.yours}`}>
    <p>Add the apps your child uses, and their guides will be here at the top.</p>
    <Link prefetch={false} className="button button-primary" href={household ? `${MAP}#the-map` : MAP}>Add your child’s apps</Link>
  </section> : null;
  return <section className={`kw-glass ${styles.yours}`} aria-label="What your children use">
    {known.map(({ person, guides, missing }) => <div key={person.k ?? person.id}>
      <h2>{personLabel(household!.map, person, household!.viewer)}{person.ageBand && <small> Age {AGE_BAND_LABELS[person.ageBand]}</small>}</h2>
      {guides.length > 0 && <ul className={styles.chips}>{guides.map(({ slug, label }) =>
        <li key={slug}><Link prefetch={false} href={guideHref(slug)}>{label}</Link></li>)}</ul>}
      {missing.length > 0 && (person.apps.every((app) => APPS[app].guide) ? <p className={styles.missing}>No guide yet for {list(missing)}.</p> : <details className={styles.missing}>
        <summary>No guide yet for {list(missing)}. <u>What to check</u></summary>
        <NotCovered />
      </details>)}
    </div>)}
    {canAdd && <Link prefetch={false} className={styles.change} href={`${MAP}#the-map`}>Change what they use</Link>}
  </section>;
}
