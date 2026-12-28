/** Server side: the changes members may see today. Everything here fails closed. */
import log from "../../content/changes/log.json";
import { servedPath } from "../release";
import { claimCovers } from "../trust/claims";
import { getRechecks, type Recheck } from "../trust/rechecks";
import { entryProblems } from "./check";
import { changeLines, COPY } from "./copy";
import type { ChangeEntry, FamilyChange } from "./types";

export const CHANGES_PAGE = "/library/whats-changing";
const { heading, ...rest } = COPY;
/** The screens' own words, as one claim. Ben approves these claims himself: an outside check alone doesn't open them. */
export const screenApproved = () => claimCovers("KW-CHANGES/screen", heading, Object.values(rest), "Ben");
const entryApproved = (entry: ChangeEntry) => claimCovers(`KW-CHANGES/${entry.id}`, entry.title, changeLines(entry), "Ben");

export function publishedChanges(today: string, {
  entries = log.entries as unknown[], rechecks = getRechecks(), approved = entryApproved,
}: { entries?: readonly unknown[]; rechecks?: readonly Pick<Recheck, "url">[]; approved?: (entry: ChangeEntry) => boolean } = {}): FamilyChange[] {
  return entries.filter((raw): raw is ChangeEntry => {
    if (entryProblems(raw).length) return false;
    const entry = raw as ChangeEntry;
    return !entry.withdrawnOn && !entry.hold && entry.publishedOn <= today && today <= entry.reviewBy
      // A check dated later than today hasn't happened, so it can't keep a notice up.
      && entry.sources.every((s) => s.checkedOn <= today)
      && entry.reviewedBy.trim() !== "" && entry.reviewedBy !== entry.checkedBy && approved(entry);
  }).sort((a, b) => b.publishedOn.localeCompare(a.publishedOn) || b.date.localeCompare(a.date) || a.id.localeCompare(b.id))
    .map(({ id, kind, state, date, title, changed, means, todo, link, affects, sources, reviewBy }) => ({
      id, kind, state, date, title, changed, means, todo, affects, sources, reviewBy,
      ...(link && (link.href.startsWith("https://") || servedPath(link.href)) ? { link } : {}),
      rechecking: sources.some((s) => rechecks.some((r) => r.url === s.url)),
    }));
}

/** Null until Ben has approved the screens' wording, so nothing changes on either page before then. */
export function familyChanges(today = new Date().toISOString().slice(0, 10)): FamilyChange[] | null {
  return screenApproved() ? publishedChanges(today) : null;
}
