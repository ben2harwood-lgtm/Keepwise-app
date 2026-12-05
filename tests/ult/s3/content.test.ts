import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Lesson } from "../../../contracts/lesson";
import type { SourceRecord } from "../../../contracts/source";
import { selectContent } from "../../../content/_schema/catalogue";
import { academyFolders, compiledContentPath, sourceFolder } from "../../../content/_schema/paths.mjs";
import { compileCatalogue, writeCatalogue } from "../../../scripts/content/compile";
import { draftLesson, paidMarker, publishedFixture, writeFixture } from "../../../scripts/content/fixture";
import { contentTrace } from "../../../scripts/content/legacy-trace.mjs";
import { writeRuntimeCourses } from "../../../scripts/content/legacy-courses";

const day = "2026-11-27";
const context = { locale: "en-GB", platform: "synthetic-desktop", version: "1", region: "GB", variant: "adult" } as const;
const applicability = [{ platform: context.platform, versions: ["1"], locales: ["en-GB"], region: "GB" }];
let root: string;

function save(path: string, value: unknown) {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(value));
}

function saveLesson(lesson: Lesson) {
  save(`${academyFolders.lessons}/${lesson.content.id}.json`, lesson);
}

function lesson(id: string) {
  return publishedFixture(draftLesson(id, paidMarker), day);
}

function source(): SourceRecord {
  return {
    id: "synthetic-source", version: 2, status: "published", claims: ["synthetic-instruction"],
    url: "https://fixtures.example/instructions", supportingSection: "Synthetic heading",
    consulted: "2026-11-25", sourceUpdated: null, applicability, reviewBy: day,
    review: { reviewer: "Synthetic source reviewer", role: "subject", scope: "Test fixture", date: day, outcome: "approved", findings: [] },
    contentHash: "0".repeat(64), replacement: null, withdrawalReason: null, licence: "Synthetic test data",
  };
}

beforeEach(() => { root = mkdtempSync(join(tmpdir(), "keepwise-content-test-")); });
afterEach(() => { rmSync(root, { force: true, recursive: true }); });

