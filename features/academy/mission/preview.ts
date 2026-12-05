import type { Mission } from "../../../contracts/mission";
import { previewMissionVersion, previewRevisitId } from "../../academy-missions/state";
import { ACTIONS } from "../../household-home/journeys";
import type { Tool } from "../../../lib/member/types";
import { previewLessons } from "../lesson/fixture";
import { simulationExamples } from "../sim/ui/fixture";
import { linkMission } from "./link";

const previewMissionId = "MIS-01-A";
const previewLesson = previewLessons.find(({ content }) => content.variant === "adult")!;
const actionId = "app-decision";
const action = ACTIONS[actionId];

const mission: Mission = {
  content: {
    ...previewLesson.content,
    id: previewMissionId,
    version: previewMissionVersion,
    title: "Try a plan for one app",
    objectiveIds: [...previewLesson.content.objectiveIds, "ask-for-missing-detail"],
    prerequisites: [{ id: previewLesson.content.id, version: previewLesson.content.version }],
    completionMeaning: "An adult marked the practice plan complete.",
    privacy: {
      ...previewLesson.content.privacy,
      deletion: "Use Clear saved progress to remove the dated record from this browser.",
    },
  },
  actionId,
  steps: [
    { id: "choose-example", instruction: "Imagine the craft club wants to try a new app. Open the plan for one app.", alternative: null },
    { id: "ask-question", instruction: "Use the plan to pick one thing the club would like to know before deciding.", alternative: null },
  ],
  expectedOutput: "One question the pretend club could ask before using an app.",
  safeStop: "Leave the decision open if you need more information.",
  evidence: "adult-confirmed",
  checkId: null,
  privacyBoundary: "Use the pretend club. Leave personal details out of the plan.",
};

export const previewRevisit = simulationExamples.find(({ simulation }) =>
  simulation.content.id === previewRevisitId && simulation.content.variant === "adult")?.simulation;

export function preparePreviewMission(tools: readonly Tool[]) {
  const tool = tools.find(({ id }) => id === action.contentId);
  if (!tool || action.href !== `/library/tools/${tool.id}`) return null;
  return linkMission(previewLesson, mission, {
    id: actionId, ownerRole: "adult", content: [{ id: action.contentId, version: action.version }],
    state: "not-started", dueDate: null, reviewDate: null, outputs: [],
  }, { id: tool.id, title: tool.title });
}
