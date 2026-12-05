import React from "react";
import { previewLessons } from "../../academy/lesson/fixture";
import { preparePreviewMission } from "../../academy/mission/preview";
import { RoleSessionView } from "../../academy/roles/view";
import { simulationExamples } from "../../academy/sim/ui/fixture";
import { getTools } from "../../../lib/member/content";

export default function AcademyRolesScreen() {
  const linked = preparePreviewMission(getTools());
  const missionLesson = linked && { id: linked.lesson.content.id, version: linked.lesson.content.version };
  return <RoleSessionView lessons={previewLessons} simulations={simulationExamples.map(({ simulation }) => simulation)}
    missionLesson={missionLesson ?? undefined} />;
}
