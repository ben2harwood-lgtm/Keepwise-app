import type { FactSet, PublicStep } from "../../lib/first-phone/assemble";
import type { FirstPhoneChoices } from "../../lib/first-phone/choices";
import { EMPTY_PROGRESS, setTick, type Progress } from "../../lib/first-phone/progress";
import { EVENTS } from "../household-home/journeys";
import { buildProgramme } from "../household-home/programme";
import { emptyHome, toggleConfirmation, type HouseholdHomeState } from "../household-home/state";

export const DEMO_EVENTS = {
  "first-phone": EVENTS["first-phone"],
  travel: EVENTS.travel,
  "support-relative": EVENTS["support-relative"],
} as const;
export type DemoEvent = keyof typeof DEMO_EVENTS;

const SAMPLE_DAY = "2026-11-27";
const phones: FirstPhoneChoices = { ageBand: "11-12", childPhone: "android", parentPhone: "iphone", apps: [] };
type DemoState = { home: HouseholdHomeState; progress: Progress };

export function startDemo(event: DemoEvent = "first-phone"): DemoState {
  return { home: { ...emptyHome(), event }, progress: EMPTY_PROGRESS };
}

export function demoProgramme(state: DemoState, facts: FactSet<PublicStep>) {
  return buildProgramme(state.home, { facts, consultations: [], choices: phones, progress: state.progress });
}

export function markDemoAction(state: DemoState, facts: FactSet<PublicStep>): DemoState {
  const next = demoProgramme(state, facts).next;
  if (!next) return state;
  if (next.localId) return { ...state, home: toggleConfirmation(state.home, next.localId, SAMPLE_DAY) };
  return { ...state, progress: setTick(state.progress, next.task.id, true, SAMPLE_DAY) };
}
