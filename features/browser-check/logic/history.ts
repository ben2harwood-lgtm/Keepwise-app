import { headlineFor, type CheckDecision, type Headline, type SiteOutcome } from "./classify";
import { ACTIVE_CATEGORIES, CATEGORIES, EXPECTATIONS, NETWORKS, type Category, type Expectation, type NetworkLabel } from "./sites";

/**
 * A finished run as kept in this browser (localStorage) so the home network check can compare networks.
 * It holds no address, network name, location or household detail: only the outcomes, the adult's own label
 * for the network, a coarse browser name and the time.
 */
export interface SavedRun {
  readonly at: string;
  readonly network: NetworkLabel;
  readonly browser: BrowserName;
  readonly expectation: Expectation;
  readonly headline: Headline;
  readonly sites: Readonly<Record<Category, SiteOutcome>>;
}

export const HISTORY_KEY = "keepwise:set-up-check:browser:v1";
export const ROUTER_KEY = "keepwise:set-up-check:router-steps:v1";
/**
 * Checks running now, by a random token and the time each began, so a clear in any tab stops them saving (Astra Q03
 * J01-1). Clear everything removes it with the rest, so nothing stays behind.
 */
export const RUNNING_KEY = "keepwise:set-up-check:running:v1";
export const MAX_RUNS = 10;

const HEADLINES: readonly Headline[] = ["block-observed", "expected-block-absent", "no-block-observed", "could-not-verify"];
const OUTCOMES: readonly SiteOutcome[] = ["blocked", "reached", "could-not-verify", "not-checked"];
const BROWSERS = ["Safari", "Chrome", "Firefox", "Edge", "Samsung Browser (formerly Samsung Internet)", "Opera", "another browser"] as const;
export type BrowserName = (typeof BROWSERS)[number];
/** Runs saved before Samsung renamed its browser still read, under the new name. */
const OLD_SAMSUNG = "Samsung" + " Internet";

/** Strict ISO 8601 UTC time as Date.toISOString() writes it. */
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const isIsoTime = (value: unknown): value is string => typeof value === "string" && ISO_TIME.test(value) && !Number.isNaN(Date.parse(value));

/** A coarse browser name from the user agent. Versions, devices and models are deliberately left out. */
export function browserName(userAgent: string): BrowserName {
  if (/SamsungBrowser\//.test(userAgent)) return "Samsung Browser (formerly Samsung Internet)";
  if (/Edg(?:A|iOS)?\//.test(userAgent)) return "Edge";
  if (/OPR\/|Opera/.test(userAgent)) return "Opera";
  if (/Firefox\/|FxiOS\//.test(userAgent)) return "Firefox";
  if (/Chrome\/|CriOS\//.test(userAgent)) return "Chrome";
  if (/Safari\//.test(userAgent)) return "Safari";
  return "another browser";
}

export function savedRun(decision: CheckDecision, network: NetworkLabel, browser: BrowserName, at: Date): SavedRun {
  return {
    at: at.toISOString(),
    network,
    browser,
    expectation: decision.expectation,
    headline: decision.headline,
    sites: { malware: decision.sites.malware.outcome, adult: decision.sites.adult.outcome },
  };
}

function isSavedRun(value: unknown): value is SavedRun {
  if (!value || typeof value !== "object") return false;
  const run = value as Record<string, unknown>;
  const sites = run.sites as Record<string, unknown> | undefined;
  return isIsoTime(run.at)
    && typeof run.network === "string" && Object.prototype.hasOwnProperty.call(NETWORKS, run.network)
    && typeof run.browser === "string" && ((BROWSERS as readonly string[]).includes(run.browser) || run.browser === OLD_SAMSUNG)
    && typeof run.expectation === "string" && Object.prototype.hasOwnProperty.call(EXPECTATIONS, run.expectation)
    && HEADLINES.includes(run.headline as Headline)
    && !!sites && typeof sites === "object"
    && CATEGORIES.every((category) => OUTCOMES.includes(sites[category] as SiteOutcome));
}

/** A saved result for a test site that is switched off now reads "not-checked", so an older run can't show it. */
const shown = (category: Category, outcome: SiteOutcome, active: readonly Category[]): SiteOutcome =>
  active.includes(category) ? outcome : "not-checked";

/** Reads saved runs, dropping anything malformed. Never throws. */
export function parseHistory(text: string | null, active: readonly Category[] = ACTIVE_CATEGORIES): SavedRun[] {
  if (!text || text.length > 20_000) return [];
  try {
    const value: unknown = JSON.parse(text);
    // Rebuilt field by field, so nothing else stored under the key is ever kept or written back.
    return Array.isArray(value)
      ? value.filter(isSavedRun).slice(0, MAX_RUNS).map((run) => {
        const sites = { malware: shown("malware", run.sites.malware, active), adult: shown("adult", run.sites.adult, active) };
        // Worked out again from the sites shown now, so an older run's headline can't rest on a switched-off site.
        const headline = headlineFor({ malware: { outcome: sites.malware }, adult: { outcome: sites.adult } }, run.expectation, active);
        const browser: BrowserName = (run.browser as string) === OLD_SAMSUNG ? "Samsung Browser (formerly Samsung Internet)" : run.browser;
        return { at: run.at, network: run.network, browser, expectation: run.expectation, headline, sites };
      })
      : [];
  } catch {
    return [];
  }
}

export function addRun(history: readonly SavedRun[], run: SavedRun): SavedRun[] {
  return [run, ...history].slice(0, MAX_RUNS);
}

/** Ticked router steps: step id → ISO date it was marked complete by the adult. */
export function parseRouterMarks(text: string | null, stepIds: readonly string[]): Record<string, string> {
  if (!text || text.length > 4_000) return {};
  try {
    const value: unknown = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter(([id, at]) =>
      stepIds.includes(id) && isIsoTime(at))) as Record<string, string>;
  } catch {
    return {};
  }
}
