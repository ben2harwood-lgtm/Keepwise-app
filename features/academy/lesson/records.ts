import type { LearningContent } from "../../../contracts/learning-content";
import { parseLesson } from "../../../contracts/lesson";
import { integer, parseVersionRef, readRecord, type VersionRef } from "../../../contracts/primitives";
import type { AgeBand } from "../../../lib/first-phone/choices";

export const lessonFormats = [
  { variant: "adult", label: "Adult", ageBands: [null] },
  { variant: "easy-reading-adult", label: "Adult, easy reading", ageBands: [null] },
  { variant: "younger-together", label: "Ages 5 to 10, with an adult", ageBands: ["5-10"] },
  { variant: "pre-teen", label: "Ages 11 to 12", ageBands: ["11-12"] },
  { variant: "teen", label: "Ages 13 to 18", ageBands: ["13-14", "15-16", "17-18"] },
] as const;

type Format = (typeof lessonFormats)[number];
export const lessonSections = ["Understand", "Try it", "Take away"] as const;
export const previewLessonToolId = "new-app-decision";

export function admitLesson(input: unknown, variant: Format["variant"], ageBand: AgeBand | null, locale: string) {
  const lesson = parseLesson(input);
  if (!lesson) return null;
  const content = lesson.content;
  if (content.variant !== variant || content.locale !== locale
    || content.status !== "draft" || content.riskTier !== "routine" || content.holds.length
    || content.replacement !== null
    || !content.privacy.localSession
    || !content.applicability.some((scope) => scope.platform === "web" && scope.locales.includes(locale))) return null;
  if (ageBand === null ? content.ageBands.length !== 0 : !content.ageBands.includes(ageBand)) return null;
  return lesson;
}

export function lessonsForPreview(records: readonly unknown[]) {
  return lessonFormats.map((format) => {
    const { ageBands } = format;
    const matches = records.flatMap((input) => {
      const lesson = admitLesson(input, format.variant, ageBands[0], "en-GB");
      return lesson && ageBands.every((band) => band === null || lesson.content.ageBands.includes(band)) ? [lesson] : [];
    });
    return { ...format, lesson: matches.length === 1 ? matches[0] : null };
  });
}

export const lessonBookmarkKey = "academy-preview:lesson:v1";
export type LessonBookmark = { content: VersionRef; step: number };

export function canBookmark(content: LearningContent) {
  return content.variant === "adult" && content.privacy.saveAdultProgress;
}

export function readLessonBookmark(raw: string | null, content: LearningContent): number | null {
  if (!raw || raw.length > 256 || !canBookmark(content)) return null;
  try {
    const bookmark = readRecord<LessonBookmark>(JSON.parse(raw), {
      content: (value) => parseVersionRef(value) !== null,
      step: integer(0, lessonSections.length - 1),
    });
    return bookmark?.content.id === content.id && bookmark.content.version === content.version
      ? bookmark.step : null;
  } catch {
    return null;
  }
}
