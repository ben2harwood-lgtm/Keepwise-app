import { httpsUrl, validDay } from "../../contracts/primitives";
import { addDays } from "../../lib/first-phone/assemble";

export const reviewEvents = {
  "new-device": ["New device", "Choose the new phone pairing and check which steps apply."],
  "new-app": ["New app", "Read the guide for the app together before deciding what to allow."],
  move: ["Moving home", "Check how you’ll use devices and connections in the new home."],
  transition: ["School or family transition", "Agree who will help with device rules and how to reach them."],
  travel: ["Travel", "Plan how to contact each other if a phone or connection is unavailable."],
} as const;

export type ReviewEvent = keyof typeof reviewEvents;

export function reviewPrompt(event: ReviewEvent, day: string) {
  if (!validDay(day)) return null;
  const [label, action] = reviewEvents[event];
  return { label, action, reviewOn: addDays(day, 30) };
}

export interface ProviderEvidence {
  status: "connected" | "disconnected" | "outage";
  checkedOn: string;
  expiresOn: string;
  sourceUrl: string;
  costLabel?: string;
}

export function providerHealth(evidence: ProviderEvidence | undefined, day: string) {
  if (!evidence || !validDay(day) || !validDay(evidence.checkedOn) || !validDay(evidence.expiresOn) ||
    evidence.checkedOn > day || evidence.expiresOn < evidence.checkedOn || !httpsUrl(evidence.sourceUrl)) {
    return { state: "unknown" } as const;
  }
  const state = evidence.status === "disconnected" ? "disconnected"
    : evidence.expiresOn < day ? "stale" : evidence.status === "outage" ? "outage"
    : evidence.status === "connected" ? "connected" : "unknown";
  return { state, evidence } as const;
}
