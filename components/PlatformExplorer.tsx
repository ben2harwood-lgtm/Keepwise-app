"use client";

import Link from "next/link";
import React, { Suspense, useState, type CSSProperties } from "react";
import type { PlatformCatalogueEntry as FullEntry } from "../lib/catalogue";

/** Only what the page shows, so 50 guides don't slow its first view. A missing comparison fact is unknown. */
export type ExplorerEntry = Pick<FullEntry, "slug" | "title" | "summary" | "guideHref" | "coverage" | "guideAgeBands" | "platformTags" | "topicTags"> & {
  source: Pick<FullEntry["source"], "providerUrl" | "sourceConsultedOn" | "declaredUpdatedAt" | "sourceAttributions">;
  comparison: Partial<FullEntry["comparison"]>;
};

export interface ExplorerFilters {
  query: string;
  age: string;
  purpose: string;
  control: string;
}

export const emptyExplorerFilters: ExplorerFilters = { query: "", age: "", purpose: "", control: "" };
// These are editorial topic tags, not claims that a provider offers a control.
const controlTopics = new Set(["contact", "privacy", "location", "spending", "screen-time", "filtering"]);

export function filterPlatformGuides(catalogue: readonly ExplorerEntry[], filters: ExplorerFilters) {
  const words = filters.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return catalogue.filter((entry) => {
    const text = [entry.title, entry.summary, entry.slug, ...entry.platformTags, ...entry.topicTags].join(" ").toLowerCase();
    return words.every((word) => text.includes(word)) &&
      (!filters.age || entry.guideAgeBands.some((band) => band === filters.age)) &&
      (!filters.purpose || entry.topicTags.includes(filters.purpose)) &&
      (!filters.control || entry.topicTags.includes(filters.control));
  });
}

const FIRST_CARDS = 4;
const inputStyle: CSSProperties = { width: "100%", minWidth: 0, minHeight: 44, font: "inherit", padding: "0.5rem", boxSizing: "border-box" };

/** Existing hub embeds a link; the sole search lives on /library/platforms. */
export function PlatformExplorer({ catalogue, indexPage = false }: { catalogue: readonly ExplorerEntry[]; indexPage?: boolean }) {
  const [filters, setFilters] = useState<ExplorerFilters>({ ...emptyExplorerFilters });
  if (!indexPage) return <p><Link href="/library/platforms" prefetch={false}>Browse and search all {catalogue.length} app guides</Link></p>;
  return <PlatformExplorerView catalogue={catalogue} filters={filters} onChange={setFilters} />;
}

