import { codeWordFixesHeld } from "./free-tools/code-word-fixes";
import { homeAbuseHelpHeld } from "./safety/home-abuse-help";
import { HOLDING_PRIVACY } from "./holding-privacy";
import { helpPagesHeld } from "./safety/help-pages-held";
import { helpPageLinesHeld } from "./safety/help-page-lines";
import { LINE_FIXES, QUICK_EXIT_LINE } from "./safety/line-fixes";
import { missingChildHelpHeld } from "./safety/missing-child-help";
import { pictureHelpHeld } from "./safety/picture-help";
import { watchedDeviceHeld } from "./safety/watched-device";
import { sharingHeld } from "./sync/held";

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
  // The rebuilt help takes this line's place, so once that is on nothing waits for it.
  "/topics/online-harms: the line about evidence": () => helpPagesHeld() && LINE_FIXES.ONLINE_HARMS.held,
  "/library/household/sharing: support and quick exit": () => !sharingHeld() && QUICK_EXIT_LINE.held,
  "/emergency, /first-hour and /topics/online-harms: the rebuilt help": helpPagesHeld,
  "beside sensitive help: a checked device": watchedDeviceHeld,
} as const;

/** Holds that leave no old words on show: the new part is simply missing until it opens. It must be on at launch too. */
export const NEW_PART_HOLDS = { "/emergency: help with abuse at home": homeAbuseHelpHeld,
  "“opening soon”: its privacy line": () => HOLDING_PRIVACY.held } as const;

/**
 * What opens after the January launch, so it holds nothing up. Ben, 29 December 2026, on when to open household sharing: "Launch first, sharing soon
 * after". While sharing is off its screens aren't shown, so their help and quick exit wait with it. Both are launch holds again the moment it opens.
 */
export const AFTER_LAUNCH_HOLDS = { "sharing a household plan": sharingHeld } as const;

/** Which corrections still wait. The site can't open until there are none. */
export const correctionsHeld = (): string[] => Object.entries(CORRECTION_HOLDS).filter(([, held]) => held()).map(([what]) => what);

/** /code-word stays behind the "opening soon" page until its corrected words are on. */
export const codeWordWaits = (path: string): boolean => (path === "/code-word" || path.startsWith("/code-word/")) && codeWordFixesHeld();

/**
 * /emergency and /first-hour stay open while the site is closed, so until every one of these is off, and while only some are,
 * both show the "opening soon" page with the 999 line instead (lib/holding.ts), never old or half-corrected advice.
 */
export const helpWaits = (path: string): boolean => /^\/(?:emergency|first-hour)(?:\/|$)/.test(path)
  && [helpPagesHeld, helpPageLinesHeld, missingChildHelpHeld, pictureHelpHeld, watchedDeviceHeld].some((held) => held());

/** Everything the one full launch still waits for in code (scripts/release-ready.mjs). */
export const launchHolds = (): string[] => [...correctionsHeld(), ...Object.entries(NEW_PART_HOLDS).filter(([, held]) => held()).map(([what]) => what)];
