"use client";

import React, { useRef, useState } from "react";
import { memberButton, memberInput } from "../../../lib/member/ui";
import { MAX_QUERY_CHARS, searchLibrary, type SearchEntry, type SearchKind } from "../search";

const labels: Record<SearchKind, string> = { guide: "Guide", lesson: "Lesson", tool: "Tool" };

export function SearchView({ entries, query, kind, onQuery, onKind }: {
  entries: readonly SearchEntry[];
  query: string;
  kind: SearchKind | undefined;
  onQuery: (query: string) => void;
  onKind: (kind: SearchKind | undefined) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const results = searchLibrary(entries, query, kind);
  return <section aria-label="Search the library">
    <p><label htmlFor="library-search-input">Search guides, lessons and tools</label><br />
      <input ref={input} id="library-search-input" type="search" autoComplete="off" spellCheck={false} value={query}
        maxLength={MAX_QUERY_CHARS} style={memberInput} onChange={(event) => onQuery(event.target.value)} /></p>
    <p><label htmlFor="library-search-kind">Show</label><br />
      <select id="library-search-kind" value={kind ?? ""} style={memberInput}
        onChange={(event) => onKind((event.target.value || undefined) as SearchKind | undefined)}>
        <option value="">All results</option>
        {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}s</option>)}
      </select></p>
    {query && <button type="button" className="button button-secondary" style={memberButton}
      onClick={() => {
        onQuery("");
        input.current?.focus();
      }}>Clear search</button>}
    <p role="status">{query.trim() ? results.length ? `${results.length} shown` : "No results. Try an app name or a shorter phrase."
      : "Search stays in this browser tab."}</p>
    {results.length > 0 && <ul aria-label="Search results">
      {results.map(({ id, title, kind: category, href, context }) => <li key={id}>
        <a href={href}>{title}</a> · {labels[category]}{context && <> in {context}</>}
      </li>)}
    </ul>}
  </section>;
}

export default function LibrarySearch({ entries }: { entries: readonly SearchEntry[] }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<SearchKind | undefined>(undefined);
  return <SearchView entries={entries} query={query} kind={kind} onQuery={setQuery} onKind={setKind} />;
}