export function PlatformExplorerView({ catalogue, filters, onChange }: {
  catalogue: readonly ExplorerEntry[];
  filters: ExplorerFilters;
  onChange: (filters: ExplorerFilters) => void;
}) {
  const matches = filterPlatformGuides(catalogue, filters);
  // Split by place in the full list, not in the results, so filtering never moves a card and closes its details.
  const first = catalogue.slice(0, FIRST_CARDS);
  const isFirst = (entry: ExplorerEntry) => first.includes(entry);
  const topics = [...new Set(catalogue.flatMap((entry) => entry.topicTags))].sort();
  const ages = [...new Set(catalogue.flatMap((entry) => entry.guideAgeBands))].sort((a, b) => parseInt(a) - parseInt(b));
  const selects = [
    { key: "age", label: "Guide-age coverage", options: ages },
    { key: "purpose", label: "Purpose / topic in guide", options: topics },
    { key: "control", label: "Control-topic coverage in guide", options: topics.filter((topic) => controlTopics.has(topic)) },
  ] as const;

  return (
    <section className="section section-soft" aria-labelledby="platform-explorer-heading">
      <div className="container">
        <p className="eyebrow">Platform setting guides</p>
        <h2 id="platform-explorer-heading" className="section-title">Find an app guide.</h2>
        <p id="platform-search-help">Search only our {catalogue.length} editorial guides, not households or external sites.
          Your query stays on this page in memory; it is not saved, sent to analytics or added to the URL.</p>
        <div role="search" aria-label="Editorial platform guides">
          <label htmlFor="platform-query">App name or guide topic</label>
          <input id="platform-query" type="search" autoComplete="off" spellCheck={false}
            style={inputStyle} aria-describedby="platform-search-help" value={filters.query}
            onChange={(event) => onChange({ ...filters, query: event.target.value })} />
          <fieldset style={{ margin: "1rem 0", minWidth: 0 }} aria-describedby="platform-filter-help">
            <legend>Filter guide coverage</legend>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 14rem), 1fr))", gap: "1rem" }}>
              {selects.map(({ key, label, options }) => (
                <label key={key} htmlFor={`platform-${key}`}>
                  {label}
                  <select id={`platform-${key}`} value={filters[key]} style={inputStyle}
                    onChange={(event) => onChange({ ...filters, [key]: event.target.value })}>
                    <option value="">All</option>
                    {options.map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                </label>
              ))}
            </div>
          </fieldset>
          <p id="platform-filter-help">Purpose and control filters use guide topic metadata only. They do not establish a platform&apos;s purpose,
            available or tested controls, safety rating or permission to use it. Guide-age coverage is not a provider minimum age or content rating.</p>
          <button type="button" className="btn btn-secondary" style={{ minHeight: 44 }}
            onClick={() => onChange({ ...emptyExplorerFilters })}>Reset search and filters</button>
        </div>
        <p role="status" aria-live="polite" aria-atomic="true">{matches.length} of {catalogue.length} guides match.</p>
        <p>Compare guide coverage by age bands and topic tags below. Shared tags do not make platforms equivalent alternatives.
          Contact, privacy, commercial and family-control facts have no structured source evidence in this catalogue and remain unknown.</p>
        <div className="card-grid">
          {matches.filter(isFirst).map((entry) => <GuideCard key={entry.slug} entry={entry} />)}
          {/* All the cards in one piece hold back the whole page on a slow phone, so the rest stream in after the first. */}
          <Suspense fallback={<div style={{ minHeight: "100vh" }} />}>
            {matches.filter((entry) => !isFirst(entry)).map((entry) => <GuideCard key={entry.slug} entry={entry} />)}
          </Suspense>
        </div>
        <aside className="card" style={{ marginTop: "1rem" }} aria-labelledby="platform-gap-heading">
          <h3 id="platform-gap-heading">{matches.length === 0 ? "No matching guide — a coverage gap, not a rating." : "New app or missing guide?"}</h3>
          <p>Try a shorter app name or reset the filters. The games guides include Roblox, Fortnite, Minecraft, Steam and consoles;
            the AI guide names ChatGPT, Gemini and My AI. These guides do not cover every game or AI companion.</p>
          <p>For an app we do not cover, check the publisher&apos;s current minimum age and content rating, contact settings,
            privacy defaults, purchases and family controls. Record the source and date for your own decision;
            this catalogue cannot verify those facts or recommend an equivalent alternative.</p>
          <p><Link href="/library/first-phone" prefetch={false}>Open the first phone walkthrough</Link> for the existing setup checklist, or
            <Link href="/library/practice" prefetch={false}> use fictional conversation practice</Link> to discuss what your family wants to check.</p>
        </aside>
      </div>
    </section>
  );
}

function GuideCard({ entry }: { entry: ExplorerEntry }) {
  const comparisonLabels = { contactFromOthers: "Contact from others", privacyDefaults: "Privacy defaults", commercialModel: "Commercial model", familyControls: "Family controls" };
  return (
    <article className="card" style={{ minWidth: 0, overflowWrap: "anywhere" }}>
      <h3><a href={entry.guideHref}>{entry.title}</a></h3>
      {entry.coverage === "existing-guide" && <p>Full guide</p>}
      <p>{entry.summary}</p>
      <p>Guide-age coverage: {entry.guideAgeBands.join(", ") || "Unknown"}.</p>
      <p>Guide topic tags: {entry.topicTags.join(", ") || "Unknown"}.</p>
      {entry.source.providerUrl && <p>Pointer to the maker’s help · <a href={entry.source.providerUrl} rel="noreferrer">Provider help for {entry.title}</a></p>}
      {entry.source.sourceConsultedOn && <p>Source consulted <time dateTime={entry.source.sourceConsultedOn}>{entry.source.sourceConsultedOn}</time>.
        Prepared 12 November 2026.</p>}
      <p>Source last-updated: {entry.source.declaredUpdatedAt
        ? <time dateTime={entry.source.declaredUpdatedAt}>{entry.source.declaredUpdatedAt}</time> : "Unknown"} — not current verification.</p>
      <p>Source attributions: {entry.source.sourceAttributions.join(", ") || "Unknown"}.</p>
      <p>Review and device testing are not established from guide metadata. No review date or test date is recorded.</p>
      <details>
        <summary>Unknown facts and comparison limits</summary>
        <dl>
          <dt>Provider minimum age</dt><dd>Unknown in the structured catalogue; guide ages are editorial coverage.</dd>
          <dt>Content rating</dt><dd>Unknown in the structured catalogue.</dd>
          {Object.entries(comparisonLabels).map(([key, label]) => (
            <React.Fragment key={key}>
              <dt>{label}</dt>
              <dd>{(entry.comparison[key as keyof typeof entry.comparison]?.status ?? "unknown") === "unknown"
                ? "Unknown — no structured source evidence." : "Source-stated but unverified; not compared here."}</dd>
            </React.Fragment>
          ))}
        </dl>
        <p>No safety rating or verified platform-alternative recommendation is available.</p>
      </details>
    </article>
  );
}
