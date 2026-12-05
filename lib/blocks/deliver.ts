/**
 * Customer plan delivery entrypoint (Spec 1c).
 *
 * The ONE function a real customer-facing route calls to turn answers into a
 * plan. It exists so two safety guards can never be skipped:
 *   1. the emergency pause switch (no plan is built while paused), and
 *   2. signpost verification (inherited via the assembler's locked emergency
 *      slot — a drifted signpost hard-fails before anything is delivered).
 *
 * The worked EXAMPLE on /library/start deliberately calls the assembler
 * directly (it is a labelled demo, not a delivery); everything a paying
 * customer receives must go through here.
 */

import { type QuestionnaireAnswers } from "./scoring";
import { assemblePlan, type AssembledPlan } from "./assemble";
import { renderPlan, type PlanDocument } from "./render";
import { assertPlanGenerationAllowed } from "./pause";

export function deliverPlan(
  answers: QuestionnaireAnswers,
  opts: { asOf?: Date } = {},
): PlanDocument {
  return deliverPlanWithReceipt(answers, opts).document;
}

/** Same protected delivery path, with its receipt for authorised saving.
 * No client-supplied block pool, generated Markdown or gate override is accepted. */
export function deliverPlanWithReceipt(
  answers: QuestionnaireAnswers,
  opts: { asOf?: Date } = {},
): { document: PlanDocument; assembly: AssembledPlan } {
  // Throws PlanGenerationPausedError if the kill switch is tripped — the route
  // catches it and shows the safe "temporarily unavailable" page.
  assertPlanGenerationAllowed();
  const assembly = assemblePlan(answers, opts.asOf ? { asOf: opts.asOf } : {});
  return { document: renderPlan(assembly), assembly };
}
