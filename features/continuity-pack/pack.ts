/**
 * BEN DECISION (21 Dec tools review): do the illness and death examples ("the usual organiser can't act" and
 * "the usual organiser has died") ship at all? Off until Ben decides. While false, only the "away" example can be
 * chosen, and no wording about illness, incapacity or death shows on the page or in the downloaded pack.
 * If he switches it on, both examples pause the drill and point to GOV.UK instead of rehearsing anything.
 */
export const DEATH_AND_INCAPACITY_SCENARIOS_ENABLED: boolean = false;

export const ALL_SCENARIOS = {
  away: "Usual organiser temporarily away",
  incapacity: "Usual organiser unable to act",
  death: "Usual organiser has died",
} as const;
export type Scenario = keyof typeof ALL_SCENARIOS;

/** The examples that can be chosen now. */
export const SCENARIOS: Partial<Record<Scenario, string>> = DEATH_AND_INCAPACITY_SCENARIOS_ENABLED
  ? ALL_SCENARIOS
  : { away: ALL_SCENARIOS.away };

export const scenarioIds = (Object.keys(ALL_SCENARIOS) as Scenario[]).filter((id) => id in SCENARIOS);

/** GOV.UK pages the pack points to, each with a record in content/sources/continuity-pack/. */
export const GOV_UK = {
  attorney: { id: "continuity-govuk-lasting-power-of-attorney", url: "https://www.gov.uk/power-of-attorney", label: "GOV.UK: make, register or end a lasting power of attorney" },
  death: { id: "continuity-govuk-when-someone-dies", url: "https://www.gov.uk/when-someone-dies", label: "GOV.UK: what to do when someone dies" },
} as const;

/** Always shown: what a card is not. */
export const NOT_AUTHORITY = "A handover card is not legal authority and gives no account access. In England and Wales, a lasting power of attorney is a legal document that lets people you choose make decisions for you.";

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

/** Null when there is nothing to say yet: no card is chosen, so there is no drill to wait for. */
export function authorityGap(scenario: Scenario, consenting: boolean, selected: readonly Card[] = []): string | null {
  if (scenario === "incapacity") return "This pack can’t give anyone authority to act for an organiser who can’t make decisions. In England and Wales, a lasting power of attorney is a legal document that lets people you choose make decisions for you. The drill is paused.";
  if (scenario === "death") return "After a death, the estate is dealt with as the will or the law sets out, and probate or, in Scotland, confirmation may be needed. This pack has no part in that. The drill is paused.";
  if (selected.length === 0) return null;
  return consenting ? "The fictional agreement covers only the selected drill task." : "The drill is waiting for the other adult to agree.";
}

export function canRehearse(scenario: Scenario, consenting: boolean, selected: Card[], drill: Card | null): drill is Card {
  return scenario === "away" && scenario in SCENARIOS && consenting && drill !== null && selected.includes(drill);
}

export function packText(
  day: string, scenario: Scenario, cards: Card[], consenting: boolean, drill: Card | null, completed: boolean,
): string {
  const eligible = canRehearse(scenario, consenting, cards, drill);
  return [
    "Fictional household continuity pack",
    `Created in this browser on ${day}.`,
    `Scenario: ${ALL_SCENARIOS[scenario]}.`,
    "",
    ...cards.flatMap((id) => {
      const card = CARDS[id];
      return [card.label, card.ready, card.action, "If the example copy is missing, pause and leave the task open.", ""];
    }),
    `Drill: ${eligible ? CARDS[drill].label : "Open"}.`,
    eligible && completed ? "Marked complete by you in the fictional drill." : "Drill completion remains open.",
    authorityGap(scenario, consenting, cards) ?? "",
    NOT_AUTHORITY,
    "Actual access, authority and completion outside the example remain unknown.",
    "",
  ].join("\n");
}
