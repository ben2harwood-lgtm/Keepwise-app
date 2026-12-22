/**
 * How a feature reaches a parent from the family dashboard (placement plan, 22 Dec 2026): a step in This week and a
 * link on a child's card. A feature exports `householdFit` from `features/<slug>/household.ts`. The generator adds it to
 * `householdFits` only in builds that include the feature, so nothing about a closed feature reaches a parent.
 */
export interface WeekStep {
  /** Unique across features and children, such as "social-media-age-plan:copies:child-2". */
  key: string;
  title: string;
  minutes: number;
  href: string;
  /**
   * offer: a new feature not started yet. The dashboard decides when, from `from` onwards, and one at a time.
   * due: a job in something the parent has started. It takes its place as an ordinary step.
   */
  kind: "offer" | "due";
  /** The first day it may be shown. */
  from: string;
}
/** `person` is the child's id on the household map. */
export interface CardLink { person: string; label: string; href: string }
export interface HouseholdFit { week: WeekStep | null; cards: CardLink[] }
/** Pure. Reads the member's saved slices and today's date, and stores nothing. */
export type HouseholdFitter = (slices: Readonly<Record<string, unknown>>, today: string) => HouseholdFit;
