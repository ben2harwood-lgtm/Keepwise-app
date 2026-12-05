/**
 * One catalogue over the existing guide loader and prepared guide additions.
 * Existing library routes/guards remain responsible for serving guide content.
 * A source update date or an attribution label is not a review or device test.
 */
import { createHash } from "node:crypto";
import { AGE_BANDS, byType, type AgeBand, type ContentDoc } from "./content";
import { getAddedGuides } from "./member/content";

export interface CatalogueEvidence {
  sourceFile: string;
  sourceConsultedOn?: string;
  providerUrl?: string;
  /** Hash of the loaded metadata/body snapshot, NOT the raw MDX file bytes. */
  guideSnapshotSha256: string;
  /** The source's declared update date, never a newly asserted check date. */
  declaredUpdatedAt: string | null;
  /** Preserve exact source labels; do not invent URLs from organisation names. */
  sourceAttributions: string[];
  reviewStatus: "not-established-from-guide-metadata";
  reviewedAt: null;
  testedAt: null;
}

export type CatalogueFact<T> =
  | { status: "unknown"; value: null; reason: "no-structured-source-evidence"; evidence: null }
  | {
      status: "source-stated";
      value: T;
      evidence: { sourceFile: string; sourceLocation: string; declaredUpdatedAt: string | null };
      reviewStatus: "unverified";
    };

export interface PlatformCatalogueEntry {
  slug: string;
  title: string;
  summary: string;
  guideHref: string;
  coverage: "existing-guide" | "prepared-guide";
  /** Editorial guide coverage, not the platform's minimum age or a permission. */
  guideAgeBands: AgeBand[];
  platformTags: string[];
  topicTags: string[];
  source: CatalogueEvidence;
  providerMinimumAge: CatalogueFact<number>;
  contentRating: CatalogueFact<string>;
  comparison: {
    contactFromOthers: CatalogueFact<string>;
    privacyDefaults: CatalogueFact<string>;
    commercialModel: CatalogueFact<string>;
    familyControls: CatalogueFact<string>;
  };
}

const SAFE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function unknownFact<T>(): CatalogueFact<T> {
  return { status: "unknown", value: null, reason: "no-structured-source-evidence", evidence: null };
}

function sourceDate(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value ? value : null;
}

/** Explicit field order makes this snapshot identity independent of object order. */
function guideSnapshotHash(doc: ContentDoc): string {
  return createHash("sha256").update(JSON.stringify({
    slug: doc.slug, type: doc.type, title: doc.title, summary: doc.summary,
    ageBands: doc.ageBands, platforms: doc.platforms, topics: doc.topics,
    group: doc.group, order: doc.order, updatedAt: doc.updatedAt,
    sources: doc.sources, body: doc.body,
  })).digest("hex");
}

/** Pure projection, also used by source/unknown-state fixtures. No new facts. */
export function catalogueFromGuides(docs: readonly ContentDoc[]): PlatformCatalogueEntry[] {
  const guides = docs.filter((doc) => doc.type === "platform")
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  const seen = new Set<string>();
  return guides.map((doc): PlatformCatalogueEntry => {
    if (!SAFE_SLUG.test(doc.slug) || seen.has(doc.slug)) throw new Error("Invalid or duplicate platform guide slug.");
    seen.add(doc.slug);
    if (doc.ageBands.some((band) => !AGE_BANDS.includes(band as AgeBand))) {
      throw new Error("Unsupported platform guide age-band metadata.");
    }
    return {
      slug: doc.slug,
      title: doc.title,
      summary: doc.summary,
      guideHref: `/library/platforms/${doc.slug}`,
      coverage: "existing-guide",
      guideAgeBands: [...doc.ageBands] as AgeBand[],
      platformTags: [...doc.platforms],
      topicTags: [...doc.topics],
      source: {
        // Existing platform files follow the canonical slug filename contract;
        // source-mapping tests fail if a future move breaks this correspondence.
        sourceFile: `content/platforms/${doc.slug}.mdx`,
        guideSnapshotSha256: guideSnapshotHash(doc),
        declaredUpdatedAt: sourceDate(doc.updatedAt),
        sourceAttributions: [...doc.sources],
        reviewStatus: "not-established-from-guide-metadata",
        reviewedAt: null,
        testedAt: null,
      },
      // Existing metadata has no structured comparison/age-rating evidence.
      // In particular, tags and prose are not converted into asserted defaults,
      // permissions, ratings or newly reviewed comparative guidance here.
      providerMinimumAge: unknownFact<number>(),
      contentRating: unknownFact<string>(),
      comparison: {
        contactFromOthers: unknownFact<string>(),
        privacyDefaults: unknownFact<string>(),
        commercialModel: unknownFact<string>(),
        familyControls: unknownFact<string>(),
      },
    };
  });
}

/** One catalogue preserving existing guide entries and dated prepared additions. */
export function getPlatformCatalogue(): PlatformCatalogueEntry[] {
  const existing = catalogueFromGuides(byType("platform"));
  const seen = new Set(existing.map((entry) => entry.slug));
  const additions = getAddedGuides().map((guide): PlatformCatalogueEntry => {
    if (!SAFE_SLUG.test(guide.id) || seen.has(guide.id)) throw new Error("Invalid or duplicate platform guide slug.");
    seen.add(guide.id);
    return {
      slug: guide.id, title: guide.title, summary: guide.whatItIs,
      guideHref: `/library/platforms/${guide.id}`, coverage: "prepared-guide",
      guideAgeBands: [], platformTags: [guide.id], topicTags: [guide.category.toLowerCase().replace(/[^a-z0-9]+/g, "-")],
      source: {
        sourceFile: "lib/member/data/app-guides.json",
        guideSnapshotSha256: createHash("sha256").update(JSON.stringify(guide)).digest("hex"),
        declaredUpdatedAt: null, sourceConsultedOn: guide.source.consulted,
        providerUrl: guide.source.url, sourceAttributions: [guide.source.title],
        reviewStatus: "not-established-from-guide-metadata", reviewedAt: null, testedAt: null,
      },
      providerMinimumAge: unknownFact<number>(), contentRating: unknownFact<string>(),
      comparison: { contactFromOthers: unknownFact<string>(), privacyDefaults: unknownFact<string>(),
        commercialModel: unknownFact<string>(), familyControls: unknownFact<string>() },
    };
  });
  return [...existing, ...additions];
}

/** Unknown/unsupported input stays a coverage gap; never fabricate a profile. */
export function getCatalogueEntry(slug: string): PlatformCatalogueEntry | undefined {
  if (!SAFE_SLUG.test(slug)) return undefined;
  return getPlatformCatalogue().find((entry) => entry.slug === slug);
}
