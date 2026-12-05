import { AGE_BANDS, type AgeBand } from "../lib/first-phone/choices";
import type { BlockMeta } from "../lib/blocks/schema";
import { AUDIENCES, CONTENT_STATUSES, type ContentStatus, parseApplicability, type Applicability } from "./capability";
import {
  boolean, httpsUrl, id, integer, list, locale, nullable, oneOf, parseVersionRef, positiveVersion,
  readRecord, text, uniqueTextList, validDay, versionRefs, type VersionRef,
} from "./primitives";
import { parseReviewRecord, type ReviewRecord } from "./source";

export const LEARNING_VARIANTS = AUDIENCES;
export type LearningVariant = (typeof LEARNING_VARIANTS)[number];

type ContentKind = "CUR" | "SIM" | "MIS";
export const curriculumId = (kind: ContentKind) => (value: unknown): value is string =>
  typeof value === "string" && new RegExp(`^${kind}-(?:0[1-9]|1[0-8])-${kind === "CUR" ? "L[1-6]" : "[A-C]"}$`).test(value);

interface ClaimTrace {
  claimId: string;
  sources: VersionRef[];
}

interface ExpectedTime {
  minimumMinutes: number;
  maximumMinutes: number;
  measuredAt: string;
}

interface SelectionRecord {
  rule: VersionRef;
  inputs: string[];
  rationale: string;
  fallback: string;
}

interface AssessmentRecord {
  objectiveId: string;
  caseId: string;
  rationale: string;
  acceptedAlternatives: string[];
  permitsUncertainty: boolean;
  prerequisiteSkill: string | null;
}

interface LearningPrivacy {
  allowedEvents: string[];
  saveAdultProgress: boolean;
  localSession: boolean;
  deletion: string;
  caching: "public-reviewed-content" | "none";
}

interface HelpRoute {
  id: string;
  url: string;
  locale: string;
  checkedDate: string;
  conditions: string;
  free: boolean;
}

export interface LearningContent extends Pick<BlockMeta, "version" | "reviewBy"> {
  id: string;
  track: number;
  title: string;
  locale: string;
  variant: LearningVariant;
  status: ContentStatus;
  replacement: VersionRef | null;
  objectiveIds: string[];
  behaviours: string[];
  prerequisites: VersionRef[];
  expectedTime: ExpectedTime | null;
  completionMeaning: string;
  ageBands: AgeBand[];
  applicability: Applicability[];
  claims: ClaimTrace[];
  selection: SelectionRecord | null;
  assessments: AssessmentRecord[];
  author: string;
  reviews: ReviewRecord[];
  holds: string[];
  effectiveDate: string | null;
  riskTier: "routine" | "consequential" | "safeguarding";
  requiredReviewRoles: ReviewRecord["role"][];
  reviewTrigger: string;
  correctionSummary: string | null;
  derivatives: VersionRef[];
  dependentAssets: VersionRef[];
  privacy: LearningPrivacy;
  helpRoutes: HelpRoute[];
}

export function parseLearningContent(value: unknown, kind: ContentKind): LearningContent | null {
  const content = readRecord<LearningContent>(value, {
    id: curriculumId(kind),
    version: positiveVersion,
    track: integer(1, 18),
    title: text(120),
    locale,
    variant: oneOf(LEARNING_VARIANTS),
    status: oneOf(CONTENT_STATUSES),
    replacement: nullable((entry) => parseVersionRef(entry) !== null),
    objectiveIds: uniqueTextList(id, 16, 1),
    behaviours: list(text(400), 16, 1),
    prerequisites: versionRefs(24),
    expectedTime: nullable((entry) => {
      const parsed = readRecord<ExpectedTime>(entry, {
        minimumMinutes: integer(1, 180), maximumMinutes: integer(1, 180), measuredAt: validDay,
      });
      return parsed !== null && parsed.minimumMinutes <= parsed.maximumMinutes;
    }),
    completionMeaning: text(400),
    ageBands: uniqueTextList(oneOf(AGE_BANDS), AGE_BANDS.length),
    applicability: list((entry) => parseApplicability(entry) !== null, 20, 1),
    claims: list((entry) => readRecord<ClaimTrace>(entry, { claimId: id, sources: versionRefs(20, 1) }) !== null, 80),
    selection: nullable((entry) => readRecord<SelectionRecord>(entry, {
      rule: (ref) => parseVersionRef(ref) !== null, inputs: uniqueTextList(id, 30), rationale: text(500), fallback: text(500),
    }) !== null),
    assessments: list((entry) => readRecord<AssessmentRecord>(entry, {
      objectiveId: id, caseId: id, rationale: text(500), acceptedAlternatives: list(text(500), 12),
      permitsUncertainty: boolean, prerequisiteSkill: nullable(id),
    }) !== null, 24),
    author: text(120),
    reviews: list((entry) => parseReviewRecord(entry) !== null, 30),
    holds: list(text(500), 20),
    effectiveDate: nullable(validDay),
    riskTier: oneOf(["routine", "consequential", "safeguarding"]),
    requiredReviewRoles: uniqueTextList((role) => [
      "subject", "education", "safeguarding", "privacy", "accessibility", "publication",
    ].some((value) => value === role), 6),
    reviewBy: nullable(validDay),
    reviewTrigger: text(300),
    correctionSummary: nullable(text(900)),
    derivatives: versionRefs(40),
    dependentAssets: versionRefs(40),
    privacy: (entry) => readRecord<LearningPrivacy>(entry, {
      allowedEvents: uniqueTextList(id, 12), saveAdultProgress: boolean, localSession: boolean,
      deletion: text(300), caching: oneOf(["public-reviewed-content", "none"]),
    }) !== null,
    helpRoutes: list((entry) => readRecord<HelpRoute>(entry, {
      id, url: httpsUrl, locale, checkedDate: validDay, conditions: text(400), free: boolean,
    }) !== null, 16),
  });
  if (!content || Number(content.id.split("-")[1]) !== content.track) return null;
  if (content.assessments.some((entry) => !content.objectiveIds.includes(entry.objectiveId))) return null;
  if (new Set(content.claims.map((claim) => claim.claimId)).size !== content.claims.length) return null;
  if (content.replacement?.id === content.id && content.replacement.version <= content.version) return null;
  // Younger sessions never use the signed-in adult's progress store.
  if (["younger-together", "pre-teen", "teen"].includes(content.variant)
    && (!content.privacy.localSession || content.privacy.saveAdultProgress)) return null;
  return content.status === "published" && !hasPublicationRecord(content) ? null : content;
}

function hasPublicationRecord(content: LearningContent): boolean {
  if (!content.effectiveDate || !content.reviewBy || content.reviewBy < content.effectiveDate
    || content.holds.length || content.reviews.some((review) =>
      review.outcome !== "approved" || review.date > content.effectiveDate!)) return false;
  const roles = new Set(content.requiredReviewRoles);
  roles.add("subject");
  roles.add("education");
  if (content.riskTier === "safeguarding") roles.add("safeguarding");
  const author = content.author.trim().toLowerCase();
  return [...roles].every((role) => content.reviews.some((review) =>
    review.role === role && review.reviewer.trim().toLowerCase() !== author));
}
