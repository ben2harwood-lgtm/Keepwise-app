import type { ResultObservation } from "../_kit/result";
import { formatDay } from "../../lib/first-phone/assemble";
import { checkRestoreSample, createRestoreSample } from "../backup-restore-drill/logic";

export const handoverKinds = {
  lend: "Lend a device",
  transfer: "Transfer within a family",
  sell: "Sell a device",
  recycle: "Recycle a device",
} as const;
export type HandoverKind = keyof typeof handoverKinds;

export const handoverDevices = {
  apple: "iPhone or iPad",
  android: "Android phone or tablet",
  other: "Other or unknown",
} as const;
export type HandoverDevice = keyof typeof handoverDevices;

export const handoverRoles = { donor: "Owner", recipient: "Recipient" } as const;
export type HandoverRole = keyof typeof handoverRoles;

const stepCopy = {
  "owner-authority": "Agree who can make decisions about this fictional device.",
  "owner-copy": "Plan where to keep the owner’s copy and how to find it later.",
  "owner-recovery": "Keep one working sign-in and recovery route with the owner.",
  "owner-return": "Agree when to pause and return the device to the owner.",
  "owner-stop": "Decide how to pause before any permanent transfer.",
  "recipient-scope": "Agree which account the recipient would use.",
  "recipient-boundary": "Practise checking for the owner’s account, app sessions and sample items.",
  "recipient-help": "Plan what to do if any part of the device still appears to belong to the owner.",
  "recipient-return": "Agree who will return the device and when.",
  "recipient-recycle": "Agree to pause and contact the owner if anything is unclear before recycling.",
} as const;
export type StepId = keyof typeof stepCopy;

export function stepsFor(kind: HandoverKind, role: HandoverRole): readonly StepId[] {
  if (role === "donor") return [
    "owner-authority", "owner-copy", "owner-recovery", kind === "lend" ? "owner-return" : "owner-stop",
  ];
  return ["recipient-scope", "recipient-boundary", "recipient-help",
    ...(kind === "lend" ? ["recipient-return" as const] : kind === "recycle" ? ["recipient-recycle" as const] : [])];
}

export const ALL_HANDOVER_STEPS = Object.keys(stepCopy) as StepId[];
export const stepText = (step: StepId): string => stepCopy[step];

export const boundaries = {
  "owner-account": "Owner account still shown",
  "owner-session": "Owner app session still shown",
  "owner-item": "Owner sample item still shown",
  limited: "Some screens could not be examined",
  none: "No owner items shown in this example",
} as const;
export type BoundaryId = keyof typeof boundaries;

export function checkBoundary(example: BoundaryId) {
  const surfaces = [
    { id: "owner-account", label: "Account list" },
    { id: "owner-session", label: "App session list" },
    { id: "owner-item", label: "Sample item list" },
  ];
  const checks = surfaces.map(({ id, label }) => ({
    id,
    label,
    outcome: id === example ? "Owner item shown" : example === "limited" && id !== "owner-account"
      ? "Unknown in this example" : "No owner item shown in this example",
  }));
  const next = example === "limited" ? "Pause and ask the owner about the parts that could not be examined."
    : example === "none" ? "Try another fictional example. A real device needs its own owner-led review."
      : "Pause the handover and ask the owner to review the item shown.";
  return { checks, next };
}

export type HandoverMark = { step: StepId; day: string };

export function markObservations(marks: readonly HandoverMark[]): ResultObservation[] {
  return marks.map(({ step, day }) => ({
    id: step, mode: "self-reported", text: `${stepText(step)} Recorded ${formatDay(day)} in this rehearsal.`,
  }));
}

export async function compareHandoverExample(kind: "matching" | "changed") {
  const { text, reference } = await createRestoreSample();
  const data = kind === "matching" ? text : text + "Changed example.\n";
  const file = new File([data], "handover-example.txt", { type: "text/plain" });
  return checkRestoreSample(reference, file, "not-provided");
}
