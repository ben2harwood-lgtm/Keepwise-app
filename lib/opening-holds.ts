import { codeWordFixesHeld } from "./free-tools/code-word-fixes";
import { homeAbuseHelpHeld } from "./safety/home-abuse-help";
import { helpPagesHeld } from "./safety/help-pages-held";
import { helpPageLinesHeld } from "./safety/help-page-lines";
import { LINE_FIXES } from "./safety/line-fixes";
import { missingChildHelpHeld } from "./safety/missing-child-help";
import { pictureHelpHeld } from "./safety/picture-help";
import { watchedDeviceHeld } from "./safety/watched-device";

/**
 * A page never opens with old words while its correction is switched off. A hold keeps a page's old words on show until the
 * corrected ones are approved, which is right while the site is closed and wrong once it opens. So keepwise.uk stays on
 * "opening soon", whatever KEEPWISE_HOLDING says, while any hold below is on (lib/holding.ts). Until then /code-word is behind
 * that page too: the home page and many guides link to it, so the site can't open around it.
 * tests/opening-holds.test.ts fails when a new hold is added anywhere and isn't sorted here.
 */
export const CORRECTION_HOLDS = {
  "/code-word: corrected words": codeWordFixesHeld,
  "/emergency and /first-hour: corrected lines": helpPageLinesHeld,
  "/emergency: a missing child": missingChildHelpHeld,
  "/emergency: a child's picture, and bullying": pictureHelpHeld,
  "/topics/online-harms: the line about evidence": () => LINE_FIXES.ONLINE_HARMS.held,
  "/emergency, /first-hour and /topics/online-harms: the rebuilt help": helpPagesHeld,
  "beside sensitive help: a checked device": watchedDeviceHeld,
} as const;

/** Holds that leave no old words on show: the new part is simply missing until it opens. It must be on at launch too. */
export const NEW_PART_HOLDS = { "/emergency: help with abuse at home": homeAbuseHelpHeld } as const;

/** Off at launch by decision. Sharing between adults opens later; its quick-exit lines (QUICK_EXIT_LINE) show only there. */
export const AFTER_LAUNCH = ["sharingHeld"] as const;

/**
 * Dashboard groups (lib/household/approval.mjs) that open later, from the feature list Ben settled on 22 December: growing up,
 * the school card and spending rules, spot the fake, shared rules for two homes, and sharing. Every other group opens at launch.
 */
export const GROUPS_AFTER_LAUNCH = ["w3-birthday", "w3-school", "w3-look-closer", "w3-two-homes", "two-homes-safety", "sharing-details"] as const;

/** Which corrections still wait. The site can't open until there are none. */
export const correctionsHeld = (): string[] => Object.entries(CORRECTION_HOLDS).filter(([, held]) => held()).map(([what]) => what);

/** /code-word stays behind the "opening soon" page until its corrected words are on. */
export const codeWordWaits = (path: string): boolean => (path === "/code-word" || path.startsWith("/code-word/")) && codeWordFixesHeld();

/** Everything the one full launch still waits for in code (scripts/release-ready.mjs). */
export const launchHolds = (): string[] => [...correctionsHeld(), ...Object.entries(NEW_PART_HOLDS).filter(([, held]) => held()).map(([what]) => what)];
