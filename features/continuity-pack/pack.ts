export const SCENARIOS = {
  away: "Usual organiser temporarily away",
  incapacity: "Usual organiser unable to act",
  death: "Usual organiser has died",
} as const;
export type Scenario = keyof typeof SCENARIOS;

export const CARDS = {
  "device-routine": {
    label: "Find the tablet routine",
    ready: "A printed tablet routine is on the example noticeboard.",
    action: "Find the printed routine and read the agreed finish time.",
    answer: "Before tea",
    other: "After bedtime",
    sample: "Tablet time finishes before tea.",
  },
  "learning-plan": {
    label: "Find the offline study activity",
    ready: "A prepared copy of the study plan is in the example desk folder.",
    action: "Open the offline copy and read the first activity.",
    answer: "Draw a map",
    other: "Open a group chat",
    sample: "Start by drawing a map.",
  },
  "backup-sample": {
    label: "Identify the backup practice file",
    ready: "The sample checklist is on the example noticeboard.",
    action: "Read the checklist and identify the file marked for practice.",
    answer: "Practice postcard",
    other: "Family photo archive",
    sample: "Practice file: Practice postcard.",
  },
} as const;
export type Card = keyof typeof CARDS;

export function authorityGap(scenario: Scenario, consenting: boolean): string {
  if (scenario === "incapacity") return "Authority is unresolved if the organiser is unable to act. The drill is paused.";
  if (scenario === "death") return "Authority is unresolved after a death. The drill is paused.";
  return consenting ? "The fictional agreement covers only the selected drill task." : "The drill is waiting for the other adult to agree.";
}

export function canRehearse(scenario: Scenario, consenting: boolean, selected: Card[], drill: Card | null): drill is Card {
  return scenario === "away" && consenting && drill !== null && selected.includes(drill);
}

export function packText(
  day: string, scenario: Scenario, cards: Card[], consenting: boolean, drill: Card | null, completed: boolean,
): string {
  const eligible = canRehearse(scenario, consenting, cards, drill);
  return [
    "Fictional household continuity pack",
    `Created locally on ${day}.`,
    `Scenario: ${SCENARIOS[scenario]}.`,
    "",
    ...cards.flatMap((id) => {
      const card = CARDS[id];
      return [card.label, card.ready, card.action, "If the example copy is missing, pause and leave the task open.", ""];
    }),
    `Drill: ${eligible ? CARDS[drill].label : "Open"}.`,
    eligible && completed ? "Marked complete by you in the fictional drill." : "Drill completion remains open.",
    authorityGap(scenario, consenting),
    "Actual access, authority and completion outside the example remain unknown. The pack grants no account access.",
    "",
  ].join("\n");
}
