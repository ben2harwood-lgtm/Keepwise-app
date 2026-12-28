"use client";
import React, { useEffect, useRef, useState } from "react";
import { MAX_INPUT_CHARS, searchOutcome, shownResults, type SearchEntry } from "../../features/library-search/search";
import { useForgetOnLeave } from "../../features/library-search/ui/forget";
import { SEARCH_WORDS, searchStatus } from "../../features/library-search/ui/search";
import styles from "./glance.module.css";

/** The row's words (CLM-3976, owner KW-352/search). The menu's Check item opens the same row. */
export const FIND_WORDS = { label: "Find a guide or tool" } as const;
/** The fragment the menu item opens: the dashboard row, already open. */
export const FIND_ID = "find-a-guide";
const SHOWN = 6;

/**
 * Find a guide or tool: one row under the picture tiles (approved dashboard, dash.js findRow). Opening it shows a
 * search box in place; findIt matches in this tab against the open pages the server listed. Nothing typed is kept,
 * sent or put in a link.
 */
export function FindRow({ entries }: { entries: readonly SearchEntry[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  // What was typed goes when the page is left or comes back from the browser's back-forward cache (Astra B02, J02-7).
  useForgetOnLeave(() => { setQuery(""); setOpen(false); });
  const start = () => {
    setOpen(true);
    requestAnimationFrame(() => input.current?.focus());
  };
  // Closing puts focus back on the button that opened the box, never on the page (Astra R40 J01-16).
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => opener.current?.focus());
  };
  useEffect(() => {
    if (window.location.hash === "#" + FIND_ID) start();
    const opened = () => { if (window.location.hash === "#" + FIND_ID) start(); };
    window.addEventListener("hashchange", opened);
    return () => window.removeEventListener("hashchange", opened);
  }, []);
  const outcome = searchOutcome(entries, query);
  // Six shown: an ordinary search's Find official help, last on its list, keeps the sixth place (Astra Q18, J01-6).
  const results = shownResults(outcome.results, SHOWN);
  const typed = query.trim().length > 0;
  const status = <p role="status" className={styles.findStatus}>{searchStatus(typed, results.length, outcome.matched, query)}</p>;
  // The menu's item on this page focuses this section (MemberMenu focusTarget), which opens the box even when the
  // address already ends in #find-a-guide and no hashchange comes (Astra R40 J01-16).
  return <section id={FIND_ID} className={styles.find} aria-label={FIND_WORDS.label} role="search" tabIndex={-1}
    onFocus={(event) => { if (event.target === event.currentTarget && !open) start(); }}>
    {!open ? <button type="button" ref={opener} className={styles.findButton} aria-expanded={false} onClick={start}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
      <span>{FIND_WORDS.label}</span>
    </button> : <>
      <label className={styles.findField}>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
        <span className={styles.findLabel}>{FIND_WORDS.label}</span>
        <input ref={input} type="search" autoComplete="off" spellCheck={false} maxLength={MAX_INPUT_CHARS} value={query}
          onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => {
            // Escape clears what was typed, then closes the box.
            if (event.key === "Escape") { if (query) setQuery(""); else close(); }
          }} />
      </label>
      {outcome.matched && status}
      {typed && results.length > 0 && <ul aria-label={SEARCH_WORDS.results} className={styles.findResults}>
        {results.map(({ id, title, href }) => <li key={id}><a href={href}>{title}<span aria-hidden="true"> →</span></a></li>)}
      </ul>}
      {/* Nothing matched: Find official help first, then the status line. */}
      {!outcome.matched && status}
    </>}
  </section>;
}
