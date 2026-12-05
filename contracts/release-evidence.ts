import { capabilityId } from "./capability";
import { digest, id, list, nullable, oneOf, positiveVersion, readRecord, text, utcTime } from "./primitives";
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

export interface ReleaseEvidence {
  capabilityId: string;
  capabilityVersion: number;
  sourceCommit: string;
  artifactHash: string;
  author: string;
  independentChecker: string | null;
  checks: ReleaseCheck[];
  reviews: ReviewRecord[];
  limitations: string[];
  disableSwitch: string;
  state: (typeof RELEASE_STATES)[number];
  approval: ReleaseApproval | null;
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
    limitations: list(text(600), 20),
    disableSwitch: id,
    state: oneOf(RELEASE_STATES),
    approval: nullable((entry) => readRecord<ReleaseApproval>(entry, {
      owner: text(120), at: utcTime, recordId: id,
    }) !== null),
  });
  if (!evidence || new Set(evidence.checks.map((check) => check.id)).size !== evidence.checks.length) return null;
  if (evidence.state === "draft" || evidence.state === "withdrawn") return evidence;
  if (!evidence.independentChecker
    || evidence.independentChecker.trim().toLowerCase() === evidence.author.trim().toLowerCase()
    || !evidence.checks.some((check) => check.kind === "functional" && check.verdict === "passed")
    || evidence.checks.some((check) => check.verdict === "failed")) return null;

  if (evidence.state !== "mechanism-accepted" && (
    !evidence.reviews.length || evidence.reviews.some((review) => review.outcome !== "approved")
  )) return null;
  return evidence.state === "publicly-available" && !evidence.approval ? null : evidence;
}
