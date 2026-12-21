import type { Route, Step } from "./types";

/**
 * Two sittings for every route, on by default (Ben's decision, 21 Dec 2026: each sitting stays near the time targets and
 * no practice is cut). COURSE_TWO_PART=0 turns it off.
 * One pause step in the middle, and a one-question recap when the family comes back. The recap reads from the page only:
 * nothing is stored, not even a note that the first half was done. If the family comes back later the same day or a few
 * days on, they simply start the second half with the recap.
 */
export const PAUSE_TITLE = "Good place to stop for today";
export const PAUSE_PAPER_TITLE = "Break here";
export const RECAP_TITLE = "Welcome back";

export const BREAK_NOTE = "Two sittings. There’s a break halfway. You can stop sooner.";

export const FIRST_ROUTINE = "Pause, and check another way: a trusted number you already have, or face to face.";

export function twoPartEnabled() {
  return process.env.COURSE_TWO_PART !== "0";
}

function pause(): Step {
  return {
    kind: "read",
    title: PAUSE_TITLE,
    paperTitle: PAUSE_PAPER_TITLE,
    body: [
      "You can stop here and finish later today or another day. We don’t save your practice answers, so there is nothing to lose.",
      "When you come back, the second half starts with one question about the first half.",
    ],
  };
}

function recap(routine: string): Step {
  return {
    kind: "say",
    title: RECAP_TITLE,
    prompt: "One question before we carry on. Say, point to or write the rule from the first half, in your own words. One go is enough.",
    example: [`Example: “${routine}”`],
  };
}

/** Splits the middle of a route at a point that never separates a decision from its contact check. */
function split(steps: Step[]): number {
  let at = Math.ceil(steps.length / 2);
  while (at < steps.length - 1 && (steps[at].title === "Finish the check" || steps[at].kind === "contacts" || steps[at].kind === "end")) at++;
  return Math.min(at, steps.length - 1);
}

export function twoPartRoutes(routes: readonly Route[], routine: string): readonly Route[] {
  if (!twoPartEnabled()) return routes;
  return routes.map((route) => {
    if (route.steps.some((s) => s.title === PAUSE_TITLE)) return route;
    const at = split(route.steps);
    return {
      ...route,
      how: `${route.how} ${BREAK_NOTE}`,
      recapIndex: at + 1,
      steps: [...route.steps.slice(0, at), pause(), recap(routine), ...route.steps.slice(at)],
    };
  });
}
