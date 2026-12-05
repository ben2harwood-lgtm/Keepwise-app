/** Test-only content preview. Never import this fixture into a runtime directory. */
import React from "react";
import { ScenarioTrainer } from "../../components/ScenarioTrainer";
import {
  aiSafetyScenarios,
  scenarioTrainerFooter,
  SCENARIO_TRAINER_REVIEW_STATUS,
} from "../../lib/ai-safety-scenarios";

export const scenarioPreviewData = aiSafetyScenarios;
export const scenarioPreviewFooter = scenarioTrainerFooter;
export const scenarioPreviewReviewStatus = SCENARIO_TRAINER_REVIEW_STATUS;

export function ScenarioPreview() {
  return (
    <main>
      <h1>Internal scenario mechanism preview</h1>
      <p role="note">
        Draft content awaiting safeguarding review; image-risk wording also needs
        legal review. This isolated fixture is for development and checking, and
        is not cleared for customer delivery or distribution as a handout.
      </p>
      <p>Review status: {scenarioPreviewReviewStatus}</p>
      <ScenarioTrainer scenarios={scenarioPreviewData} footer={scenarioPreviewFooter} />
    </main>
  );
}
