import { ACTIVE_CATEGORIES, CATEGORIES, EXPECTATIONS, PROBE_BUDGET, type Category, type Expectation } from "./sites";

/** One image load. `ms` is the time until it loaded or failed. */
export type Attempt = { readonly result: "loaded" | "failed"; readonly ms: number } | { readonly result: "timed-out" };

/** What KeepWise's server saw when it fetched the same test image a moment earlier. */
export type Reference = "up" | "down" | "unknown";

export interface RunObservations {
  /** The browser reports it is online (navigator.onLine). */
  readonly online: boolean;
  /** Loads of a small image from this site, proving the connection works. */
  readonly control: readonly Attempt[];
  /** Loads of a neutral image from another site, proving this browser loads images from other sites. */
  readonly otherSiteControl: readonly Attempt[];
  readonly sites: Readonly<Record<Category, readonly Attempt[]>>;
  readonly reference: Readonly<Record<Category, Reference>>;
}

/** "not-checked": the run didn't load this site at all (it is switched off), so nothing is said about it. */
export type SiteOutcome = "blocked" | "reached" | "could-not-verify" | "not-checked";

export type SiteReason =
  | "reached"
  | "reached-once"
  | "fast-failure-with-reference"
  | "offline"
  | "control-failed"
  | "other-site-control-failed"
  | "slow-failure"
  | "timed-out"
  | "reference-down"
  | "reference-unknown"
  | "not-run"
  | "not-checked";

export interface SiteResult {
  readonly outcome: SiteOutcome;
  readonly reason: SiteReason;
}

export type Headline = "block-observed" | "expected-block-absent" | "no-block-observed" | "could-not-verify";

export interface CheckDecision {
  readonly headline: Headline;
  readonly expectation: Expectation;
  readonly sites: Readonly<Record<Category, SiteResult>>;
}

function controlWorks(control: readonly Attempt[]): boolean {
  return control.length > 0 && control.every((attempt) => attempt.result === "loaded");
}

/**
 * Read one test site. Any load means this browser reached it, which is conclusive on its own; one load and one
 * failure is still "reached" (often a second DNS address that doesn't filter). A failure counts as a block only
 * when KeepWise's image and a neutral image on another site both load, every attempt failed fast (as a 0.0.0.0
 * answer does), and KeepWise's server reached the same site moments earlier, so an outage at the test site or a
 * blocker for all other-site images isn't mistaken for a filter.
 */
export function classifySite(observations: RunObservations, category: Category): SiteResult {
  const attempts = observations.sites[category];
  if (attempts.length < PROBE_BUDGET.attempts) return { outcome: "could-not-verify", reason: "not-run" };
  if (attempts.every((attempt) => attempt.result === "loaded")) return { outcome: "reached", reason: "reached" };
  if (attempts.some((attempt) => attempt.result === "loaded")) return { outcome: "reached", reason: "reached-once" };
  if (!observations.online) return { outcome: "could-not-verify", reason: "offline" };
  if (!controlWorks(observations.control)) return { outcome: "could-not-verify", reason: "control-failed" };
  if (!controlWorks(observations.otherSiteControl)) return { outcome: "could-not-verify", reason: "other-site-control-failed" };
  if (attempts.some((attempt) => attempt.result === "timed-out")) return { outcome: "could-not-verify", reason: "timed-out" };
  if (attempts.some((attempt) => attempt.result === "failed" && attempt.ms > PROBE_BUDGET.fastFailureMs)) {
    return { outcome: "could-not-verify", reason: "slow-failure" };
  }
  const reference = observations.reference[category];
  if (reference === "down") return { outcome: "could-not-verify", reason: "reference-down" };
  if (reference !== "up") return { outcome: "could-not-verify", reason: "reference-unknown" };
  return { outcome: "blocked", reason: "fast-failure-with-reference" };
}

/** Reads the sites this run loaded; any other site is "not-checked" and never counts towards the headline. */
export function classifyRun(observations: RunObservations, expectation: Expectation, active: readonly Category[] = ACTIVE_CATEGORIES): CheckDecision {
  const sites = Object.fromEntries(CATEGORIES.map((category) => [category, active.includes(category)
    ? classifySite(observations, category)
    : { outcome: "not-checked", reason: "not-checked" }])) as Record<Category, SiteResult>;
  return { headline: headlineFor(sites, expectation, active), expectation, sites };
}

/** The headline from each site's outcome. Only the active sites count, so a switched-off site never decides it. */
export function headlineFor(sites: Readonly<Record<Category, Pick<SiteResult, "outcome">>>, expectation: Expectation, active: readonly Category[] = ACTIVE_CATEGORIES): Headline {
  const blocks: readonly Category[] | null = EXPECTATIONS[expectation].blocks;
  const expected = blocks && blocks.filter((category) => active.includes(category));
  if (expected) {
    const relevant = expected.map((category) => sites[category].outcome);
    // A missing block is conclusive even if another site couldn't be read.
    if (relevant.includes("reached")) return "expected-block-absent";
    if (relevant.includes("could-not-verify")) return "could-not-verify";
    return "block-observed";
  }
  const outcomes = active.map((category) => sites[category].outcome);
  if (outcomes.includes("blocked")) return "block-observed";
  if (outcomes.includes("could-not-verify")) return "could-not-verify";
  return "no-block-observed";
}
