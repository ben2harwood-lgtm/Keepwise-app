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

export const BREAK_NOTE = "Two sittings, with a break halfway. You can stop after any step.";

export const FIRST_ROUTINE = "Pause, and check another way: a trusted number you already have, or ask them when you next see them anyway. Don’t arrange a meeting because of the message.";

export function twoPartEnabled() {
  return process.env.COURSE_TWO_PART !== "0";
}

function pause(): Step {
  return {
    kind: "read",
    title: PAUSE_TITLE,
    paperTitle: PAUSE_PAPER_TITLE,
    body: [
      "You can stop here and finish later today or another day. On screen, open this session. Find the same age route and select Start part two underneath it, without pressing the route name. On paper, carry on from this page. We don’t keep your practice answers, and you don’t need them to carry on. A shared device may show that you visited this page.",
      "When you come back, the second half starts with one question about the first half.",
    ],
  };
}

/**
 * Asks about the first half itself, never the session's end-of-session artefact, so the example is true on every
 * route (Claude review round 8, D3).
 */
function recap(): Step {
  return {
    kind: "say",
    title: RECAP_TITLE,
    prompt: "One question before we carry on. Say, point to or write one check you made in the first half, in your own words. One go is enough.",
    example: ["Example: name a message or post from the first half, what it said, and how you checked it."],
  };
}

/** Splits the middle of a route at a point that never separates a decision from its contact check. */
function split(steps: Step[]): number {
  let at = Math.ceil(steps.length / 2);
  // Never separate a decision from its contact check, or from a say step that explains it (round 8, D2).
  const joined = (i: number) => steps[i].title === "Finish the check" || steps[i].kind === "contacts" || steps[i].kind === "end"
    || (steps[i].kind === "say" && steps[i - 1]?.kind === "choice");
  while (at < steps.length - 1 && joined(at)) at++;
  return Math.min(at, steps.length - 1);
}

/** One description per route: drop any older sitting or stop phrase, then add the break note once (round 8, D1). */
function withBreak(how: string): string {
  const clean = how.replace(/\s*You can stop after any step\./g, "").trim();
  return `${clean}${/[.!?]$/.test(clean) ? "" : "."} ${BREAK_NOTE}`;
}

// The routine argument is kept for callers; the recap no longer quotes it.
export function twoPartRoutes(routes: readonly Route[], _routine?: string): readonly Route[] {
  if (!twoPartEnabled()) return routes;
  return routes.map((route) => {
    if (route.steps.some((s) => s.title === PAUSE_TITLE)) return route;
    const at = split(route.steps);
    return {
      ...route,
      how: withBreak(route.how),
      recapIndex: at + 1,
      steps: [...route.steps.slice(0, at), pause(), recap(), ...route.steps.slice(at)],
    };
  });
}
