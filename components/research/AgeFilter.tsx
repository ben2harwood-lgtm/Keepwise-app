"use client";
import React, { useCallback, useEffect, useState } from "react";
import styles from "./Hub.module.css";

/**
 * "Show research for" an age. Filters any element inside `#{scope}` that carries `data-ages` (study cards) or
 * `data-col` (evidence-map columns), and keeps the choice in the address (?age=11-13) so a shared link opens on the
 * same age. The page is built statically: without JavaScript everything stays shown and the buttons stay disabled.
 */
export function AgeFilter({ scope, ages, countLabel }: { scope: string; ages: { id: string; name: string }[]; countLabel?: [string, string] }) {
  const [age, setAge] = useState("all");
  const [ready, setReady] = useState(false);
  const [shown, setShown] = useState<number | null>(null);

  const apply = useCallback((next: string) => {
    const root = document.getElementById(scope);
    if (!root) return;
    root.classList.toggle(styles.filtered, next !== "all");
    let count = 0;
    root.querySelectorAll<HTMLElement>("[data-ages]").forEach((el) => {
      const match = next === "all" || (el.dataset.ages ?? "").split(" ").includes(next);
      el.toggleAttribute("data-match", match);
      if (match && el.tagName === "ARTICLE") count += 1;
    });
    root.querySelectorAll<HTMLElement>("[data-col]").forEach((el) => el.toggleAttribute("data-match", el.dataset.col === next));
    // Section counts follow the same matching records as the cards, tiles and chart (Astra round 6, S7).
    if (countLabel) root.querySelectorAll<HTMLElement>("details").forEach((d) => {
      const label = d.querySelector<HTMLElement>("[data-lane-count]");
      if (!label) return;
      const n = [...d.querySelectorAll<HTMLElement>("article[data-ages]")].filter((a) => next === "all" || a.hasAttribute("data-match")).length;
      label.textContent = `${n} ${n === 1 ? countLabel[0] : countLabel[1]}`;
    });
    setShown(next === "all" ? null : count);
  }, [scope, countLabel]);

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("age");
    const start = fromUrl && ages.some((a) => a.id === fromUrl) ? fromUrl : "all";
    setAge(start);
    apply(start);
    setReady(true);
  }, [ages, apply]);

  const pick = (next: string) => {
    setAge(next);
    apply(next);
    const url = new URL(window.location.href);
    if (next === "all") url.searchParams.delete("age"); else url.searchParams.set("age", next);
    window.history.replaceState(null, "", url);
  };

  const all = [{ id: "all", name: "All ages" }, ...ages];
  return (
    <div className={styles.filterBar}>
      <div className={`container ${styles.filterInner}`} role="group" aria-labelledby={`${scope}-age-label`}>
        <span id={`${scope}-age-label`} className={styles.filterLabel}>Show research for</span>
        {all.map((a) => (
          <button key={a.id} type="button" className={styles.pill} aria-pressed={age === a.id} disabled={!ready} onClick={() => pick(a.id)}>
            {a.name}
          </button>
        ))}
        <span className={styles.note} role="status" aria-live="polite">
          {shown !== null && countLabel && shown > 0 ? `${shown} ${shown === 1 ? countLabel[0] : countLabel[1]} for this age` : ""}
          {shown === 0 && countLabel ? <>No {countLabel[1]} for this age yet. <button type="button" className={styles.linkButton} onClick={() => pick("all")}>Show all ages.</button></> : null}
        </span>
      </div>
    </div>
  );
}
