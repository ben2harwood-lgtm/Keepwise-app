/**
 * Help for a parent who can't find or reach their child, for /emergency.
 * Draft and sources: emergency-pages/practice-fixes/draft-2026-12-25.md.
 *
 * HELD. This is emergency wording: it shows nowhere until the outside check is clean and Ben has signed every line.
 * The change that sets this to false records those approvals too; tests/safety/missing-child-help.test.tsx fails otherwise.
 */
export const missingChildHelpHeld = (): boolean => true;

export const MISSING_CHILD_HELP = {
  TITLE: "You can't find or reach your child",
  EMERGENCY: "Call 999 now if they're a young child, may be in danger, might hurt themselves, could easily come to harm, or may be with someone they only know online. If you're not sure, call 999.",
  OTHERWISE: "If you're sure none of that applies, quickly check your home, your messages, their friends and family, and where they were last seen. Small children can hide in small spaces. If you still can't find them, call 999. Tell the police what you've checked.",
  NO_WAIT: "You don't have to wait 24 hours to report a child missing.",
} as const;

/** Every line that needs a recorded approval before the hold comes off, as it reads on the page. */
export const MISSING_CHILD_HELP_LINES: readonly string[] = Object.values(MISSING_CHILD_HELP);
