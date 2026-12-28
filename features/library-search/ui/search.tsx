"use client";

import React, { useRef, useState } from "react";
import { memberButton, memberInput } from "../../../lib/member/ui";
import { approved } from "../../../lib/household/copy";
import { EMERGENCY, MAX_INPUT_CHARS, searchOutcome, type SearchEntry, type SearchKind } from "../search";
import styles from "./search.module.css";
import { useForgetOnLeave } from "./forget";

const labels: Record<SearchKind, string> = { guide: "Guide", lesson: "Lesson", tool: "Tool" };
/** The search's status lines, shared with the dashboard's Find a guide or tool row (components/household/FindRow.tsx). */
export const SEARCH_WORDS = {
  none: "No results. Try an app name or a shorter phrase.",
  local: "Search stays in this browser tab.",
  /** With typing-privacy open (Astra R59 J01-4, CLM-422-469), in place of local: the browser or keyboard may process what is typed. */
  private: "Search the library without entering names or private details. Your browser or keyboard may process what you type. Clear your search when you finish.",
  shown: " shown",
  results: "Search results",
  /**
   * When nothing typed matched (CLM-3983, group search): shown under Find official help, never above it. A worry
   * (search.ts isWorrying), a person or a feeling word always counts as a match, so it never shows this line.
   */
  nothing: "Nothing matched your search.",
} as const;

/**
 * The status line over the results. With the search group open, a search of three words or more that matched nothing
 * says so in place of "1 shown" (the one result is Find official help); closed, the count stays as before. One or two
 * words keep the count: a short search may be a misspelt worry (eighth review recheck, 25 Dec).
 */
export function searchStatus(typed: boolean, shown: number, matched: boolean, query = ""): string {
  if (!typed) return approved("typing-privacy") ? SEARCH_WORDS.private : SEARCH_WORDS.local;
  if (!matched && approved("search") && (query.match(/[\p{L}\p{N}]+/gu)?.length ?? 0) > 2) return SEARCH_WORDS.nothing;
  return shown ? `${shown}${SEARCH_WORDS.shown}` : SEARCH_WORDS.none;
}

export function SearchView({ entries, query, kind, onQuery, onKind }: {
  entries: readonly SearchEntry[];
  query: string;
  kind: SearchKind | undefined;
  onQuery: (query: string) => void;
  onKind: (kind: SearchKind | undefined) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { results, matched } = searchOutcome(entries, query, kind);
  const status = <p role="status" className={styles.status}>{searchStatus(!!query.trim(), results.length, matched, query)}</p>;
  return <section role="search" aria-label="Search the library" className={styles.search}>
    <div className={styles.fields}>
      <p className={styles.field}><label htmlFor="library-search-input">Search guides, lessons and tools</label>
        <input ref={input} id="library-search-input" type="search" autoComplete="off" spellCheck={false} value={query}
          maxLength={MAX_INPUT_CHARS} style={memberInput} onChange={(event) => onQuery(event.target.value)} /></p>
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
    {/* Nothing matched: Find official help comes first and the status line follows it, never "nothing matched" above help. */}
    {matched && status}
    {query.trim() && !results.length && <p><a href={EMERGENCY.href}>{EMERGENCY.title}</a></p>}
    {results.length > 0 && <ul aria-label={SEARCH_WORDS.results} className={styles.results}>
      {results.map(({ id, title, kind: category, href, context }) => <li key={id} className="kw-glass">
        <a href={href}>{title}</a>
        {category !== "help" && <span className={styles.kind}>{labels[category]}{context && <> in {context}</>}</span>}
      </li>)}
    </ul>}
    {!matched && status}
  </section>;
}

export default function LibrarySearch({ entries }: { entries: readonly SearchEntry[] }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<SearchKind | undefined>(undefined);
  // What was typed goes when the page is left or comes back from the browser's back-forward cache (Astra B02, J02-7).
  useForgetOnLeave(() => setQuery(""));
  return <SearchView entries={entries} query={query} kind={kind} onQuery={setQuery} onKind={setKind} />;
}
