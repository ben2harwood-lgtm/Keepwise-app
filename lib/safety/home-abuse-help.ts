/**
 * Help for abuse at home, for /emergency. Draft: emergency-pages/abuse-at-home/draft-2026-12-22.md.
 *
 * HELD. This is emergency wording: it shows nowhere until the outside check is clean and Ben has signed every line.
 * The change that sets this to false records those approvals too; tests/safety/home-abuse-help.test.tsx fails otherwise.
 */
export const homeAbuseHelpHeld = (): boolean => true;

export const HOME_ABUSE_HELP = {
  TITLE: "Afraid of someone at home?",
  LEAVE: "Leave this page now",
  DANGER: { lead: "If you're in danger, call 999 now.", rest: "Speak if you can, even in a whisper." },
  SILENT: "If you can't speak, cough or tap the phone. On a mobile, press 55 if you're asked to, or the call may be ended. On a landline, stay on the line. 55 only works on a mobile.",
  ADDRESS: "Pressing 55 doesn't tell the police where you are, so give your address if you can.",
  ANY_TIME: "For free help at any time of day:",
  ENGLAND: "England, for women: 0808 2000 247",
  SCOTLAND: "Scotland: 0800 027 1234",
  WALES: "Wales: 0808 80 10 800",
  NI: "Northern Ireland: 0808 802 1414",
  MEN: "Men can call the Men's Advice Line on 0808 801 0327, 10am to 5pm, Monday to Friday.",
  UNDER_18: "If you're under 18, call Childline free, any time, on 0800 1111.",
  TRACES: "This page stays in your browser history, and calls can show in your phone's call log. If someone checks your phone, use one they can't see, if you can.",
} as const;

/** Every line that needs a recorded approval before the hold comes off, as it reads on the page. */
export const HOME_ABUSE_HELP_LINES: readonly string[] = Object.values(HOME_ABUSE_HELP).map((line) =>
  typeof line === "string" ? line : `${line.lead} ${line.rest}`);