describe("content compilation and exact lookup", () => {
  it("generates an ordinary course catalogue without the legacy held lesson material", () => {
    const original = readFileSync("lib/member/data/courses.json", "utf8");
    save("lib/member/data/courses.json", JSON.parse(original));
    const stagedRaw = readFileSync(join(root, "lib/member/data/courses.json"), "utf8");
    writeRuntimeCourses(root);
    const available = readFileSync(join(root, "lib/member/data/courses.generated.json"), "utf8");
    expect(JSON.parse(available)).toHaveLength(15);
    expect(available).not.toContain("recognising-pressure-and-manipulation");
    expect(readFileSync(join(root, "lib/member/data/courses.json"), "utf8")).toBe(stagedRaw);
    expect(stagedRaw).toContain("recognising-pressure-and-manipulation");
  });
  it("does not change compiled bytes or gzip size when the 174 draft records are added", () => {
    saveLesson(lesson("CUR-01-L1"));
    writeCatalogue(root, compileCatalogue(root, day));
    const previous = readFileSync(join(root, compiledContentPath));
    const draftBytes = writeFixture(root, day, false);
    expect(draftBytes).toBeGreaterThan(2_700_000);
    writeCatalogue(root, compileCatalogue(root, day));
    const actual = readFileSync(join(root, compiledContentPath));
    expect(actual.equals(previous)).toBe(true);
    expect(gzipSync(actual).length).toBe(gzipSync(previous).length);
  });

  it("omits held, withdrawn, expired, replaced and future effective records", () => {
    const withdrawn = lesson("CUR-01-L2");
    withdrawn.content.status = "withdrawn";
    const held = lesson("CUR-01-L3");
    held.content.status = "held";
    const expired = publishedFixture(draftLesson("CUR-01-L4"), "2026-11-26");
    const replaced = lesson("CUR-01-L5");
    replaced.content.replacement = { id: "CUR-01-L5", version: 2 };
    const future = publishedFixture(draftLesson("CUR-01-L6"), "2026-11-28");
    const dependent = lesson("CUR-02-L1");
    dependent.content.prerequisites = [{ id: withdrawn.content.id, version: 1 }];
    for (const record of [withdrawn, held, expired, replaced, future, dependent]) saveLesson(record);
    expect(compileCatalogue(root, day)).toEqual({ academy: [], sources: [] });
  });

  it("accepts distinct variants of the same stable lesson ID with matching file names", () => {
    const adult = draftLesson("CUR-01-L2");
    const teen = { ...adult, content: { ...adult.content, variant: "teen" } };
    saveLesson(adult);
    save(`${academyFolders.lessons}/CUR-01-L2.teen.json`, teen);
    expect(compileCatalogue(root, day).academy).toEqual([]);

    save(`${academyFolders.lessons}/CUR-01-L2.pre-teen.json`, teen);
    expect(() => compileCatalogue(root, day)).toThrow("Filename must match record ID and declared variant");
  });

  it("requires a current applicable lesson and exact source, and removes content after source withdrawal", () => {
    const record = lesson("CUR-01-L1");
    record.content.applicability = applicability;
    record.content.claims = [{ claimId: "synthetic-instruction", sources: [{ id: "synthetic-source", version: 2 }] }];
    record.content.reviewBy = "2026-11-29";
    saveLesson(record);
    const link = source();
    const sourceFile = `${sourceFolder}/01/synthetic-source.json`;
    save(sourceFile, link);
    const catalogue = compileCatalogue(root, day);
    const ref = { id: record.content.id, version: 1 };
    expect(selectContent(catalogue, ref, context, day)).toEqual({ record, sources: [link] });
    expect(selectContent(catalogue, { ...ref, version: 2 }, context, day)).toBeUndefined();
    expect(selectContent(catalogue, ref, { ...context, version: undefined }, day)).toBeUndefined();
    expect(selectContent(catalogue, ref, { ...context, locale: "en-US" }, day)).toBeUndefined();
    expect(selectContent(catalogue, ref, { ...context, region: "US" }, day)).toBeUndefined();
    expect(selectContent(catalogue, ref, context, "2026-11-28")).toBeUndefined();
    save(sourceFile, { ...link, status: "withdrawn", withdrawalReason: "Synthetic correction" });
    writeCatalogue(root, compileCatalogue(root, day));
    expect(readFileSync(join(root, compiledContentPath), "utf8")).toBe('export default {"academy":[],"sources":[]};\n');
  });

  it("rejects an unresolved source version, credentials in a URL, and duplicate identities", () => {
    const record = lesson("CUR-01-L1");
    record.content.claims = [{ claimId: "synthetic-instruction", sources: [{ id: "synthetic-source", version: 2 }] }];
    saveLesson(record);
    const link = source();
    const file = `${sourceFolder}/01/synthetic-source.json`;
    save(file, { ...link, version: 1 });
    expect(() => compileCatalogue(root, day)).toThrow("Unresolved claim source");
    save(file, { ...link, url: "https://user:password@fixtures.example/" });
    expect(() => compileCatalogue(root, day)).toThrow("Invalid content record");
    save(file, link);
    save(`${sourceFolder}/02/synthetic-source.json`, link);
    expect(() => compileCatalogue(root, day)).toThrow("Duplicate source version");
  });

  it("traces the membership catalogue privately and excludes the legacy draft blocks", () => {
    const trace = contentTrace();
    expect(trace.excluded).toContain("./content/academy/**");
    expect(trace.excluded.filter((path) => path.startsWith("./blocks/"))).not.toHaveLength(0);
    expect(trace.published).toContain("./content/conversations.mdx");
    expect(trace.published).not.toContain("./content/**");
  });
});
