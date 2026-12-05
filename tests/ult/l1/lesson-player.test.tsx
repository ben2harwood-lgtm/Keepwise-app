import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseLesson } from "../../../contracts/lesson";
import { previewLessons } from "../../../features/academy/lesson/fixture";
import { admitLesson, lessonsForPreview, readLessonBookmark } from "../../../features/academy/lesson/records";
import LessonPlayerScreen from "../../../features/lesson-player/ui";

const adult = previewLessons[0];
const withContent = (fields: Partial<typeof adult.content>) => ({ ...adult, content: { ...adult.content, ...fields } });
const bookmark = (step: unknown, version = adult.content.version) =>
  JSON.stringify({ step, content: { id: adult.content.id, version } });

describe("draft lesson player", () => {
  it("provides one S1 example per reading option without a child progress or tool link", () => {
    expect(previewLessons.map(parseLesson)).toEqual(previewLessons);
    const options = lessonsForPreview(previewLessons);
    expect(options.map(({ lesson }) => lesson?.content.variant)).toEqual([
      "adult", "easy-reading-adult", "younger-together", "pre-teen", "teen",
    ]);
    expect(options.slice(1).every(({ lesson }) => lesson?.actionId === null && !lesson.content.privacy.saveAdultProgress)).toBe(true);
    expect(options[0].lesson?.understand).not.toEqual(options[2].lesson?.understand);
  });

  it("fails closed on missing, ambiguous, incompatible and held options", () => {
    expect(admitLesson(adult, "adult", null, "fr-FR")).toBeNull();
    expect(admitLesson(previewLessons[2], "younger-together", "11-12", "en-GB")).toBeNull();
    expect(admitLesson(withContent({ status: "held" }), "adult", null, "en-GB")).toBeNull();
    expect(admitLesson(withContent({ status: "withdrawn" }), "adult", null, "en-GB")).toBeNull();
    expect(admitLesson(withContent({ holds: ["pending"] }), "adult", null, "en-GB")).toBeNull();
    expect(admitLesson(withContent({ replacement: { id: adult.content.id, version: 2 } }), "adult", null, "en-GB")).toBeNull();
    expect(lessonsForPreview([adult, adult]).every(({ lesson }) => lesson === null)).toBe(true);
  });

  it("restores an adult bookmark only for the exact version and valid section", () => {
    expect(readLessonBookmark(bookmark(1), adult.content)).toBe(1);
    expect(readLessonBookmark(bookmark(0), adult.content)).toBe(0);
    for (const invalid of [bookmark(3), bookmark(-1), bookmark("2"), bookmark(1, 2), "{", " ".repeat(257),
      JSON.stringify({ content: { id: adult.content.id, version: 1 }, step: 1, extra: "unexpected" })]) {
      expect(readLessonBookmark(invalid, adult.content)).toBeNull();
    }
    expect(readLessonBookmark(bookmark(1), previewLessons[2].content)).toBeNull();
  });

  it("renders reading options from the shell screen before enabling interaction", () => {
    const html = renderToStaticMarkup(<LessonPlayerScreen />);
    expect(html).toContain("Choose how to read");
    expect(html).toContain("Adult, easy reading");
    expect(html).toContain("Ages 5 to 10, with an adult");
    expect(html).toContain("UK English");
    expect(html).not.toContain("Open New-App Decision Builder");
    expect(html).not.toContain("Choose a plan with enough room");
    expect(html).not.toMatch(/<form|<input/i);
  });
});
