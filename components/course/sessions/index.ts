import { withInteractions } from "./interactions";
import { withReturns } from "../returns";
import type { Route } from "../types";
import { ROUTES as S2 } from "./session-02";
import { ROUTES as S3 } from "./session-03";
import { ROUTES as S4 } from "./session-04";
import { ROUTES as S5 } from "./session-05";
import { ROUTES as S6 } from "./session-06";
import { ROUTES as S7 } from "./session-07";
import { ROUTES as S8 } from "./session-08";
import { ROUTES as S9 } from "./session-09";
import { ROUTES as S10 } from "./session-10";

/**
 * Step data for the playable sessions after the free sample (Team 8). Server-only: pages pass one session's routes
 * to the player as props, so a page never ships the other sessions' data.
 */
export const SESSION_ROUTES: Readonly<Record<string, { routes: readonly Route[]; routine: string }>> = {
  "ai-writes-it-doesnt-know": { routes: withReturns(2, withInteractions(2, S2)), routine: "Find it before you use it." },
  "a-source-can-exist": { routes: withReturns(3, withInteractions(3, S3)), routine: "If a post gives me a link, I leave it alone. My grown-up and I find the source ourselves and look for the words that back the story." },
  "what-never-goes-in": { routes: withReturns(4, withInteractions(4, S4)), routine: "Our never-goes-in list, in our own words, by the screen." },
  "ai-and-schoolwork": { routes: withReturns(5, withInteractions(5, S5)), routine: "The school's AI rule in our own words, and the explain-it-back test." },
  "real-changed-or-cant-tell-yet": { routes: withReturns(6, withInteractions(6, S6)), routine: "Hold it, then check somewhere else." },
  "who-posted-it-first": { routes: withReturns(7, withInteractions(7, S7)), routine: "Trace it back before sharing it on." },
  "the-code-on-your-phone": { routes: withReturns(8, withInteractions(8, S8)), routine: "Never act on a link or number the message gave you." },
  "when-you-cant-tell": { routes: withReturns(9, withInteractions(9, S9)), routine: "When we can't tell, we ask someone we trust, on a channel we already have." },
  "our-family-plan": { routes: withReturns(10, S10), routine: "Our updated Family AI & Trust Pact, with a date to look at it again." },
};
