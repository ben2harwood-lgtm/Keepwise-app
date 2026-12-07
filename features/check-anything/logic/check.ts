import type { ScamAnalysisResult } from "../../../contracts/scam-analysis";
import { createRequestAnalyser } from "../../request-check/logic/analyse";
import type { RequestCheckRelease } from "../../request-check/ui/release";
import { presentMatches } from "../../request-check/ui/present-result";
import { checkLinksInText, type LinkResult } from "./links";
import { readStructure } from "./reader";
import { findSignals, type Signal } from "./signals";

/**
 * "Check anything" for message text and links. Runs entirely in the caller's memory: no storage, no network,
 * no logging. Every outcome ends in the same independent check, because no result can say who sent a message.
 *
 * Verdicts, calm by design:
 *  - "check-first": the text asks for a code, money, changed bank details, remote access or details through a
 *    link, or a link or cue carries a warning sign. Copy: "Check this before you act".
 *  - "second-look": only softer cues (a shortened link, pressure, a parcel fee). Copy: "Worth a second look".
 *  - "nothing-matched": none of our checks matched. Copy never says genuine or safe.
 *  - "could-not-check": the text could not be checked (empty, too long, not English) and had no links.
 */
export type Verdict = "check-first" | "second-look" | "nothing-matched" | "could-not-check";

export interface RequestFinding {
  start: number;
  end: number;
  quote: string;
  explanations: string[];
}

export interface CheckOutcome {
  verdict: Verdict;
  requests: RequestFinding[];
  actions: string[];
  links: LinkResult[];
  signals: Signal[];
  /** Why the text part could not be checked, when it could not. */
  textIssue: string | null;
  coverage: "complete" | "partial" | "none";
  versions: { rules: string; guidance: string; engine: string };
}

export interface CheckOptions {
  today: string;
  /** "preview" accepts draft rules and guidance; the members' preview is labelled as such on screen. */
  mode: "published" | "preview";
  /** Set when the text was read from a screenshot on this device: low confidence never gives "nothing matched". */
  screenshot?: { confidence: number };
  /** Also run the structured reader (reader.ts): who is asking, for what, and with what pressure. */
  reader?: boolean;
}

/** Below this average reading confidence (0 to 100), a screenshot counts as only partly read. */
export const SCREENSHOT_MIN_CONFIDENCE = 60;

let counter = 0;

export function checkText(text: string, release: RequestCheckRelease, options: CheckOptions): CheckOutcome {
  const analyse = createRequestAnalyser(release.rules, release.advice, options.mode === "preview" ? "development" : "published");
  const runId = `check-${++counter}`;
  const result: ScamAnalysisResult = analyse(text, { runId, today: options.today, language: "en" });
  // The preview shows draft guidance; the published mode shows only published, reviewed guidance.
  const shown: RequestCheckRelease = options.mode === "preview"
    ? { ...release, advice: { ...release.advice, blocks: release.advice.blocks.map((block) => ({ ...block, status: "published" })) } }
    : release;
  const presented = result.state === "requests-to-check" ? presentMatches(text, result, shown) : null;
  const linkCheck = typeof text === "string" && text.length <= 16_000 ? checkLinksInText(text) : { links: [], truncated: false };
  const links = linkCheck.links;
  const signals = typeof text === "string" && text.length <= 16_000
    ? mergeSignals(findSignals(text), options.reader ? readStructure(text) : [])
    : [];

  const textFailed = result.state === "could-not-analyse" || (result.state === "requests-to-check" && !presented);
  // Text that is only links has no words to check, so the link checks are the whole check.
  const onlyLinks = result.uncertaintyReasons[0] === "insufficient-context" && links.length > 0;
  const incomplete = (textFailed && !onlyLinks) || linkCheck.truncated;
  const requests = presented?.requests ?? [];
  const warningFound = requests.length > 0
    || links.some((link) => link.level === "warning")
    || signals.some((signal) => signal.level === "warning");
  // Two different softer cues together (say, an account threat and a reward) are how scams usually read.
  // A plain "please pay / reply / book" is ordinary on its own, so it never counts towards two cues.
  const softKinds = new Set(signals.filter((signal) => signal.level === "check" && signal.id !== "asks-to-act").map((signal) => signal.id));
  const softer = links.some((link) => link.level === "check") || signals.length > 0;
  const combined = softKinds.size + (links.some((link) => link.level === "check") ? 1 : 0) >= 2;

  let verdict: Verdict;
  // A failed or incomplete check never becomes "nothing matched" or "worth a second look": only a warning
  // found independently can override it.
  const warning = warningFound || combined;
  if (warning) verdict = "check-first";
  else if (incomplete) verdict = "could-not-check";
  else if (softer) verdict = "second-look";
  else verdict = "nothing-matched";

  // KW155: a screenshot read only in part never gives "nothing matched".
  const partlyRead = options.screenshot !== undefined && !(textFailed && !onlyLinks)
    && (options.screenshot.confidence < SCREENSHOT_MIN_CONFIDENCE || text.trim().split(/\s+/).length < 4);
  if (partlyRead && verdict === "nothing-matched") verdict = "could-not-check";

  return {
    verdict,
    requests,
    actions: presented?.actions ?? [],
    links,
    signals,
    textIssue: textFailed && !onlyLinks ? (result.uncertaintyReasons[0] ?? "analysis-failed")
      : linkCheck.truncated ? "too-many-links" : partlyRead ? "screenshot-partly-read" : null,
    coverage: incomplete ? (links.length ? "partial" : "none") : partlyRead || (!onlyLinks && result.coverage !== "complete") ? "partial" : "complete",
    versions: { rules: result.ruleVersion, guidance: result.contentVersion, engine: result.engineVersion },
  };
}

/** One signal per id, keeping the stronger level and the phrase-level wording where both found it. */
function mergeSignals(rules: Signal[], structured: Signal[]): Signal[] {
  const byId = new Map<string, Signal>();
  for (const signal of [...rules, ...structured]) {
    const seen = byId.get(signal.id);
    if (!seen) byId.set(signal.id, signal);
    else if (seen.level === "check" && signal.level === "warning") byId.set(signal.id, { ...seen, level: "warning" });
  }
  return [...byId.values()].sort((a, b) => a.start - b.start);
}
