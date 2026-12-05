const google = "https://support.google.com/accounts/answer/";
const consulted = "2026-11-27";

export type SourceLink = { label: string; url: string; consulted: string };

export const sources = {
  breach: { label: "NCSC data breach guidance", url: "https://www.ncsc.gov.uk/guidance/data-breaches", consulted },
  manager: { label: "Google Password Manager", url: google + "6208650?hl=en-GB", consulted },
  passkey: { label: "Google passkey instructions", url: google + "13548313?hl=en-GB", consulted },
  twoStep: { label: "Google two-step sign-in instructions", url: google + "185839?hl=en-GB", consulted },
  recovery: { label: "Google’s recovery options", url: google + "183723?hl=en-GB", consulted },
  apps: { label: "Google connected-app instructions", url: google + "13533235?hl=en-GB", consulted },
  sessions: { label: "Google device and session instructions", url: google + "3067630?hl=en-GB", consulted },
} satisfies Record<string, SourceLink>;

export type PracticeChoice = { id: string; label: string; result: string; source: SourceLink };

export const breachChoices: PracticeChoice[] = [
  {
    id: "password", label: "A password the owner still uses was exposed",
    result: "The example calls for replacing the exposed password on the affected account and any other account that reused it.",
    source: sources.breach,
  },
  {
    id: "contact", label: "The notice lists contact details only",
    result: "The example calls for checking unexpected messages through contact details found independently.",
    source: sources.breach,
  },
  {
    id: "unknown", label: "The notice or its details are unclear",
    result: "The next step in this example is to check the provider’s own notice and what it says was exposed.",
    source: sources.breach,
  },
  {
    id: "activity", label: "The owner also sees unfamiliar account activity",
    result: "The example calls for opening the account provider’s security and recovery help.",
    source: sources.breach,
  },
];

export const setupChoices: PracticeChoice[] = [
  {
    id: "manager", label: "Password manager",
    result: "See where the owner would set up a password manager and create a different password for each account.",
    source: sources.manager,
  },
  {
    id: "passkey", label: "Passkey",
    result: "See how a passkey works on a device the account owner uses and controls.",
    source: sources.passkey,
  },
  {
    id: "two-step", label: "Two-step sign-in",
    result: "See Google’s two-step sign-in options and which sign-in methods the owner could still use without their usual phone.",
    source: sources.twoStep,
  },
];

export const accessChoices: PracticeChoice[] = [
  {
    id: "apps", label: "Connected apps",
    result: "Look for why an app has access and which features depend on that access.",
    source: sources.apps,
  },
  {
    id: "sessions", label: "Devices and sessions",
    result: "Compare the example device and session entries with activity the account owner recognises.",
    source: sources.sessions,
  },
  {
    id: "recovery", label: "Recovery methods",
    result: "Check which recovery methods the owner could still use if their usual phone were unavailable.",
    source: sources.recovery,
  },
];
