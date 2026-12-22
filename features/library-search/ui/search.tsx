"use client";

import React, { useRef, useState } from "react";
import { memberButton, memberInput } from "../../../lib/member/ui";
import { EMERGENCY, MAX_QUERY_CHARS, searchLibrary, type SearchEntry, type SearchKind } from "../search";
import styles from "./search.module.css";

const labels: Record<SearchKind, string> = { guide: "Guide", lesson: "Lesson", tool: "Tool" };
/** The search's status lines, shared with the dashboard's Find a guide or tool row (components/household/FindRow.tsx). */
export const SEARCH_WORDS = {
  none: "No results. Try an app name or a shorter phrase.",
  local: "Search stays in this browser tab.",
  shown: " shown",
  results: "Search results",
} as const;

export function SearchView({ entries, query, kind, onQuery, onKind }: {
  entries: readonly SearchEntry[];
  query: string;
  kind: SearchKind | undefined;
  onQuery: (query: string) => void;
  onKind: (kind: SearchKind | undefined) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const results = searchLibrary(entries, query, kind);
  return <section role="search" aria-label="Search the library" className={styles.search}>
    <div className={styles.fields}>
      <p className={styles.field}><label htmlFor="library-search-input">Search guides, lessons and tools</label>
        <input ref={input} id="library-search-input" type="search" autoComplete="off" spellCheck={false} value={query}
          maxLength={MAX_QUERY_CHARS} style={memberInput} onChange={(event) => onQuery(event.target.value)} /></p>
      <p className={styles.field}><label htmlFor="library-search-kind">Show</label>
        <select id="library-search-kind" value={kind ?? ""} style={memberInput}
          onChange={(event) => onKind((event.target.value || undefined) as SearchKind | undefined)}>
          <option value="">All results</option>
          {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}s</option>)}
        </select></p>
    </div>
    {query && <p><button type="button" className="button button-secondary" style={memberButton}
      onClick={() => {
        onQuery("");
        input.current?.focus();
      }}>Clear search</button></p>}
    <p role="status" className={styles.status}>{query.trim() ? results.length ? `${results.length}${SEARCH_WORDS.shown}` : SEARCH_WORDS.none
      : SEARCH_WORDS.local}</p>
    {query.trim() && !results.length && <p><a href={EMERGENCY.href}>{EMERGENCY.title}</a></p>}
    {results.length > 0 && <ul aria-label={SEARCH_WORDS.results} className={styles.results}>
      {results.map(({ id, title, kind: category, href, context }) => <li key={id} className="kw-glass">
        <a href={href}>{title}</a>
        {category !== "help" && <span className={styles.kind}>{labels[category]}{context && <> in {context}</>}</span>}
      </li>)}
    </ul>}
  </section>;
}

export default function LibrarySearch({ entries }: { entries: readonly SearchEntry[] }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<SearchKind | undefined>(undefined);
  return <SearchView entries={entries} query={query} kind={kind} onQuery={setQuery} onKind={setKind} />;
}
