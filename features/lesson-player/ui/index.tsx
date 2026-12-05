import React from "react";
import { LessonPlayer } from "../../academy/lesson/player";
import { previewLessons } from "../../academy/lesson/fixture";
import { lessonsForPreview, previewLessonToolId } from "../../academy/lesson/records";
import { getTools } from "../../../lib/member/content";

export default function LessonPlayerScreen() {
  // Resolve the one preview action against the same catalogue the member tool route uses.
  const tool = getTools().find(({ id }) => id === previewLessonToolId);
  return <LessonPlayer formats={lessonsForPreview(previewLessons)}
    tool={tool ? { id: tool.id, title: tool.title } : undefined} />;
}
