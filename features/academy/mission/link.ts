import { sameVariant, sameVersion } from "../../../content/_schema/catalogue";
import { parseEvidenceReceipt } from "../../../contracts/evidence-receipt";
import { parseLearningResult } from "../../../contracts/learning-result";
import { parseLesson } from "../../../contracts/lesson";
import { parseMission } from "../../../contracts/mission";
import { slug, validDay } from "../../../contracts/primitives";
import { parseTaskAction, type TaskAction, type TaskOutputRef } from "../../../contracts/task";

type Tool = { id: string; title: string };
type MissionEvidence =
  | { kind: "read-reflect" }
  | { kind: "adult-confirmed" }
  | { kind: "technical-receipt"; actionId: string; receipt: unknown };

/** Connect a draft mission to its exact lesson revision and a known member tool. */
export function linkMission(lessonInput: unknown, missionInput: unknown, taskInput: unknown, tool: Tool) {
  const lesson = parseLesson(lessonInput);
  const mission = parseMission(missionInput);
  const task = parseTaskAction(taskInput);
  if (!lesson || !mission || !task || !slug(tool.id) || task.state === "unsupported") return null;
  const scope = [lesson.content, mission.content];
  if (scope.some((content) => content.status !== "draft" || content.riskTier !== "routine" || content.holds.length
    || content.replacement !== null || content.variant !== "adult" || content.ageBands.length > 0
    || !content.privacy.localSession || !content.applicability.some(({ platform, locales, versions, region }) =>
      platform === "web" && locales.includes(content.locale) && !versions.length && !region))) return null;
  if (!sameVariant(lesson.content, mission.content) || !mission.content.prerequisites.some((item) => sameVersion(item, lesson.content))
    || !task.content.some(({ id }) => id === tool.id) || mission.actionId !== task.id
    || (lesson.missionId !== null && lesson.missionId !== mission.content.id)
    || (lesson.actionId !== null && lesson.actionId !== task.id && lesson.actionId !== tool.id)) return null;

  return { lesson, mission, task, tool: { ...tool, href: `/library/tools/${tool.id}` } };
}

export type LinkedMission = NonNullable<ReturnType<typeof linkMission>>;

/** Completion adds a reference to the shared task. Each technical receipt keeps its own outcome and scope. */
export function recordMission(link: LinkedMission, evidence: MissionEvidence, day: string) {
  const { mission, task } = link;
  if (!validDay(day) || evidence.kind !== mission.evidence) return null;
  const { id, version } = mission.content;

  if (evidence.kind === "technical-receipt") {
    const receipt = parseEvidenceReceipt(evidence.receipt);
    if (!receipt || receipt.checkId !== mission.checkId || evidence.actionId !== task.id) return null;
    const state = task.state === "needs-recheck" || receipt.environmentChangedSinceRun || receipt.outcome === "could-not-verify"
      ? "needs-recheck" : "observation-recorded";
    const next = withOutput(task, { kind: "evidence-receipt", id: receipt.id }, state);
    return next && { task: next, receipt, learning: null, text: "Check result recorded." };
  }

  const resultId = `${id}:v${version}:mission`;
  const learning = parseLearningResult({
    id: resultId, content: { id, version }, completedOn: day,
    feedback: [], practicedBehaviours: [],
    output: evidence.kind === "adult-confirmed" ? { kind: "local-action", id: task.id } : null,
  });
  const confirmation = evidence.kind === "adult-confirmed";
  const next = withOutput(task, { kind: confirmation ? "adult-confirmation" : "learning-result", id: resultId },
    confirmation && (task.state === "not-started" || task.state === "in-progress") ? "marked-complete" : task.state);
  return next && learning && {
    task: next, learning, receipt: null,
    text: confirmation ? "Marked complete by you" : "Reflection marked as done by you",
  };
}

function withOutput(task: TaskAction, output: TaskOutputRef, state: TaskAction["state"]) {
  const outputs = task.outputs.some(({ kind, id }) => kind === output.kind && id === output.id)
    ? task.outputs : [...task.outputs, output];
  return parseTaskAction({ ...task, state, outputs });
}
