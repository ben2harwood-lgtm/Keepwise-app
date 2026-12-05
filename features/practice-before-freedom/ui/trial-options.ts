export type Problem = { situation: string; next: string };
export type Activity = { id: string; limits: readonly [string, string]; problems: readonly [Problem, Problem] };

export const activities: Activity[] = [
  {
    id: "apps",
    limits: [
      "Together, discuss one reason for using a pretend app. Leave downloads, sign-up and settings alone.",
      "Prepare one reason on your own, then discuss it together. Leave downloads, sign-up and settings alone.",
    ],
    problems: [
      { situation: "The sample app asks for access to contacts before you can try it.",
        next: "Rehearse pausing and saying what you wanted to do with the app. Ask whether the app needs contacts for that." },
      { situation: "A friend says everyone has the app and asks you to join now.",
        next: "Rehearse saying you’ll decide later. Keep the decision within the limits you agreed." },
    ],
  },
  {
    id: "time",
    limits: [
      "Try ending one fictional activity with an agreed reminder. Keep the earlier routine available.",
      "Try ending one fictional activity without a reminder, with help if asked. Keep the earlier routine available.",
    ],
    problems: [
      { situation: "The agreed stopping point arrives just before a game ends.",
        next: "Rehearse a short sign-off and choose where you’ll pick up next time." },
      { situation: "You miss the stopping point and realise later.",
        next: "Rehearse asking for help. Try the earlier routine until you can discuss what would make the stopping point easier." },
    ],
  },
];

export const supports = [
  { id: "example", label: "Show me an example first", instruction: "Adult: say the suggested response aloud once. Let the other person try it in their own words." },
  { id: "steps", label: "Talk me through one step at a time", instruction: "Adult: read the situation first. Let the other person ask for the next prompt when ready." },
  { id: "nearby", label: "Stay nearby if I ask for help", instruction: "Adult: let the other person rehearse first. Offer a prompt when asked." },
] as const;

export const adultCommitment = "The adult makes time to help, sticks to the agreed limits and checks in on the chosen date. Either person can pause early.";

export const reviewChoices = [
  { id: "keep", label: "Keep the same limits", next: "Keep the same limits and agree when you’ll talk again." },
  { id: "revise", label: "Revise the plan", next: "Use the earlier arrangement while you agree new limits and rehearse again." },
  { id: "end", label: "End the trial", next: "Go back to the earlier arrangement and talk about what support would help next." },
] as const;
