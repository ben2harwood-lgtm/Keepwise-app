import React from "react";
import { getMemberSchema, getTools } from "../../../lib/member/content";
import { preparePreviewMission, previewRevisit } from "../../academy/mission/preview";
import { MissionView } from "../../academy/mission/view";

export default function AcademyMissionsScreen() {
  const link = preparePreviewMission(getTools());
  return link
    ? <MissionView link={link} practiceCase={previewRevisit} baseSchema={getMemberSchema()} />
    : <p role="status">This mission is unavailable.</p>;
}
