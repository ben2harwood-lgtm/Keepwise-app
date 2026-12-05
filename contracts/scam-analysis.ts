import { id, integer, list, oneOf, readRecord, uniqueTextList, utcTime, versionTag } from "./primitives";

export const SCAM_ANALYSIS_STATES = [
  "requests-to-check", "no-supported-request-identified", "could-not-analyse",
] as const;
export const SCAM_COVERAGE = ["complete", "partial", "unsupported"] as const;

export interface ScamMatch {
  /** Half-open UTF-16 offsets into the displayed redacted text, never matched excerpts. */
  start: number;
  end: number;
  ruleId: string;
  explanationId: string;
  verificationActionId: string;
}

export interface ScamAnalysisResult {
  runId: string;
  engineVersion: string;
  ruleVersion: string;
  contentVersion: string;
  coverage: (typeof SCAM_COVERAGE)[number];
  state: (typeof SCAM_ANALYSIS_STATES)[number];
  matches: ScamMatch[];
  uncertaintyReasons: string[];
  actionIds: string[];
  processing: "complete" | "unsupported" | "timeout" | "cancelled" | "error";
}

/** An explicitly saved summary is a separate shape with no offsets, text or message fingerprints. */
export interface ScamAnalysisReceipt {
  recordedAt: string;
  engineVersion: string;
  ruleVersion: string;
  contentVersion: string;
  coverage: (typeof SCAM_COVERAGE)[number];
  state: (typeof SCAM_ANALYSIS_STATES)[number];
  categoryIds: string[];
  chosenActionId: string | null;
}

export function parseScamAnalysisResult(value: unknown, textLength: number): ScamAnalysisResult | null {
  const offset = integer(0, textLength);
  if (!Number.isSafeInteger(textLength) || textLength < 0) return null;
  const result = readRecord<ScamAnalysisResult>(value, {
    runId: id,
    engineVersion: versionTag,
    ruleVersion: versionTag,
    contentVersion: versionTag,
    coverage: oneOf(SCAM_COVERAGE),
    state: oneOf(SCAM_ANALYSIS_STATES),
    matches: list((entry) => {
      const match = readRecord<ScamMatch>(entry, {
        start: offset, end: offset, ruleId: id, explanationId: id, verificationActionId: id,
      });
      return match !== null && match.start < match.end;
    }, 80),
    uncertaintyReasons: uniqueTextList(id, 24),
    actionIds: uniqueTextList(id, 24),
    processing: oneOf(["complete", "unsupported", "timeout", "cancelled", "error"]),
  });
  if (!result || (result.state === "requests-to-check") !== (result.matches.length > 0)
    || (result.state === "could-not-analyse") !== (result.processing !== "complete")
    || (result.coverage === "unsupported" && result.state !== "could-not-analyse")) return null;
  return result.matches.every((match) => result.actionIds.includes(match.verificationActionId)) ? result : null;
}

export function parseScamAnalysisReceipt(value: unknown): ScamAnalysisReceipt | null {
  const receipt = readRecord<ScamAnalysisReceipt>(value, {
    recordedAt: utcTime,
    engineVersion: versionTag,
    ruleVersion: versionTag,
    contentVersion: versionTag,
    coverage: oneOf(SCAM_COVERAGE),
    state: oneOf(SCAM_ANALYSIS_STATES),
    categoryIds: uniqueTextList(id, 24),
    chosenActionId: (entry) => entry === null || id(entry),
  });
  if (!receipt || (receipt.state === "requests-to-check") !== (receipt.categoryIds.length > 0)
    || (receipt.coverage === "unsupported" && receipt.state !== "could-not-analyse")) return null;
  return receipt;
}
