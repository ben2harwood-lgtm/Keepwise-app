"use client";
import React from "react";
import styles from "./household.module.css";

/** A group of toggle buttons. Each is a real button with aria-pressed, 44px tall. */
export function Chips<T extends string>({ label, options, labels, selected, onToggle }: {
  label: string; options: readonly T[]; labels: Record<T, string>; selected: readonly T[]; onToggle: (item: T) => void;
}) {
  return <div role="group" aria-label={label} style={{ marginTop: "var(--kw-space-3)" }}>
    <span className={styles.small}>{label}</span>
    <ul className={styles.chips}>
      {options.map((option) => <li key={option}>
        <button type="button" className={styles.chip} aria-pressed={selected.includes(option)} onClick={() => onToggle(option)}>
          {labels[option]}
        </button>
      </li>)}
    </ul>
  </div>;
}

export function formatDay(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
