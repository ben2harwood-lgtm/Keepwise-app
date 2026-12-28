import { id, list, locale, oneOf, readRecord, slug, text, uniqueTextList, versionTag } from "./primitives";

export const CAPABILITY_MODES = ["guide", "self-reported", "observed-test", "integrated-setting"] as const;
export const CONTENT_STATUSES = ["draft", "held", "published", "withdrawn"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];
export const AUDIENCES = ["adult", "younger-together", "pre-teen", "teen", "easy-reading-adult", "facilitator"] as const;
export const capabilityId = (value: unknown): value is string =>
  typeof value === "string" && /^KW(?:00[1-9]|0[1-9]\d|1[0-2]\d|13[0-6]|30[1-9]|31[0-8])$/.test(value);

export interface Applicability {
  platform: string;
  versions: string[];
  locales: string[];
  region?: string;
  limits?: string[];
}

export function parseApplicability(value: unknown): Applicability | null {
  return readRecord<Applicability>(value, {
    platform: slug,
    versions: uniqueTextList(versionTag, 40),
    locales: uniqueTextList(locale, 20, 1),
    region: (entry) => typeof entry === "string" && /^[A-Z]{2}$/.test(entry),
    limits: list(text(300), 15),
  }, ["region", "limits"]);
}

export interface ManifestAnnouncement {
  id: string;
  title: string;
  description: string;
  /** Generated capability pages use the owning manifest slug. */
  actionId?: string;
}

function announcements(value: unknown): boolean {
  return list((entry) => readRecord<ManifestAnnouncement>(entry, {
    id, title: text(120), description: text(400), actionId: id,
  }, ["actionId"]) !== null, 20)(value);
}

export interface CapabilityManifest {
  id: string;
  slug: string;
  title: string;
  audience: (typeof AUDIENCES)[number][];
  jobToBeDone: string;
  applicability: Applicability[];
  mode: (typeof CAPABILITY_MODES)[number];
  requiredPermissions: string[];
  evidenceMethod: string;
  limitations: string[];
  sourceIds: string[];
  reviewStatus: ContentStatus;
  release: "dark" | "enabled";
  dependencies: string[];
  supportOwner: string;
  nextActions?: ManifestAnnouncement[];
  changeNotices?: ManifestAnnouncement[];
  searchTerms?: string[];
  /** True for a tool built to take a household's real information, kept in the browser. Hides the "fictional examples" preview note. */
  realInformation?: true;
}

export function parseCapabilityManifest(value: unknown): CapabilityManifest | null {
  const manifest = readRecord<CapabilityManifest>(value, {
    id: capabilityId,
    slug,
    title: text(120),
    audience: uniqueTextList(oneOf(AUDIENCES), AUDIENCES.length, 1),
    jobToBeDone: text(400),
    applicability: list((entry) => parseApplicability(entry) !== null, 20, 1),
    mode: oneOf(CAPABILITY_MODES),
    requiredPermissions: uniqueTextList(id, 12),
    evidenceMethod: text(300),
    limitations: list(text(400), 20, 1),
    sourceIds: uniqueTextList(id, 40),
    reviewStatus: oneOf(CONTENT_STATUSES),
    release: oneOf(["dark", "enabled"]),
    dependencies: uniqueTextList(capabilityId, 40),
    supportOwner: text(120),
    nextActions: announcements,
    changeNotices: announcements,
    searchTerms: uniqueTextList(text(80), 30),
    realInformation: (value) => value === true,
  }, ["nextActions", "changeNotices", "searchTerms", "realInformation"]);
  if (!manifest || manifest.dependencies.includes(manifest.id)) return null;
  if (manifest.release === "enabled" && (manifest.reviewStatus !== "published" || !manifest.sourceIds.length)) return null;
  return manifest;
}
