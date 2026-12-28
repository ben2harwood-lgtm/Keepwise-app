/**
 * Fold hints on the household page (approval group "household-page", owner KW-352/household-page). Kept apart from the
 * card that shows them, so the register row's source stays put when a card changes or goes: the yearly re-check card
 * (components/recheck/YearlyRecheckCard.tsx) shows DUE_NOW today, and This week's link to the family check-in shows it
 * too (checkInHint in lib/household/today.ts, shown by components/household/MapHome.tsx), which stays when PR 416
 * removes that card. Words only: member client pages import this file.
 */
export const DUE_NOW = "Due now.";

/**
 * Keep a copy, folded (22 Dec launch review): plain words for what a download holds, in place of "fictional branch
 * choices" and the stored names of saved parts ("household marks"). CLM-3979 and CLM-3980.
 */
export const COPY_HOLDS = "A download includes your first-phone answers, dated set-up ticks, completed lessons, tool choices and the openings you picked in Practise a conversation.";
/** Each saved part a download can also hold, by the name a parent knows it by. A part with no name here is listed as before. */
export const COPY_PARTS: Readonly<Record<string, string>> = {
  "household-map": "your household map",
  "household-marks": "the steps you’ve marked done on it",
};
export const COPY_ALSO = "The download also includes your household map and the steps you’ve marked done on it.";
/**
 * Saved sheets and practice (23 Dec launch review): plain words in place of "fictional openings" and "Match source
 * consultations to your saved first-phone choices". CLM-3984 to CLM-3986.
 */
export const PRACTICE_NONE = "You haven’t saved any practice conversations yet.";
export const PRACTICE_SAVED = "The conversation openings you picked are saved in this browser for next time.";
export const UPDATES_LINK = "Read the family updates";
/** Before any other saved part, listed by its stored name. */
export const COPY_OTHERS = "saved choices for ";
