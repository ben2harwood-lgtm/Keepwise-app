import { GUIDE_CHECK_DATES_OPEN } from "../launch";
import { FRESHNESS_DAYS, guideFreshness } from "./freshness";
import type { Guide } from "../guides";

/**
 * THE guide check rule, written once (docs/content/source-reviews/README.md, "What a check date means"). Every
 * surface that shows, explains or promises a guide check date takes its words and its decision from here: the guide
 * page, the member what's-changed and what's-changing pages, the footer, /trust and /trust/freshness.
 *
 * - Meaning: a guide has a check date only when lib/trust/source-review.ts confirms its review record, and that
 *   record covers every part of this exact version of the guide (its title and summary, intro, every section and
 *   every numbered step, each quoted in full), each against one of the guide's own sources consulted that day, by an
 *   AI model only.
 * - Window: a check is current for FRESHNESS_DAYS of its guide's kind (AI guides 60 days, setup, scam and family
 *   guides 90 days), counted from the check day. The day after, it is overdue.
 * - Overdue fails closed: its date is no longer shown as a check anywhere. The guide page says the check is overdue,
 *   the member pages name the day it was due, the footer leaves it out, recent checks leave it out and the guide list
 *   shows the listOverdue words with the day it was due.
 * - No confirmed check: the guide page and the guide list say there is none.
 * - Locked: until the approval record unlocks dates (lib/launch.ts), none of this shows at all.
 *
 * The words are registered pending Ben (CLM-433-015 to CLM-433-019) with this file as their source.
 */
export const CHECK_RULE = {
  /** CLM-433-016: what any check date means. /trust, /trust/freshness, /library/whats-changed. */
  meaning: "A check date means an AI model checked every part of that version of the guide against the sources it lists, on that day.",
  /** CLM-433-017: when a check is overdue and what happens then. /trust. Must agree with FRESHNESS_DAYS (overdueAgrees). */
  overdue: "A check is overdue once it is more than 60 days old for an AI guide or more than 90 days old for any other guide, and then we stop showing its date.",
  /** CLM-433-015: one guide's current check. /guides/[slug], /library/whats-changed. */
  guideChecked: "An AI model checked every part of this version of the guide against the sources it lists on [date].",
  /** CLM-433-018: one guide's overdue check, in place of its date. /guides/[slug]. */
  guideOverdue: "This guide's source check is overdue, so we no longer show its date. Until it is rechecked, compare each step with the sources it lists.",
  /** CLM-433-019: the guide list's cell for an overdue check, in place of its date. /trust/freshness. */
  listOverdue: "Check overdue",
} as const;

/** The claim id each rule sentence is registered under. */
export const CHECK_RULE_CLAIMS: Record<keyof typeof CHECK_RULE, string> = {
  guideChecked: "CLM-433-015",
  meaning: "CLM-433-016",
  overdue: "CLM-433-017",
  guideOverdue: "CLM-433-018",
  listOverdue: "CLM-433-019",
};

/**
 * Whether CHECK_RULE.overdue names the windows in `days`: the AI guide window, and the one window every other kind
 * shares. tests/trust/check-rule.test.ts fails if a window changes without the sentence.
 */
export function overdueAgrees(days: Record<string, number> = FRESHNESS_DAYS, sentence: string = CHECK_RULE.overdue): boolean {
  const others = Object.entries(days).filter(([kind]) => kind !== "AI guide").map(([, n]) => n);
  if (!others.length || others.some((n) => n !== others[0]) || !days["AI guide"]) return false;
  const numbers = [...sentence.matchAll(/\d+/g)].map((m) => Number(m[0]));
  return numbers.length === 2 && numbers[0] === days["AI guide"] && numbers[1] === others[0] &&
    sentence.indexOf("for an AI guide") > sentence.indexOf(String(numbers[0])) &&
    sentence.indexOf("for any other guide") > sentence.lastIndexOf(String(numbers[1]));
}

/** What a surface may show for one guide's check today. */
export type ShownCheck =
  | { state: "locked" }
  | { state: "none" }
  | { state: "current"; on: string; dueOn: string }
  | { state: "overdue"; dueOn: string };

/** The rule applied to one guide on one day (YYYY-MM-DD). Anything uncertain is "none". */
export function shownCheck(guide: Pick<Guide, "slug" | "title" | "kind" | "sourcesCheckedOn">, today: string): ShownCheck {
  if (!GUIDE_CHECK_DATES_OPEN) return { state: "locked" };
  const f = guideFreshness(guide, today);
  if (f.state === "in-window" && f.checkedOn && f.dueOn) return { state: "current", on: f.checkedOn, dueOn: f.dueOn };
  if (f.state === "due" && f.dueOn) return { state: "overdue", dueOn: f.dueOn };
  return { state: "none" };
}

/** Today, as the rule counts days (UTC). */
export function ruleToday(): string {
  return new Date().toISOString().slice(0, 10);
}
