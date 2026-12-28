import { describe, expect, it } from "vitest";
import { draftLesson, publishedFixture } from "../../../scripts/content/fixture";
import { lessonFormats } from "../../../features/accessible-lesson-formats/formats";
import { emptyTask, readSlice } from "../../../features/my-way/state";
import { firstPhoneReviewDate } from "../../../features/my-way/task";
import { buildPack, currentPackItems, MAX_PACK_BYTES } from "../../../features/offline-household-pack/pack";

const day = "2026-11-27";
const ref = { id: "CUR-01-L1", version: 1 };
const context = { locale: "en-GB", platform: "web", variant: "adult" } as const;
const lesson = publishedFixture(draftLesson(ref.id), day);
const alternate = publishedFixture(draftLesson(ref.id), day);
alternate.content.variant = "easy-reading-adult";
alternate.content.reviews.push({
  reviewer: "Fictional accessibility reviewer", role: "accessibility", scope: "Test only", date: day, outcome: "approved", findings: [],
});

const item = {
  id: "fictional-card", title: "Example public card", kind: "help-card", status: "published", access: "public",
  version: 2, region: "GB", consultedOn: "2026-11-24", reviewedOn: day, reviewBy: "2026-12-01",
  sourceUrl: "https://example.org/fictional-card", correctionUrl: "https://example.org/corrections",
  printText: "A fictional public help card.",
};

describe("ways to use it", () => {
  it("links transcript, print and easy-reading formats to the same published lesson and action", () => {
    const catalogue = { academy: [lesson, alternate], sources: [] };
    expect(lessonFormats(catalogue, ref, context, day)).toEqual({ standard: lesson, easyRead: alternate, sources: [] });
    expect(lessonFormats(catalogue, { ...ref, version: 3 }, context, day)).toBeUndefined();
    expect(lessonFormats(catalogue, ref, context, "2026-11-28")).toBeUndefined();
    for (const replacement of [
      { ...alternate, actionId: "other-task" },
      { ...alternate, content: { ...alternate.content, version: 2 } },
      { ...alternate, content: { ...alternate.content, status: "draft" as const } },
      { ...alternate, content: { ...alternate.content, reviews: lesson.content.reviews } },
    ]) {
      expect(lessonFormats({ ...catalogue, academy: [lesson, replacement] }, ref, context, day)?.easyRead).toBeUndefined();
    }
  });

  it("restores only fixed preferences and a valid date and keeps the outcome independent of presentation", () => {
    const date = firstPhoneReviewDate(day);
    expect(date).toBe("2026-12-27");
    expect(firstPhoneReviewDate("2026-11-31")).toBeNull();
    for (const format of ["full", "simple", "one-step"]) {
      const candidate = { ...emptyTask, format, step: 2, supports: ["key-words", "helper"], reviewOn: date };
      expect(readSlice(JSON.parse(JSON.stringify(candidate)))).toEqual(candidate);
    }
    for (const extra of [{ name: "fictional" }, { step: 3 }, { supports: ["phrases", "phrases"] },
      { reviewOn: "2026-11-31" }, { version: 2 }, { format: "invented" }]) {
      expect(readSlice({ ...emptyTask, ...extra })).toBeNull();
    }
  });

  it("creates a dated, bounded plain-text pack for explicitly chosen public items", () => {
    const pack = buildPack([item], [item.id], day);
    expect(pack.state).toBe("available");
    if (pack.state !== "available") throw new Error("Expected a pack");
    expect(pack.document).toContain("Example public card · version 2");
    expect(pack.document).toContain(`Created ${day}`);
    expect(pack.document).toContain(`Checked against it ${day}`);
    expect(pack.document).toContain("KeepWise can’t receive reports or give emergency help.");
    expect(pack.document).toContain(item.correctionUrl);
    expect(pack.document).toContain("United Kingdom");
    expect(pack.bytes).toBeLessThan(MAX_PACK_BYTES);
    const big = Array.from({ length: 3 }, (_, index) => ({ ...item, id: `example-${index}`, printText: "é".repeat(3000) }));
    expect(buildPack(big, big.map(({ id }) => id), day)).toEqual({ state: "too-large" });
  });

  it("excludes private, draft, withdrawn, expired, future-reviewed or ambiguous records", () => {
    const invalid = [{ ...item, access: "member" }, { ...item, status: "draft" }, { ...item, status: "withdrawn" },
      { ...item, correctionUrl: "javascript:alert(1)" }, { ...item, region: "US" }, { ...item, privateChoice: "fictional" },
      { ...item, reviewedOn: "2026-11-28" }, { ...item, reviewBy: "2026-11-26" }];
    for (const rejected of invalid) {
      expect(currentPackItems([rejected], day)).toEqual([]);
      expect(buildPack([rejected], [item.id], day).state).toBe("unavailable");
    }
    expect(currentPackItems([item, item], day)).toEqual([]);
    expect(buildPack([item], [], day).state).toBe("unavailable");
    expect(buildPack([item], [item.id, "unavailable-card"], day).state).toBe("unavailable");
  });
});
