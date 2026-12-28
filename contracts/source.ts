import type { BlockMeta } from "../lib/blocks/schema";
import type { Guide } from "../lib/member/types";
import { CONTENT_STATUSES, type ContentStatus, type Applicability, parseApplicability } from "./capability";
import {
  digest, httpsUrl, id, list, nullable, oneOf, parseVersionRef, positiveVersion, readRecord, text,
  uniqueTextList, validDay, type VersionRef,
} from "./primitives";

export const REVIEW_ROLES = [
  "subject", "education", "safeguarding", "privacy", "accessibility", "publication",
] as const;

export interface ReviewRecord {
  reviewer: string;
  role: (typeof REVIEW_ROLES)[number];
  scope: string;
  date: string;
  outcome: "approved" | "held" | "withdrawn";
  findings: string[];
}

export function parseReviewRecord(value: unknown): ReviewRecord | null {
  return readRecord<ReviewRecord>(value, {
    reviewer: text(120),
    role: oneOf(REVIEW_ROLES),
    scope: text(500),
    date: validDay,
    outcome: oneOf(["approved", "held", "withdrawn"]),
    findings: list(text(500), 24),
  });
}

/** Existing guide URL and consultation date, plus versioned claims and source review. */
export interface SourceRecord extends Required<Pick<Guide["source"], "url" | "consulted">>, Pick<BlockMeta, "version"> {
  id: string;
  status: ContentStatus;
  claims: string[];
  supportingSection: string;
  sourceUpdated: string | null;
  applicability: Applicability[];
  reviewBy: string;
  review: ReviewRecord | null;
  contentHash: string;
  replacement: VersionRef | null;
  withdrawalReason: string | null;
  licence: string;
}

export function parseSourceRecord(value: unknown): SourceRecord | null {
  const source = readRecord<SourceRecord>(value, {
    id,
    version: positiveVersion,
    status: oneOf(CONTENT_STATUSES),
    claims: uniqueTextList(id, 80, 1),
    url: httpsUrl,
    supportingSection: text(500),
    consulted: validDay,
    sourceUpdated: nullable(validDay),
    applicability: list((entry) => parseApplicability(entry) !== null, 24, 1),
    reviewBy: validDay,
    review: nullable((entry) => parseReviewRecord(entry) !== null),
    contentHash: digest,
    replacement: nullable((entry) => parseVersionRef(entry) !== null),
    withdrawalReason: nullable(text(500)),
    licence: text(260),
  });
  if (!source || source.reviewBy < source.consulted) return null;
  if (source.sourceUpdated && source.sourceUpdated > source.consulted) return null;
  if (source.review && (source.review.date < source.consulted || source.review.date > source.reviewBy)) return null;
  if (source.status === "published" && (source.review?.outcome !== "approved" || source.withdrawalReason !== null)) {
    return null;
  }
  if (source.status === "withdrawn" && source.withdrawalReason === null) return null;
  if (source.replacement?.id === source.id && source.replacement.version <= source.version) return null;
  return source;
}
