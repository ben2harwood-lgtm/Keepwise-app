import { id, list, nullable, oneOf, parseVersionRef, readRecord, validDay, type VersionRef } from "./primitives";
import { curriculumId } from "./learning-content";

interface LearningFeedback {
  objectiveId: string;
  feedbackId: string;
  response: "recognised" | "try-again" | "uncertain";
}

interface LearningOutput {
  kind: "printable" | "local-action" | "rehearsal";
  id: string;
}

/** Feedback and authored references. Actual learner responses and child identities are excluded. */
export interface LearningResult {
  id: string;
  content: VersionRef;
  completedOn: string;
  feedback: LearningFeedback[];
  practicedBehaviours: string[];
  output: LearningOutput | null;
}

export function parseLearningResult(value: unknown): LearningResult | null {
  return readRecord<LearningResult>(value, {
    id,
    content: (entry) => {
      const content = parseVersionRef(entry);
      return content !== null && (curriculumId("CUR")(content.id)
        || curriculumId("SIM")(content.id) || curriculumId("MIS")(content.id));
    },
    completedOn: validDay,
    feedback: list((entry) => readRecord<LearningFeedback>(entry, {
      objectiveId: id, feedbackId: id, response: oneOf(["recognised", "try-again", "uncertain"]),
    }) !== null, 32),
    practicedBehaviours: list(id, 24),
    output: nullable((entry) => readRecord<LearningOutput>(entry, {
      kind: oneOf(["printable", "local-action", "rehearsal"]), id,
    }) !== null),
  });
}
