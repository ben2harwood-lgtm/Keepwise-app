/**
 * The order of /emergency. Draft for Ben: emergency-pages/new-order-26-dec/. He asked on 26 December 2026 for the situation
 * links at the top, above the blackmail card, with every word the same.
 *
 * HELD. The page keeps its present order until he has signed the new one.
 */
export const EMERGENCY_ORDER = {
  /** Moves the situation links above the blackmail card. No word changes. */
  linksFirst: { held: true as boolean },
  /**
   * Works only with linksFirst. Once the links come first, someone being blackmailed meets a list that doesn't name it, under
   * a title that starts "Something else?". This adds a link in the blackmail card's own title and shortens the list's title.
   */
  blackmailLink: { held: true as boolean, title: "Find your situation", label: "Sextortion or blackmail in progress" },
} as const;
