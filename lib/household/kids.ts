/**
 * The child's card (pure parts): a parent-held view on the household page, like the large-type view for an older
 * relative. Not a route and not an account: the guardrail (spec §2, tests/guardrails-structure.test.ts) allows no
 * child-facing route. Held until the safeguarding review (G2), the children's privacy assessment (KW152) and testing
 * with children aged 8 to 18: shown only on the preview site and with LAUNCH_ALL=1.
 *
 * Safeguarding: no KeepWise person ever contacts a child. Every route out of this view leads to a trusted grown-up in
 * or outside the family. Nothing a child taps here is stored or sent: an ask is a card to show a grown-up.
 */
import { isPreviewSite } from "../preview";
import { approved } from "./copy";

/** Whether the held child's card is shown on this build (read on the server). */
export function childCardShown(launchAll: string | undefined = process.env.LAUNCH_ALL): boolean {
  return approved("child") && (isPreviewSite() || launchAll === "1");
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
export const standingHelp = [
  "You did the right thing by asking for help.",
  "Tell a grown-up you trust now.",
  "If they’re part of the problem or don’t listen, tell another grown-up, like a teacher.",
  "Don’t reply or send anything else.",
  "Don’t copy or share pictures.",
  "Don’t delete anything.",
  "You can ask for help even if you’ve already sent something.",
  "You don’t have to sort this out alone.",
  "If you can’t reach a grown-up, you can talk to Childline free on 0800 1111.",
];
export const WORRIES: Record<Worry, { button: string; steps: string[] }> = {
  upset: { button: "I saw something that upset me", steps: ["Close it, or turn the screen over.", ...standingHelp] },
  asking: { button: "Someone is asking me for pictures, money or codes", steps: standingHelp },
  mean: { button: "Someone is being mean to me", steps: standingHelp },
  tricked: { button: "I think I’ve been tricked", steps: standingHelp },
};
