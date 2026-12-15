import data from "../../content/watch/rechecks.json";
import state from "../../content/watch/state.json";

interface WatchRun {
  on: string;
  total: number;
  firstRecorded: number;
  compared: number;
  failures: { url: string; status: number; pages: string[] }[];
  lastSuccessOn: string | null;
}

/** Older fingerprint files have no record of which fetches succeeded. */
export function getLastWatchRun(): WatchRun | undefined {
  return (state as { lastRun?: WatchRun }).lastRun;
}

/**
 * Open rechecks raised by the source watcher (KW167, scripts/sources/watch.mjs). A page listed here relies on an
 * official source that changed materially; it shows "being rechecked" until a person confirms or corrects it.
 */
export interface Recheck {
  url: string;
  raisedOn: string;
  bits: number;
  pages: string[];
  reason: string;
}

export function getRechecks(): Recheck[] {
  return data.rechecks as Recheck[];
}

/** The earliest open recheck covering a page (e.g. /guides/parcel-texts), if any. */
export function recheckFor(pagePath: string, rechecks = getRechecks()): Recheck | undefined {
  return rechecks
    .filter((r) => r.pages.includes(pagePath))
    .sort((a, b) => a.raisedOn.localeCompare(b.raisedOn))[0];
}
