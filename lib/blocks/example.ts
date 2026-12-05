/**
 * The worked-example household (Spec 1f). A realistic fixture run through the
 * REAL engine so the plan page can show what a plan looks like — honestly
 * labelled as an example, assembled by the same code path a customer's answers
 * take. No child-identifiable data: bands and ticked options only.
 */

import { assemblePlan } from "./assemble";
import { renderPlan, type PlanDocument } from "./render";
import type { QuestionnaireAnswers } from "./scoring";

/** A parent of two, eldest 13–14, on Snapchat; hasn't had the sextortion
 *  conversation yet and isn't sure the accounts are private. */
export const EXAMPLE_ANSWERS: QuestionnaireAnswers = {
  age_band: "13–14",
  household_children: "2",
  devices_used: ["Own smartphone", "Games console"],
  device_location: "Bedroom but not overnight",
  settings_setup: "Came as default",
  social_platforms: ["Snapchat"],
  messaging_apps: ["WhatsApp"],
  accounts_private: "Don't know",
  talked_sextortion: "Not yet",
  knows_core_rule: "Partly",
  family_rules: "Informal",
  would_tell_you: "Fairly",
};

export function examplePlanDocument(asOf?: Date): PlanDocument {
  return renderPlan(assemblePlan(EXAMPLE_ANSWERS, asOf ? { asOf } : {}));
}
