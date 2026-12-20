"use client";
import React, { useId, useMemo, useState } from "react";
import styles from "./Hub.module.css";

export interface SearchItem { href: string; title: string; context: string; text: string }

const words = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((w) => w.length > 1);

/**
 * Search the hub's topics and studies in the browser: no outside service, nothing sent anywhere. Every word typed must
 * appear; topics rank above studies. The index is built into the static page.
 */
export function HubSearch({ items }: { items: SearchItem[] }) {
  const id = useId();
  const [q, setQ] = useState("");
  const index = useMemo(() => items.map((it) => ({ it, hay: ` ${words(`${it.title} ${it.context} ${it.text}`).join(" ")} ` })), [items]);
  const terms = words(q);
  const hits = terms.length ? index.filter(({ hay }) => terms.every((t) => hay.includes(` ${t}`))).slice(0, 8).map((h) => h.it) : [];
  return (
    <form className={styles.search} role="search" onSubmit={(e) => e.preventDefault()}>
      <label htmlFor={id} className={styles.searchLabel}>Search topics and studies</label>
      <input id={id} type="search" className={styles.searchInput} value={q} onChange={(e) => setQ(e.target.value)}
        placeholder="For example: sleep, AI homework, loot boxes" autoComplete="off" aria-describedby={`${id}-count`} />
      <p id={`${id}-count`} className={styles.searchCount} role="status" aria-live="polite">
        {terms.length ? (hits.length ? `${hits.length === 8 ? "Top 8" : hits.length} ${hits.length === 1 ? "result" : "results"}` : "No matches. Try a shorter word.") : ""}
      </p>
      {hits.length > 0 && (
        <ul className={styles.results}>
          {hits.map((h) => <li key={h.href}><a href={h.href}><span>{h.title}</span><small>{h.context}</small></a></li>)}
        </ul>
      )}
    </form>
  );
}
