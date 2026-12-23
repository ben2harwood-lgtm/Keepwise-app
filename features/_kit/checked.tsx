import React from "react";
import { formatDay } from "../../lib/first-phone/assemble";
import styles from "./checked.module.css";
import { printPage } from "../../lib/files/output";

/** One page a fact was read on. Each has a matching record in content/sources/, so the weekly watcher rechecks it. */
export interface CheckedSource {
  label: string;
  publisher: string;
  href: string;
  /** What the page was used for. Copied into the source record. */
  supports: string;
}

/** Facts about someone else's app go out of date quickly, so say so once they are this old. */
export const FRESH_DAYS = 45;

const DAY_MS = 86_400_000;
export const isStale = (checkedOn: string, today: string) =>
  Date.parse(today) - Date.parse(checkedOn) > FRESH_DAYS * DAY_MS;

export const londonToday = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(now);

export function CheckedOn({ checkedOn, today }: { checkedOn: string; today: string }) {
  const stale = isStale(checkedOn, today);
  return <p className={styles.checked} data-stale={stale ? "" : undefined}>
    We last checked these facts on <time dateTime={checkedOn}>{formatDay(checkedOn)}</time>.{" "}
    {stale ? "That’s a while ago, so check the company’s own page before you rely on them." : "Apps change often, so the company’s own page always comes first."}
  </p>;
}

export function SourceLinks<Id extends string>({ ids, sources, label = "Sources" }: {
  ids: readonly Id[]; sources: Record<Id, CheckedSource>; label?: string;
}) {
  return <details className={styles.sources}>
    <summary>{label} ({ids.length})</summary>
    <ul>{ids.map((id) => <li key={id}><a href={sources[id].href} rel="noreferrer">{sources[id].label}</a> <span>{sources[id].publisher}</span></li>)}</ul>
  </details>;
}

/** Closed sections print as headings only, so open them all first. Printing goes through the helper (brief A8). */
export function printOpen(root: HTMLElement | null) {
  root?.querySelectorAll("details").forEach((section) => { section.open = true; });
  void printPage();
}
