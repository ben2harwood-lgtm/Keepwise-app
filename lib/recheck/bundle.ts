/**
 * KW-RECHECK: what goes in the yearly re-check bundle. Pure; reuses the household plan's own dates
 * (lib/household/plan.ts) and the source watcher's open rechecks (content/watch/rechecks.json via lib/trust/rechecks.ts).
 * Nothing here is stored or sent.
 */
import { bandsToConfirm, checkInState } from "../household/plan";
import type { HouseholdMap } from "../household/state";

/** An open recheck, reduced to what the bundle needs. Titles come from the server page. */
export interface ChangedPage { path: string; title: string; raisedOn: string }

export interface RecheckBundle {
  /** Re-run the guided phone check. */
  phoneCheck: string;
  /** Review the household plan's dates. */
  plan: { href: string; checkInDueOn: string; bandsToConfirm: number };
  /** Guides with a source change raised on or after the day the plan was made, oldest first. */
  changed: ChangedPage[];
  /** Review the family agreement. */
  agreement: string;
}

export const BUNDLE_LINKS = {
  phoneCheck: "/library/first-phone",
  plan: "/library/household#this-week",
  agreement: "/library/family-agreement",
} as const;

export function buildBundle(map: HouseholdMap, today: string, open: readonly ChangedPage[]): RecheckBundle {
  const seen = new Set<string>();
  const changed = [...open]
    .filter((page) => page.raisedOn >= map.madeOn && page.raisedOn <= today)
    .sort((a, b) => a.raisedOn.localeCompare(b.raisedOn) || a.path.localeCompare(b.path))
    .filter((page) => !seen.has(page.path) && seen.add(page.path));
  return {
    phoneCheck: BUNDLE_LINKS.phoneCheck,
    plan: { href: BUNDLE_LINKS.plan, checkInDueOn: checkInState(map, today).dueOn, bandsToConfirm: bandsToConfirm(map, today).length },
    changed,
    agreement: BUNDLE_LINKS.agreement,
  };
}
