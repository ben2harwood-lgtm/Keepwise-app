import { capabilityId } from "./capability";
import { digest, id, list, nullable, oneOf, positiveVersion, readRecord, text, uniqueTextList, utcTime } from "./primitives";
import { sensitiveAreas, supersededOrder, wordingAreas, type WordingArea } from "./release-authority";
import { parseReviewRecord, type ReviewRecord } from "./source";

export const RELEASE_STATES = [
  "draft", "mechanism-accepted", "content-approved", "trial-ready", "publicly-available", "withdrawn",
] as const;

interface ReleaseCheck {
  id: string;
  kind: "functional" | "real-device" | "real-provider" | "adult-usability" | "holdout";
  verdict: "passed" | "failed" | "not-run";
  artifact: string | null;
}

interface ReleaseApproval {
  owner: string;
  at: string;
  recordId: string;
}

const models = ["Claude", "Codex", "Astra"] as const;
type ReviewModel = (typeof models)[number];

export interface ReleaseEvidence {
  capabilityId: string;
  capabilityVersion: number;
  sourceCommit: string;
  artifactHash: string;
  author: string;
  independentChecker: string | null;
  checks: ReleaseCheck[];
  reviews: ReviewRecord[];
  wordingAreas?: WordingArea[];
  reviewModels?: { author: ReviewModel; independentChecker: ReviewModel };
  limitations: string[];
  disableSwitch: string;
  state: (typeof RELEASE_STATES)[number];
  approval: ReleaseApproval | null;
}

// Include nested citations, even when the approval ID itself looks current.
function citations(evidence: ReleaseEvidence): string[] {
  return [
    evidence.author, evidence.independentChecker ?? "", evidence.disableSwitch, ...evidence.limitations,
    evidence.approval?.recordId ?? "", evidence.approval?.owner ?? "",
    ...evidence.checks.flatMap((check) => [check.id, check.artifact ?? ""]),
    ...evidence.reviews.flatMap((review) => [review.reviewer, review.scope, ...review.findings]),
  ];
}

function hasWordingReviews(evidence: ReleaseEvidence, references: string[]): boolean {
  const areas = new Set([...(evidence.wordingAreas ?? []), ...references.flatMap(sensitiveAreas)]);
  if (!areas.size && evidence.state === "mechanism-accepted") return true;
  if (!evidence.reviews.length || evidence.reviews.some((review) => review.outcome !== "approved")) return false;
  if (!areas.size) return true;
  const pair = evidence.reviewModels;
  if (!pair || pair.author === pair.independentChecker) return false;
  if (pair.author === "Claude" && pair.independentChecker !== "Codex") return false;
  for (const area of areas) {
    const role = area === "emergency" || area === "safeguarding" ? "safeguarding" : "subject";
    if (!evidence.reviews.some((review) =>
      review.reviewer === evidence.independentChecker
      && review.role === role && sensitiveAreas(review.scope).includes(area))) return false;
  }
  return true;
}

export function parseReleaseEvidence(value: unknown): ReleaseEvidence | null {
  const evidence = readRecord<ReleaseEvidence>(value, {
    capabilityId,
    capabilityVersion: positiveVersion,
    sourceCommit: (entry) => typeof entry === "string" && /^[\da-f]{40}$/i.test(entry),
    artifactHash: digest,
    author: text(120),
    independentChecker: nullable(text(120)),
    checks: list((entry) => {
      const check = readRecord<ReleaseCheck>(entry, {
        id,
        kind: oneOf(["functional", "real-device", "real-provider", "adult-usability", "holdout"]),
        verdict: oneOf(["passed", "failed", "not-run"]),
        artifact: nullable(id),
      });
      return check !== null && (check.verdict === "not-run") === (check.artifact === null);
    }, 40),
    reviews: list((entry) => parseReviewRecord(entry) !== null, 30),
    wordingAreas: uniqueTextList(oneOf(wordingAreas), wordingAreas.length),
    reviewModels: (entry) => readRecord(entry, {
      author: oneOf(models), independentChecker: oneOf(models),
    }) !== null,
    limitations: list(text(600), 20),
    disableSwitch: id,
    state: oneOf(RELEASE_STATES),
    approval: nullable((entry) => readRecord<ReleaseApproval>(entry, {
      owner: text(120), at: utcTime, recordId: id,
    }) !== null),
  }, ["wordingAreas", "reviewModels"]);
  if (!evidence || new Set(evidence.checks.map((check) => check.id)).size !== evidence.checks.length) return null;
  const references = citations(evidence);
  if (references.some(supersededOrder)) return null;
  if (evidence.state === "draft" || evidence.state === "withdrawn") return evidence;
  if (!evidence.independentChecker
    || evidence.independentChecker.trim().toLowerCase() === evidence.author.trim().toLowerCase()
    || !evidence.checks.some((check) => check.kind === "functional" && check.verdict === "passed")
    || evidence.checks.some((check) => check.verdict === "failed")) return null;

  if (!hasWordingReviews(evidence, references)) return null;
  return evidence.state === "publicly-available" && !evidence.approval ? null : evidence;
}
