/**
 * Corrections to single safety lines that are already on the site. Draft and sources:
 * emergency-pages/practice-fixes/draft-2026-12-25.md.
 *
 * HELD, one by one. The page keeps its old line until the outside check is clean and Ben has signed the new one.
 * The change that sets a line's `held` to false records its approval too; tests/safety/line-fixes.test.tsx fails otherwise.
 */
export const LINE_FIXES = {
  /** /topics/online-harms. The old line says "keep the evidence" beside fake images, which could mean saving one. */
  ONLINE_HARMS: {
    held: true as boolean,
    text: "AI has added new forms of old harms, such as fake images of real people. The first steps stay the same: write down what happened, and get help from a trusted adult and the official services. Never screenshot, save or forward a nude or sexual image or video of anyone under 18, even as evidence.",
  },
  /** /first-hour, "A phone is lost or stolen". The old steps never mention the bank. */
  STOLEN_PHONE_BANK: {
    held: true as boolean,
    text: "If it was stolen, or someone could get into it, call your bank on the number on your card or statement to freeze the cards and banking on the phone.",
  },
} as const;

/** The sharing page's support panel, in the browser. Apart from the lines above, so they aren't sent with it. */
export const QUICK_EXIT_LINE = {
  held: true as boolean,
  text: "The Quick exit button at the top of this page leaves this page at once, but it doesn’t clear your browser history or call log.",
} as const;

/**
 * The first 999 line on /first-hour, in its easy-read version, in the relative's view and in Something's happened. The words
 * /first-hour has shown since 17 December were never signed (CLM-390-001; item 34a on Ben's page). Until he signs them,
 * all four use the line he signed for /emergency on 22 December (CLM-421-001), word for word.
 */
export const URGENT_LINE = {
  held: true as boolean,
  text: "If someone is in danger, or a crime is happening right now, call 999.",
  signed: "If anyone is in immediate danger or someone is threatening violence, call 999 now.",
} as const;

export const urgentLine = () => (URGENT_LINE.held ? URGENT_LINE.signed : URGENT_LINE.text);
