/**
 * Every customer-facing string Ask KeepWise shows (KW-ASK1). Each one is a claim in content/claims/register.json
 * (CLM-1400 and up, status pending-ben). Change a string here only together with its register entry.
 * Emergency answers add the existing emergency band (reusedCopy) and the hash-pinned signpost (lib/signpost.ts) unchanged.
 */
export const askCopy = {
  heading: "Ask KeepWise",
  intro: "Answers are taken word for word from KeepWise guides and app pages, with the sources shown.",
  privacy: "Don’t include names, contact details or anything about a child. We don’t keep your question.",
  label: "Type your question here",
  answerLead: "From our guides:",
  sourcesHeading: "Sources used",
  officialSources: "Official pages this guide was checked against",
  boundary: "I can’t check your devices or decide for you.",
  unsure: "I couldn’t find this in KeepWise’s guides, so I won’t guess.",
  ambiguous: "That question is too broad for me to answer from our guides. Try naming the app, device or message you mean.",
  advice: "I can’t give medical, legal or financial advice. Please speak to a qualified professional.",
  person: "I can’t help identify or find a specific person.",
  check: "I can’t check your devices, links or messages.",
  offTopic: "I can only answer questions about KeepWise’s guides.",
  personal: "Please ask again without names, contact details, addresses, schools or dates of birth. Nothing you typed was kept.",
  length: "Please keep your question under 280 characters.",
  emergencyLead: "This sounds like something happening now. Ask KeepWise can’t help with that.",
  emergencyLink: "Open the emergency signpost",
  remaining: "questions left this month",
  cappedMonth: "You’ve reached this month’s question limit. It resets on the first day of next month.",
  cappedDay: "Ask KeepWise is paused for today. Please try again tomorrow.",
  unavailable: "Ask KeepWise is not available yet",
  signIn: "Sign in in a new tab, then reload this page.",
} as const;

export type AskCopyKey = keyof typeof askCopy;

/**
 * Wording reused unchanged from existing pages, so it is not new wording and has no new claim. Each must still appear
 * in the file named (tests/ask/ask-core.test.tsx checks).
 */
export const reusedCopy = {
  /** The /emergency page band (app/emergency/page.tsx). Emergency wording: never edit it here. */
  emergencyBand: { text: "If a child is in immediate danger, call 999 now.", from: "app/emergency/page.tsx" },
  /**
   * The guide edit-date label, registered as CLM-7199 "Updated [date]". It replaced CLM-867 "Last checked [date]":
   * an edit date is not a source check (Astra B61, J01-1).
   */
  updated: { text: "Updated", from: "components/guides/GuidePage.tsx" },
  /** The Circle phase 1 sign-in prompt (app/circle/page.tsx). */
  signInHeading: { text: "Use your own adult account", from: "app/circle/page.tsx" },
  signInButton: { text: "Adult sign in (new tab)", from: "app/circle/page.tsx" },
} as const;
