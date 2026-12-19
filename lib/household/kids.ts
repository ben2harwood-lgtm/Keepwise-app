/**
 * The child's card (pure parts): a parent-held view on the household page, like the large-type view for an older
 * relative. Not a route and not an account: the guardrail (spec §2, tests/guardrails-structure.test.ts) allows no
 * child-facing route. Held until the safeguarding review (G2), the children's privacy assessment (KW152) and testing
 * with children aged 8 to 18: shown only on the preview site and with LAUNCH_ALL=1.
 *
 * Safeguarding: no KeepWise person ever contacts a child. Every route out of this view leads to a trusted grown-up in
 * the family. Nothing a child taps here is stored or sent: an ask is a card to show a grown-up.
 */
import { isPreviewSite } from "../preview";
import { TRUSTED_OUTSIDE, type TrustedOutside } from "./catalogue";
import type { HouseholdMap, Person, Trusted } from "./state";

/** Whether the held child's card is shown on this build (read on the server). */
export function childCardShown(launchAll: string | undefined = process.env.LAUNCH_ALL): boolean {
  return isPreviewSite() || launchAll === "1";
}

/** A grown-up as the child would say it. Fixed words, never a name. */
export function grownUpForChild(map: HouseholdMap, who: Trusted): string {
  const person = map.people.find((p) => p.id === who);
  if (!person) return TRUSTED_OUTSIDE[who as TrustedOutside] ?? "A grown-up you trust";
  if (person.role === "you") return "The grown-up who set up your family plan";
  if (person.role === "older") return person.relation === "other-relative" ? "A relative" : "Your grandparent";
  switch (person.relation) {
    case "partner": case "co-parent": return "Your other parent or carer";
    case "grown-up-child": return "Your older brother or sister";
    default: return "Another grown-up at home";
  }
}

/** The child's trusted grown-ups, in their order. With none chosen yet, the grown-up who set up the plan. */
export function trustedFor(map: HouseholdMap, child: Person): string[] {
  const list = child.trusted?.length ? child.trusted : [map.people.find((p) => p.role === "you")!.id];
  return list.map((who) => grownUpForChild(map, who));
}

/** How a child is offered on the "Who are you?" screen: by number and age band, never a name. */
export function childChoices(map: HouseholdMap): Person[] {
  return map.people.filter((p) => p.role === "child");
}

export type Ask = "time" | "app" | "later" | "talk";
export const ASKS: Record<Ask, { button: string; card: string }> = {
  time: { button: "More time on my phone today", card: "I’d like to ask for more phone time today. Can we talk about it?" },
  app: { button: "A new app or game", card: "There’s a new app or game I’d like. Can we look at it together?" },
  later: { button: "To stay up a bit later", card: "I’d like to keep my phone a bit later tonight. Can we talk about it?" },
  talk: { button: "Just to talk about something", card: "Can we talk? There’s something I’d like to tell you." },
};

export type Worry = "upset" | "asking" | "mean" | "tricked";
/**
 * Calm first steps for a child. Emergency wording (docs/LANES.md): held for a human editor's sign-off before release.
 */
export const WORRIES: Record<Worry, { button: string; steps: string[] }> = {
  upset: {
    button: "I saw something that upset me",
    steps: ["Close it, or turn the screen over.", "It’s not your fault you saw it.", "Tell a grown-up you trust what you saw."],
  },
  asking: {
    button: "Someone is asking me for pictures, money or codes",
    steps: [
      "Don’t send anything, even if they say something bad will happen if you don’t.",
      "Don’t reply and don’t delete the messages.",
      "Tell a grown-up you trust straight away. You won’t be in trouble.",
    ],
  },
  mean: {
    button: "Someone is being mean to me",
    steps: ["Don’t reply.", "Take a screenshot if you can.", "Tell a grown-up you trust. You don’t have to sort it out on your own."],
  },
  tricked: {
    button: "I think I’ve been tricked",
    steps: ["Stop. Don’t send anything else.", "Tell a grown-up you trust now. It can often be put right if you tell someone quickly."],
  },
};
