/**
 * Age-up moments and the yearly age-band review (wave 3, features 7 and 8). Pure: nothing new is stored.
 *
 * A child is described only by an age band and the day an adult last confirmed it (bandOn). The yearly check falls
 * on that day's anniversary, never on a birthday: KeepWise holds no dates of birth. Each card says what tends to
 * change around the next platform threshold (13, 16, 18), drawn from content/playbooks/age-up-cards.mdx.
 * Copy rules: calm and anticipatory, no G2 topics, no emergency steps, no claims about what suits an age.
 */
import { addDays, keyPerson, type HouseholdMap, type Person } from "./state";
import { BAND_DAYS, type Plan, type PlannedAction } from "./plan";
import type { AgeBand } from "./catalogue";

export type Threshold = 13 | 16 | 18;

export interface AgeUpCard {
  threshold: Threshold;
  /** The age-band pack for the band the threshold falls in. */
  band: AgeBand;
  title: string;
  lines: readonly [string, string, string];
}

export const AGE_UP_GUIDE = "/library/playbooks/age-up-cards";
export const INDEPENDENCE_TOOL = "/library/tools/independence-review";
export const bandPack = (band: AgeBand) => `/library/age/${band}`;

/**
 * CLM-7025. Launch rule 4: a launch build (any KEEPWISE_RELEASE) never mentions draft rules, so this sentence is left
 * out there. The row stays in the register; previews and QA builds without a release still show it in place.
 */
export const DRAFT_AGE_RULES = "Draft UK rules would raise it to 16 for many social media services from May 2027, if Parliament approves them.";
export const draftRulesShown = (release: string | undefined = process.env.KEEPWISE_RELEASE) => !release?.trim();

/** A card's lines as shown in this build: the draft-rules sentence only where draftRulesShown allows it. */
export function cardLines(card: AgeUpCard, shown = draftRulesShown()): string[] {
  // The sentence goes wherever it sits in the line, last included (Astra B05 J05-25).
  return card.lines.map((line) => shown || !line.includes(DRAFT_AGE_RULES) ? line
    : line.replace(DRAFT_AGE_RULES, "").replace(/\s{2,}/g, " ").trim());
}

/** Member-visible wording (claims CLM-7000 onwards, owner KW-352/w3-birthday). Keep in step with the register. */
export const AGE_UP: Record<Threshold, AgeUpCard> = {
  13: {
    threshold: 13, band: "13-14",
    title: "Check each app’s age rules before 13",
    lines: [
      "Many mainstream social apps set 13 as their minimum age today. Draft UK rules would raise it to 16 for many social media services from May 2027, if Parliament approves them. Check each app’s own current age rules first.",
      "Move from setting the rules to agreeing them together, and keep being the calm person they come to.",
      "Where an app requires a date of birth, use their real one; if it only needs an age range, share that instead. Many apps use it to decide which teen settings apply.",
    ],
  },
  16: {
    threshold: 16, band: "15-16",
    title: "Handing over the day-to-day around 16",
    lines: [
      "Many families hand the everyday phone settings to their teenager around now and keep one agreed backstop.",
      "Swap spot checks for a short weekly look at the settings together.",
      "Add a conversation about scams and money, and keep purchase approvals switched on for now.",
    ],
  },
  18: {
    threshold: 18, band: "17-18",
    title: "Check what changes on each account at 18",
    lines: [
      "On many apps, teen settings end at 18. Look at each account together before then.",
      "Agree what, if anything, stays shared in your household plan once they turn 18.",
      "Help them set up two-step sign-in and their own way back into their main account.",
    ],
  },
};

/** The next threshold for a child's band. Under-11s have none yet: their next step is the 11 to 12 band. */
export function nextThreshold(band: AgeBand | undefined): Threshold | null {
  switch (band) {
    case "11-12": return 13;
    case "13-14": return 16;
    case "15-16": case "17-18": return 18;
    default: return null;
  }
}

/** The day the yearly band check falls due: the anniversary of the last confirmation, never a birthday. */
export const bandCheckOn = (person: Person): string | null => person.bandOn ? addDays(person.bandOn, BAND_DAYS) : null;

export interface AgeUpMoment { person: Person; card: AgeUpCard; checkDue: boolean }

/** One age-up card per child with a next threshold, in map order. */
export function ageUpMoments(map: HouseholdMap, today: string): AgeUpMoment[] {
  return map.people.flatMap((person) => {
    if (person.role !== "child") return [];
    const threshold = nextThreshold(person.ageBand);
    if (!threshold) return [];
    const due = bandCheckOn(person);
    return [{ person, card: AGE_UP[threshold], checkDue: due !== null && due <= today }];
  });
}

/**
 * The child's next step in the plan: an open action that is theirs alone ("<kind>:<child>") first, then any open
 * action that names them; this week's before the rest.
 */
export function nextStepFor(plan: Plan, person: Person): PlannedAction | null {
  const open = (a: PlannedAction) => a.people.includes(person.id) && a.status !== "done" && a.status !== "later";
  const theirs = (a: PlannedAction) => open(a) && keyPerson(a.key) === person.id;
  return plan.thisWeek.find(theirs) ?? plan.actions.find(theirs) ?? plan.thisWeek.find(open) ?? plan.actions.find(open) ?? null;
}
