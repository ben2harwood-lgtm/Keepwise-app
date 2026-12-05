export const EVENTS = {
  "new-device": "A new device",
  "first-phone": "A first phone",
  "secondary-school": "Starting secondary school",
  university: "Starting university",
  travel: "Travel",
  "support-relative": "Supporting a relative",
} as const;
export type LifeEvent = keyof typeof EVENTS;

export const FOCUSES = {
  settings: "Devices and apps",
  privacy: "Privacy",
  routines: "Routines",
  conversations: "Conversations",
} as const;
export type Focus = keyof typeof FOCUSES;

type Action = {
  title: string;
  why: string;
  href: string;
  focus: Focus;
  contentId: string;
  version: number;
};

/** References to the existing course, tool and practice library. Versions identify this draft plan’s links. */
export const ACTIONS = {
  "device-decision": {
    title: "Decide what the device is for",
    why: "A short list of uses gives you a starting point before choosing apps.",
    href: "/library/tools/first-device-decision",
    focus: "settings",
    contentId: "first-device-decision",
    version: 1,
  },
  "app-decision": {
    title: "Make a plan for one app",
    why: "Choose one app to discuss before adding more.",
    href: "/library/tools/new-app-decision",
    focus: "settings",
    contentId: "new-app-decision",
    version: 1,
  },
  "photo-privacy": {
    title: "Agree who can see shared photos",
    why: "An audience choice is one thing the household can agree together.",
    href: "/library/courses/privacy-photos-and-digital-footprints",
    focus: "privacy",
    contentId: "privacy-photos-and-digital-footprints",
    version: 1,
  },
  "screen-routine": {
    title: "Write down a routine for the week",
    why: "A short routine gives everyone something specific to revisit.",
    href: "/library/tools/screen-routine",
    focus: "routines",
    contentId: "screen-routine",
    version: 1,
  },
  "school-week": {
    title: "Make a plan for the first school week",
    why: "The existing school course brings journey, group-chat and routine choices together.",
    href: "/library/courses/starting-secondary-school",
    focus: "routines",
    contentId: "starting-secondary-school",
    version: 1,
  },
  "chat-boundaries": {
    title: "Talk through a group chat",
    why: "Agree what members of the household would do if a chat gets busy or uncomfortable.",
    href: "/library/courses/group-chats-and-messaging",
    focus: "conversations",
    contentId: "group-chats-and-messaging",
    version: 1,
  },
  "independence-review": {
    title: "Agree which responsibility to hand over",
    why: "The review sheet turns an open-ended change into an action to discuss and revisit.",
    href: "/library/tools/independence-review",
    focus: "routines",
    contentId: "independence-review",
    version: 1,
  },
  "handover-sheet": {
    title: "Prepare a handover sheet",
    why: "Choose the everyday routines another adult would need to know.",
    href: "/library/tools/caregiver-sheet",
    focus: "routines",
    contentId: "caregiver-sheet",
    version: 1,
  },
  "offer-help": {
    title: "Try an opening for offering help",
    why: "Talking through an example helps you make an offer the other person can choose to accept.",
    href: "/library/practice/caregiver-grandparent",
    focus: "conversations",
    contentId: "caregiver-grandparent",
    version: 1,
  },
} as const satisfies Record<string, Action>;
export type ActionId = keyof typeof ACTIONS;

export const JOURNEYS = {
  "new-device": { actions: ["device-decision", "app-decision"], practice: "app-asks-permissions", gap: null },
  "first-phone": { actions: ["chat-boundaries"], practice: "phone-first-week", gap: null },
  "secondary-school": { actions: ["school-week", "chat-boundaries"], practice: "secondary-school-group", gap: null },
  university: {
    actions: ["independence-review", "photo-privacy"],
    practice: "independence-review",
    gap: "University account and campus network instructions are outside this preview.",
  },
  travel: {
    actions: ["screen-routine", "handover-sheet"],
    practice: "routine-weekend-shift",
    gap: "Destination-specific connection and device settings are outside this preview.",
  },
  "support-relative": {
    actions: ["offer-help", "handover-sheet"],
    practice: "trust-show-me",
    gap: "This preview cannot give a helper access to another person’s account.",
  },
} as const satisfies Record<LifeEvent, { actions: readonly ActionId[]; practice: string; gap: string | null }>;

export const FOCUS_ACTION: Record<Focus, ActionId> = {
  settings: "app-decision",
  privacy: "photo-privacy",
  routines: "screen-routine",
  conversations: "chat-boundaries",
};
