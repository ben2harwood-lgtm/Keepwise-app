/**
 * The first-phone plan (KW-A2): one pure function over the fact file.
 * No network, no storage, no clock other than a passed-in date.
 */
import { assemblePlan, type FactSet, type FirstPhonePlan, type PublicStep } from "./assemble";
import { apps, pairings, steps } from "./facts";
import type { Step } from "./facts";

const facts: FactSet<Step> = { pairings, steps, apps };

function toPublic(step: Step): PublicStep {
  const { id, title, whatItIsFor, checkQuestion, checkOnParentAppleDevice, minutes, source, otherSources, lastChecked } = step;
  return { id, title, whatItIsFor, checkQuestion, ...(checkOnParentAppleDevice ? { checkOnParentAppleDevice } : {}), minutes, source, otherSources, lastChecked };
}

/**
 * The facts a visitor may see. The free /plan page hands only these to the browser, so the
 * members' `how`, `limit` and `check` are never sent to someone who has not bought.
 */
export const publicFacts: FactSet<PublicStep> = {
  pairings,
  steps: { iphone: steps.iphone.map(toPublic), android: steps.android.map(toPublic) },
  apps,
};

/**
 * `choices` must be exactly { ageBand, childPhone, parentPhone, apps }; anything else throws.
 * `today` (YYYY-MM-DD) is optional and only dates the 30-day re-check.
 */
export function buildFirstPhonePlan(choices: unknown, today?: string): FirstPhonePlan<Step> {
  return assemblePlan(facts, choices, today);
}
