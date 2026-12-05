import type { moveDependencies } from "./dependencies";
import { validDay } from "../../contracts/primitives";
import { emptyTrack, STEPS, type Channel, type Fallback, type Step, type Track } from "./state";

export const CHANNEL_LABELS: Record<Channel, string> = { phone: "Phone number", email: "Email address" };
export const FALLBACK_LABELS: Record<Fallback, string> = {
  unknown: "Unknown or unchecked",
  "depends-on-move": "The backup route depends on the method being moved",
  "works-separately": "The adult has confirmed a separate working route in the example",
};

export const STEP_DETAILS: Record<Step, { label: string; why: string }> = {
  recovery: { label: "Account recovery", why: "Start with the fictional route back into the account." },
  authentication: { label: "Extra sign-in check", why: "The example checks the second factor after the recovery route." },
  "sign-in": { label: "Sign-in", why: "Rehearse access after the recovery and second-factor checks." },
  notifications: { label: "Notifications", why: "Once the example access works, check where notices would go." },
  invitations: { label: "Invitations", why: "Finish by checking where a new example invitation would go." },
};

export const STATUS_LABELS = {
  open: "Open",
  pending: "Pending adult confirmation through the provider. Timing unknown",
  confirmed: "Marked complete by you in the example",
};

type Move =
  | { kind: "inventory" }
  | { kind: "fallback"; fallback: Fallback }
  | { kind: "advance"; step: Step }
  | { kind: "restart" };

export function isProviderStep(step: Step): boolean {
  return step === "recovery" || step === "authentication" || step === "sign-in";
}

export function nextStep(track: Track): Step | undefined {
  if (!track.inventoried || track.fallback !== "works-separately") return;
  return STEPS.find((step) => track.steps[step] !== "confirmed");
}

export function changeTrack(track: Track, action: Move, day: string): Track {
  if (!validDay(day)) return track;
  if (action.kind === "restart") return emptyTrack();
  if (action.kind === "inventory") return { ...track, inventoried: true, updatedOn: day };
  if (!track.inventoried) return track;
  if (action.kind === "fallback") return { ...track, fallback: action.fallback, updatedOn: day };
  if (action.step !== nextStep(track)) return track;
  const status = isProviderStep(action.step) && track.steps[action.step] === "open" ? "pending" : "confirmed";
  return { ...track, steps: { ...track.steps, [action.step]: status }, updatedOn: day };
}

export function moveGap(track: Track): string {
  if (!track.inventoried) return "Open the dependency checklist to begin.";
  if (track.fallback !== "works-separately") {
    return "Paused. A separate working route has yet to be confirmed in this example. The existing working method stays in the plan.";
  }
  if (nextStep(track)) return "Some checks are still open. The existing working method stays in the plan.";
  return "Example checks are complete. Actual dependencies and provider timing remain unknown. The existing working method stays in the plan.";
}

export function moveText(
  channel: Channel, track: Track, day: string, dependencies: ReturnType<typeof moveDependencies>,
): string {
  return [
    `Fictional ${CHANNEL_LABELS[channel].toLowerCase()} move checklist`,
    `Created locally on ${day}. Last rehearsal entry: ${track.updatedOn ?? "None"}.`,
    `Dependency checklist: ${track.inventoried ? "Opened" : "Open"}.`,
    `Dependency basis: ${dependencies.source}. Start with unknown or missing routes.`,
    ...dependencies.entries.map(({ label, detail }) => `${label}: ${detail}`),
    "Categories outside this map remain unknown.",
    `Separate working route: ${FALLBACK_LABELS[track.fallback]}.`,
    ...STEPS.map((step) => `${STEP_DETAILS[step].label}: ${STATUS_LABELS[track.steps[step]]}.`),
    moveGap(track),
    "This file records modelled dependencies and adult rehearsal entries. It contains no contact details and changes no accounts.",
    "",
  ].join("\n");
}
