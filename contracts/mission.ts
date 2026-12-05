import { parseLearningContent, type LearningContent } from "./learning-content";
import { id, list, nullable, oneOf, readRecord, text } from "./primitives";

export const MISSION_EVIDENCE = ["read-reflect", "adult-confirmed", "technical-receipt"] as const;

interface MissionStep {
  id: string;
  instruction: string;
  alternative: string | null;
}

export interface Mission {
  content: LearningContent;
  actionId: string;
  steps: MissionStep[];
  expectedOutput: string;
  safeStop: string;
  evidence: (typeof MISSION_EVIDENCE)[number];
  checkId: string | null;
  privacyBoundary: string;
}

export function parseMission(value: unknown): Mission | null {
  const mission = readRecord<Mission>(value, {
    content: (entry) => parseLearningContent(entry, "MIS") !== null,
    actionId: id,
    steps: list((entry) => readRecord<MissionStep>(entry, {
      id, instruction: text(1200), alternative: nullable(text(1200)),
    }) !== null, 30, 1),
    expectedOutput: text(700),
    safeStop: text(900),
    evidence: oneOf(MISSION_EVIDENCE),
    checkId: nullable(id),
    privacyBoundary: text(800),
  });
  if (!mission || (mission.evidence === "technical-receipt") !== (mission.checkId !== null)) return null;
  return new Set(mission.steps.map((step) => step.id)).size === mission.steps.length ? mission : null;
}
