import type { Programme, ProgrammeStep } from "../../lib/programmes/catalogue";

// Editorial draft of the household travel programme. Keep separate from “A trip away”
// and its saved marks. Each source covers the title, question and all actions in its block.
const steps: (ProgrammeStep & { source: string })[] = [
  {
    id: "arrival", phase: "before", pillar: "setup", minutes: 5,
    title: "Arriving in a new country",
    why: "Could you get from the station to your accommodation with no signal?",
    steps: [
      "Choose one journey you’ll make on arrival.",
      "Decide together how you’ll find the address and directions without getting online.",
      "Try finding both with the phone offline before you leave.",
    ],
    source: "source needed",
  },
  {
    id: "roaming", phase: "before", pillar: "setup", minutes: 10,
    title: "Roaming on each phone",
    why: "What would it cost to make a call, send a text or use a map on mobile data?",
    steps: [
      "Check each phone plan with its provider for every country on the journey, including stops along the way.",
      "Find out which calls, texts and data are included and what you’d pay beyond that.",
      "Agree which phones will use mobile data and what you’ll do if a price is unclear.",
    ],
    source: "source needed",
  },
  {
    id: "missing-device", phase: "before", pillar: "setup", minutes: 5,
    title: "A lost phone abroad",
    why: "If the phone with your return tickets went missing, how else could you get to them?",
    steps: [
      "Pick one booking and put the phone you normally use to one side.",
      "Talk through another way to find the booking.",
      "If that still depends on the missing phone, try another option, such as a paper copy of the booking details.",
    ],
    source: "source needed",
  },
  {
    id: "google-sign-in", phase: "before", pillar: "setup", minutes: 5,
    title: "Signing in to your Google Account without your phone",
    why: "Would the sign-in code go to the very phone you’re missing?",
    steps: [
      "If you use a Google Account, look at the other sign-in options available to you.",
      "Check whether any of them would work without that phone.",
    ],
    source: "content/sources/15/SRC-15-GOOGLE-SIGN-IN.json",
  },
  {
    id: "hotel-network", phase: "day-one", pillar: "setup", minutes: 5,
    title: "Two similar names for the hotel Wi-Fi",
    why: "Which network would you choose if both names looked right?",
    steps: [
      "Ask reception for the exact network name and how guests join.",
      "Compare that with what’s on the screen before connecting.",
      "If the details don’t match, leave both networks alone and check again with reception.",
    ],
    source: "source needed",
  },
  {
    id: "filter-scope", phase: "day-one", pillar: "setup", minutes: 5,
    title: "Your home broadband filter",
    why: "Which connection did you check at home?",
    steps: [
      "If you use a filter at home, check whether you set it up with your broadband provider or on the device itself.",
      "Don’t assume your home broadband filter applies on another network.",
    ],
    source: "content/sources/01/SRC-01-NSPCC-CONTROLS.json",
  },
  {
    id: "next-stop", phase: "first-weeks", pillar: "grow", minutes: 5,
    title: "The next stop",
    why: "What was hardest to find without a connection?",
    steps: [
      "Ask everyone what worked on the first journey.",
      "Pick one thing to make easier to find offline for the next journey or the trip home.",
    ],
    source: "source needed",
  },
  {
    id: "roaming-review", phase: "later", pillar: "setup", minutes: 5,
    title: "A look back at roaming",
    why: "Did the cost match what you expected?",
    steps: [
      "Compare the roaming charges on each available bill with the plan you checked.",
      "Choose one question to ask the provider before your next trip.",
    ],
    source: "source needed",
  },
];

export const travelDraft = {
  status: "DRAFT",
  wording: "pending-ben",
  educator: "pending",
  safeguarding: "pending",
  // Editorial references for the lost-phone scenario and for a suspected scam respectively.
  // Check UK contacts and service scope abroad before any referral. Keep emergency
  // actions out of the timed programme and leave wording with the original editors.
  references: {
    lostPhone: "content/guides/hacked-account-or-lost-phone.mdx",
    firstHour: "app/first-hour/page.tsx",
  },
  programme: {
    id: "travel",
    title: "Travelling with devices",
    lead: "A family plan for roaming, hotel Wi-Fi and managing without a phone abroad.",
    forWhom: "The whole household.",
    household: true,
    stepIds: steps.map(step => step.id),
    steps: () => steps,
  } satisfies Programme,
};
