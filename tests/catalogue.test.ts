import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import matter from "gray-matter";
import { byType, getPlatform, type ContentDoc } from "../lib/content";
import { getAddedGuides } from "../lib/member/content";
import { catalogueFromGuides, getCatalogueEntry, getPlatformCatalogue } from "../lib/catalogue";

const guides = byType("platform");
function fixture(changes: Partial<ContentDoc> = {}): ContentDoc {
  return { ...guides[0], ...changes };
}

describe("existing-guide catalogue", () => {
  it("maps all 19 existing guides back to their unchanged source files and route loader", () => {
    const catalogue = getPlatformCatalogue().filter((entry) => entry.coverage === "existing-guide");
    expect(catalogue).toHaveLength(19);
    expect(catalogue).toEqual(catalogueFromGuides(guides));
    expect(catalogue.map((entry) => entry.slug)).toEqual(guides.map((doc) => doc.slug));
    for (const entry of catalogue) {
      const guide = getPlatform(entry.slug)!;
      const source = matter(readFileSync(join(process.cwd(), entry.source.sourceFile), "utf8"));
      expect(source.data.slug).toBe(entry.slug);
      expect(source.data.type).toBe("platform");
      expect(entry.guideHref).toBe(`/library/platforms/${guide.slug}`);
      expect(entry.title).toBe(guide.title);
      expect(entry.summary).toBe(guide.summary);
      expect(entry.platformTags).toEqual(guide.platforms);
      expect(entry.topicTags).toEqual(guide.topics);
      expect(entry.source.sourceAttributions).toEqual(guide.sources);
      expect(entry.source.guideSnapshotSha256).toMatch(/^[a-f0-9]{64}$/);
    }
  });

  it("merges exactly 31 prepared guides with the 19 unchanged MDX projections", () => {
    const catalogue = getPlatformCatalogue();
    const additions = getAddedGuides();
    expect(catalogue).toHaveLength(50);
    expect(new Set(catalogue.map((entry) => entry.slug)).size).toBe(50);
    expect(catalogue.slice(0, 19)).toEqual(catalogueFromGuides(guides));
    const prepared = catalogue.filter((entry) => entry.coverage === "prepared-guide");
    expect(prepared).toHaveLength(31);
    expect(additions).toHaveLength(31);
    expect(prepared.map((entry) => entry.slug)).toEqual(additions.map((guide) => guide.id));
    for (const guide of additions) {
      const entry = getCatalogueEntry(guide.id)!;
      expect(entry).toEqual(prepared.find((item) => item.slug === guide.id));
      expect(entry.guideHref).toBe(`/library/platforms/${guide.id}`);
      expect(entry.title).toBe(guide.title);
      expect(entry.summary).toBe(guide.whatItIs);
      expect(entry.platformTags).toEqual([guide.id]);
      expect(entry.topicTags).toEqual([guide.category.toLowerCase().replace(/[^a-z0-9]+/g, "-")]);
      expect(entry.guideAgeBands).toEqual([]);
      expect(entry.source.sourceFile).toBe("lib/member/data/app-guides.json");
      expect(entry.source.sourceConsultedOn).toBe(guide.source.consulted);
      expect(entry.source.providerUrl).toBe(guide.source.url);
      expect(entry.source.sourceAttributions).toEqual([guide.source.title]);
      expect(entry.source.guideSnapshotSha256).toBe(createHash("sha256").update(JSON.stringify(guide)).digest("hex"));
      expect(entry.providerMinimumAge).toEqual({ status: "unknown", value: null, reason: "no-structured-source-evidence", evidence: null });
      expect(entry.contentRating).toEqual({ status: "unknown", value: null, reason: "no-structured-source-evidence", evidence: null });
    }
  });

  it("retains declared dates without turning them into reviews or device tests", () => {
    for (const entry of getPlatformCatalogue()) {
      if (entry.coverage === "existing-guide") {
        expect(entry.source.declaredUpdatedAt).toBe(getPlatform(entry.slug)!.updatedAt);
      } else {
        expect(entry.source.declaredUpdatedAt).toBeNull();
      }
      expect(entry.source.reviewStatus).toBe("not-established-from-guide-metadata");
      expect(entry.source.reviewedAt).toBeNull();
      expect(entry.source.testedAt).toBeNull();
    }
  });

  it.each(["", "unknown", "2026-02-30", "2026-13-01", "2026-10-31T00:00:00Z"])(
    "represents an absent/invalid source date as unknown: %s", (updatedAt) => {
      expect(catalogueFromGuides([fixture({ updatedAt })])[0].source.declaredUpdatedAt).toBeNull();
    },
  );

  it("keeps guide age coverage distinct from provider minimum ages and content ratings", () => {
    const snapchat = getCatalogueEntry("snapchat")!;
    expect(snapchat.guideAgeBands).toEqual(getPlatform("snapchat")!.ageBands);
    expect(snapchat.providerMinimumAge.status).toBe("unknown");
    expect(snapchat.providerMinimumAge.value).toBeNull();
    expect(snapchat.contentRating.status).toBe("unknown");
    expect(snapchat.contentRating.value).toBeNull();
    // The guide contains age wording; this adapter does not turn it into a
    // newly verified, structured provider rule just because the text exists.
    expect(getPlatform("snapchat")!.body).toContain("13+");
  });

  it("does not infer comparison facts from topics, marketing summaries or prose", () => {
    for (const entry of getPlatformCatalogue()) {
      for (const fact of Object.values(entry.comparison)) {
        expect(fact).toEqual({ status: "unknown", value: null, reason: "no-structured-source-evidence", evidence: null });
      }
    }
  });

  it("has no invented entry or external fallback for an unsupported slug", () => {
    for (const slug of ["not-covered-yet", "../snapchat", "https://example.test", "Snapchat", ""]) {
      expect(getCatalogueEntry(slug)).toBeUndefined();
    }
  });

  it("is deterministic and identifies changes to the exact loaded guide snapshot", () => {
    expect(getPlatformCatalogue()).toEqual(getPlatformCatalogue());
    expect(catalogueFromGuides([...guides].reverse())).toEqual(getPlatformCatalogue().filter((entry) => entry.coverage === "existing-guide"));
    const original = catalogueFromGuides([fixture()])[0];
    const changed = catalogueFromGuides([fixture({ body: guides[0].body + "\nFixture-only changed body." })])[0];
    expect(changed.source.guideSnapshotSha256).not.toBe(original.source.guideSnapshotSha256);
  });

  it("returns copies without mutating the loader cache or other catalogue callers", () => {
    const before = JSON.stringify(guides);
    const catalogue = getPlatformCatalogue();
    catalogue[0].topicTags.push("fixture-mutation");
    catalogue[0].platformTags.push("fixture-mutation");
    catalogue[0].guideAgeBands.pop();
    catalogue[0].source.sourceAttributions.push("fixture-mutation");
    expect(JSON.stringify(guides)).toBe(before);
    expect(getPlatformCatalogue()[0].topicTags).not.toContain("fixture-mutation");
    expect(getPlatformCatalogue()[0].source.sourceAttributions).toEqual(guides[0].sources);
  });

  it("excludes other content kinds and refuses ambiguous or unsafe source metadata", () => {
    expect(catalogueFromGuides([fixture({ type: "playbook" })])).toEqual([]);
    expect(() => catalogueFromGuides([fixture(), fixture()])).toThrow("duplicate");
    expect(() => catalogueFromGuides([fixture({ slug: "../outside" })])).toThrow("slug");
    expect(() => catalogueFromGuides([fixture({ ageBands: ["child-specific-age"] })])).toThrow("age-band");
  });
});
