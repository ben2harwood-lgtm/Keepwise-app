import type { Course } from "../lib/member/types";
import { curriculumId, parseLearningContent, type LearningContent } from "./learning-content";
import { id, list, nullable, readRecord, text } from "./primitives";

interface LessonExample {
  objectiveId: string;
  example: string;
  feedback: string;
}

type ExistingLesson = Course["lessons"][number];

export interface Lesson extends Pick<ExistingLesson, "understand" | "do" | "output"> {
  content: LearningContent;
  examples: LessonExample[];
  activity: string;
  feedback: string;
  actionId: string | null;
  missionId: string | null;
  transcript: string;
  print: string;
}

export function parseLesson(value: unknown): Lesson | null {
  const lesson = readRecord<Lesson>(value, {
    content: (entry) => parseLearningContent(entry, "CUR") !== null,
    understand: list(text(2000), 30, 1),
    do: list(text(1200), 30, 1),
    output: text(500),
    examples: list((entry) => readRecord<LessonExample>(entry, {
      objectiveId: id, example: text(1400), feedback: text(1000),
    }) !== null, 12, 1),
    activity: text(1600),
    feedback: text(1600),
    actionId: nullable(id),
    missionId: nullable(curriculumId("MIS")),
    transcript: text(12_000),
    print: text(12_000),
  });
  if (!lesson || (!lesson.actionId && !lesson.missionId)) return null;
  return lesson.examples.every((example) => lesson.content.objectiveIds.includes(example.objectiveId)) ? lesson : null;
}
