import { help } from "./hints";
import { hmm, ok, type Route, type Step } from "./types";

/**
 * Spaced retrieval and return practice (Astra advice review round 5, finding 17).
 * - From session 3, each route retrieves a second, older skill before teaching.
 * - Sessions 7 to 10 get a maker check, like sessions 2 to 6.
 * - Session 7 B and C compare three inert results before the week-later case.
 * - With the full course on, sessions 2 to 9 point to a different case for a real seven-day return, on paper, with nothing saved.
 */

const EARLIER: Record<number, { session: number; prompt: string; example: string }> = {
  3: { session: 1, prompt: "A message asks for money, a code or a password, and gives a deadline. What do we do?", example: "We leave it and check on a number we already have." },
  4: { session: 2, prompt: "A chatbot gives us a fact and names a book. What do we do before we use the fact?", example: "We find it somewhere we trust first." },
  5: { session: 3, prompt: "A post gives us a link as its proof. What do we do?", example: "We leave the link, find the source ourselves and look for the words." },
  6: { session: 4, prompt: "An AI app asks for something private. What do we do?", example: "We leave it out, or use a blank or a made-up detail." },
  7: { session: 5, prompt: "Before we use AI for schoolwork, what do we check?", example: "What the teacher allows for this exact task." },
  8: { session: 6, prompt: "A picture might have been changed. What do we do before we share it?", example: "We hold it and check somewhere else." },
  9: { session: 7, prompt: "A clip looks new. What do we check first?", example: "When and where it first appeared." },
};

export const RECALL_CLUE = "Adult: if they can’t remember, give the first word as a clue, then move on. You can point, write, say it or pass.";

export function earlierRecall(session: number): Step | undefined {
  const e = EARLIER[session];
  if (!e) return undefined;
  return {
    kind: "say",
    title: "And before that",
    prompt: `From session ${e.session}: ${e.prompt}`,
    example: [`Example: “${e.example}”`, RECALL_CLUE],
  };
}

export const MAKER_LATE: Record<number, string> = {
  7: "Maker check: on a pretend notice, cover the date. Show your partner what changes. Put it back and say where you’d look for the first copy.",
  8: "Maker check: on a pretend text, change the sender to a new number. Show your partner what changes. Put it back and say which number you’d use instead.",
  9: "Maker check: on a pretend message from a saved contact, change one detail so it no longer fits your plan. Show your partner what changes. Put it back.",
  10: "Maker check: on a pretend notice, cover the date. Show your adult what changes. Put it back.",
};

export const COMPARE_LEAD = "Leave the post. Which result repeats it? Which holds the original? Point to the line that changes your decision.";

const COMPARE: Partial<Record<Route["id"], Step>> = {
  alongside: {
    kind: "choice",
    ...help.source,
    title: "Three results",
    lead: COMPARE_LEAD,
    message: { from: "Shared post", text: "The town pool closes for good on Friday! Share!" },
    cards: [
      { from: "Local chat page · reposted Tuesday", text: "Pool closing for good Friday!! Share!!" },
      { from: "Council leisure page · updated Monday", text: "The pool closes on Friday for two weeks of repairs. It reopens on the 20th." },
      { from: "Swim club newsletter · last month", text: "Training moves to Saturday mornings from next term." },
    ],
    options: [
      hmm("The local chat page", "That one repeats the post. Who runs the pool?",
        ["The same words appear again.", "Look for the pool’s own notice."]),
      ok("The council leisure page", "Yes. It’s the original notice, dated Monday. “It reopens on the 20th” changes the decision. The chat page only repeats the post.",
        ["The notice gives the real dates.", "You can tell friends what it says."]),
      hmm("The swim club newsletter", "It’s older and about training. Which result is about Friday?",
        ["The newsletter talks about something else.", "Find the result about Friday."]),
    ],
  },
  "hard-cases": {
    kind: "choice",
    ...help.source,
    title: "Three results",
    lead: COMPARE_LEAD,
    message: { from: "Screenshot in a group chat", text: "Festival cancelled. Refunds today only!" },
    cards: [
      { from: "Fan forum · 10am today", text: "Heard the whole festival is off, refunds today only!" },
      { from: "Local paper · last year", text: "Festival cancelled because of storms. Refunds issued." },
      { from: "Festival’s own site · updated 9am today", text: "Saturday is going ahead. Only the late-night stage is cancelled. Ticket holders for that stage will be emailed about refunds." },
    ],
    options: [
      ok("The festival’s own site", "Yes. It’s the organiser’s update from this morning. “Saturday is going ahead” changes the decision. The forum repeats the rumour, and the paper story is from last year.",
        ["The organiser’s page settles it.", "You can share what it says, or nothing."]),
      hmm("The fan forum", "It repeats the post. Who runs the festival?",
        ["The rumour appears again.", "Look for the organiser’s own page."]),
      hmm("The local paper", "Check the date. Which result is from today?",
        ["The story is about last year.", "Find today’s update."]),
    ],
  },
};

export const SEVEN_DAY_END = "In about seven days, use a “Seven days later” card from the paper version. It’s a new case. Nothing is saved.";
export const SEVEN_DAY_INTRO = "Use one of these in about seven days, not today. Each is a new case. Don’t look back at today’s answers first. Read it aloud or silently. The youngest player can point, answer or pass. Nothing is saved.";
export const SEVEN_DAY_KEY = "What changed: a new case, a week later, on paper. Note whether they paused, checked another way, or went ahead when the message was genuine. Then read the feedback.";

export function sevenDayEnabled() {
  return process.env.NEXT_PUBLIC_COURSE_FULL === "1";
}

function withEnd(steps: Step[], add: string[]): Step[] {
  if (!add.length) return steps;
  return steps.map((s) => {
    if (s.kind !== "end") return s;
    const at = s.body.findIndex((line) => line.startsWith("Mission"));
    const body = [...s.body];
    body.splice(at < 0 ? body.length : at, 0, ...add);
    return { ...s, body };
  });
}

export function withReturns(session: number, routes: readonly Route[]): Route[] {
  return routes.map((route) => {
    let steps = [...route.steps];
    const recall = earlierRecall(session);
    if (recall) {
      const first = steps.findIndex((s) => s.kind === "say");
      if (first >= 0) steps.splice(first + 1, 0, recall);
    }
    const compare = session === 7 ? COMPARE[route.id] : undefined;
    if (compare) {
      const later = steps.findIndex((s) => s.title === "A week later");
      if (later >= 0) steps.splice(later, 0, compare);
    }
    const add = [MAKER_LATE[session], sevenDayEnabled() && session >= 2 && session <= 9 ? SEVEN_DAY_END : undefined].filter((x): x is string => !!x);
    steps = withEnd(steps, add);
    return { ...route, steps };
  });
}
