/**
 * Help for a parent who can't find or reach their child, for /emergency.
 * Draft and sources: emergency-pages/practice-fixes/draft-2026-12-25.md.
 *
 * HELD. This is emergency wording: it shows nowhere until the outside check is clean and Ben has signed every line.
 * The change that sets this to false records those approvals too; tests/safety/missing-child-help.test.tsx fails otherwise.
 */
export const missingChildHelpHeld = (): boolean => true;

export const MISSING_CHILD_HELP = {
  TITLE: "You think your child is missing",
  EMERGENCY: "Call 999 now if they're a young child, may be in danger, might hurt themselves, could easily come to harm, or may be with someone they only know online. If you're not sure whether they're in danger, call 999.",
  YOUNG: "For a young child, call 999 first. Then check small spaces nearby.",
  OTHERWISE: "If you're sure none of that applies, quickly try calling your child, check messages, and contact friends and family. If they're still missing, call the police on 101 now. Don't wait until you've finished searching. If you become worried that they're in danger, call 999 straight away.",
  NO_WAIT: "You don't have to wait 24 hours to report a child missing.",
} as const;

/** Every line that needs a recorded approval before the hold comes off, as it reads on the page. */
export const MISSING_CHILD_HELP_LINES: readonly string[] = Object.values(MISSING_CHILD_HELP);
