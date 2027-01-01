import { help } from "./hints";
import { TELLS_CHECK, TELLS_CLUE, TELLS_REVEAL } from "./tells";
import { hmm, ok, type Message, type Route, type Step } from "./types";

/**
 * Spaced retrieval and return practice (Astra advice review round 5, finding 17).
 * - From session 3, each route retrieves a second, older skill before teaching.
 * - Sessions 7 to 10 get a maker check, like sessions 2 to 6.
 * - Session 7 B and C compare three inert results before the week-later case.
 * - With the full course on, sessions 1 to 9 point to a reserved case for a real seven-day return, on its own paper page (seven-day.ts).
 */

type Recall = { session: number; prompt: string; clue: string; answer: string; older?: string };

// The clue comes before the reveal; the answer is shown on request and in the adult key (Astra round 6, addendum 17).
const EARLIER: Record<number, Recall> = {
  3: { session: 1, prompt: "A message asks for money, a code or a password, and gives a deadline. What do you do?", clue: "Which number would you trust?",
    answer: "Don’t send money or share a password or code. Tell an adult you trust. Check using a number you already know, or ask the person if you’re already together. Don’t use the message’s link or number." },
  4: { session: 2, prompt: "A chatbot gives you a fact and names a book. What do you do before you use the fact?", clue: "Who wrote the book?",
    answer: "Find the page. Which words support the fact? Who wrote it and how do they know? Leave it out if you can’t check." },
  5: { session: 3, prompt: "A post gives a link as its proof. What do you do?", clue: "Where could you search for yourself?",
    answer: "Leave the link. Find the source yourself and look for the words that back the story." },
  6: { session: 4, prompt: "An AI app asks for something private. What do you do?", clue: "What could go in its place?",
    answer: "Leave it out, or use a blank. Never make up a birthday or age: ask your adult, or don’t use the tool." },
  7: { session: 5, prompt: "Before you use AI for schoolwork, what do you check?", clue: "Who sets the rule for this task?",
    answer: "Check what your teacher allows for this task and whether the tool is allowed for your age. Check any permission you need with your adult. Do your own work and say how you used the tool.",
    older: "For assessed work, ask which awarding body’s rules apply. Submit your own work. If AI is allowed, check what to keep and how to acknowledge it." },
  8: { session: 6, prompt: "A picture might have been changed. What do you do before you share it?", clue: "Where else could you look?",
    answer: "Hold it. Check somewhere else first, such as the original source. Still can’t tell? Don’t share it." },
  9: { session: 7, prompt: "A clip looks new. What do you check first?", clue: "Think about time and place.",
    answer: "When and where it first appeared. Look for the earliest copy and who posted it." },
  10: { session: 8, prompt: "What would you do if someone asked you to read out a sign-in code?", clue: "Who is the code meant for?",
    answer: "Keep it private. Don’t read it out or send it, even to someone you know. On a call? Hang up and follow the landline steps in Help now first. Check with the service or the person on a number you already have." },
};

export const RECALL_CLUE = "Try first, or pass.";

export function earlierRecall(session: number, routeId?: Route["id"]): Step | undefined {
  const e = EARLIER[session];
  if (!e) return undefined;
  return {
    kind: "say",
    title: "And before that",
    prompt: `From session ${e.session}: ${e.prompt} ${RECALL_CLUE}`,
    clue: `Need a clue? ${e.clue}`,
    example: [e.answer, ...(e.older && routeId === "hard-cases" ? [e.older] : [])],
  };
}

/** Sessions 7 to 10 open with unaided recall of the four warning signs. The reveal is on request (addendum 17). */
export function tellsRecall(): Step {
  return { kind: "say", title: "Warning signs", prompt: TELLS_CHECK, clue: TELLS_CLUE, example: [...TELLS_REVEAL] };
}

export const MAKER_LATE: Record<number, string> = {
  7: "Maker check: on a pretend notice, cover the date. Show your partner what changes. Put it back and say where you’d look for the first copy.",
  8: "Maker check: on a pretend text, change the sender to a new number. Show your partner what changes. Put it back and say which number you’d use instead.",
  9: "Maker check: on a pretend message from a saved contact, change one detail so it no longer fits your plan. Which detail changed our plan? Show how you’d check it. Put it back.",
  10: "Maker check: one pretend club notice has lost its date. The other has lost its colour. Which change could send us there on the wrong day? Show your grown-up where you’d check. You can point, say it, write or pass.",
};

export const COMPARE_LEAD = "Read the post first. Then point to the result that repeats the claim.";
export const COMPARE_SOURCE = "Which result is from the people who run it? Choose it and point to the words that are different from the post.";

const POOL_POST = { from: "Shared post", text: "The town pool closes for good on Friday! Share!" };
const POOL: Message[] = [
  { from: "Local chat page · reposted Tuesday", text: "Pool closing for good Friday!! Share!!" },
  { from: "Town pool operator · council leisure service · updated Monday", text: "The pool closes on Friday for two weeks of repairs. It reopens on the 20th." },
  { from: "Swim club newsletter · last month", text: "Training moves to Saturday mornings from next term." },
];
const FEST_POST = { from: "Screenshot in a group chat", text: "Festival cancelled. Refunds today only!" };
const FEST: Message[] = [
  { from: "Fan forum · 10am today", text: "Heard the whole festival is off, refunds today only!" },
  { from: "Local paper · last year", text: "Festival cancelled because of storms. Refunds issued." },
  { from: "Festival organiser’s own site · updated 9am today", text: "Saturday is going ahead. Only the late-night stage is cancelled. Ticket holders for that stage will be emailed about refunds." },
];

// Three steps: spot the repeat, find who runs it, then a changed fact from the same source (Astra round 6, addendum 1).
const COMPARE: Partial<Record<Route["id"], Step[]>> = {
  alongside: [
    {
      kind: "choice", ...help.source, title: "Three results", lead: COMPARE_LEAD, message: POOL_POST, cards: POOL,
      options: [
        hmm("The operator’s update", "That one gives different details. Which result repeats the post’s claim?",
          ["The update says something new.", "Find the result that repeats the post’s claim."]),
        ok("The local chat page", "Yes. It repeats the claim. That gives us no independent confirmation. Next, who runs the pool?",
          ["You’ve found the same claim again. That doesn’t confirm it.", "Look for whoever runs the pool."]),
        hmm("The swim club newsletter", "It’s older and about training. Which result repeats the post’s claim?",
          ["The newsletter talks about something else.", "Find the result that repeats the post’s claim."]),
      ],
    },
    {
      kind: "choice", ...help.source, title: "Who runs the pool?", lead: COMPARE_SOURCE, message: POOL_POST, cards: POOL,
      options: [
        ok("The operator’s update", "Yes. The operator says the pool reopens on the 20th. The post says it closes for good. Pass on the operator’s version, or nothing.",
          ["You can tell friends the real dates.", "You don’t pass on the post’s “for good”."]),
        hmm("The local chat page", "That one repeats the post. Who runs the pool?",
          ["The same claim appears again.", "Look for the pool operator’s own update."]),
        hmm("The swim club newsletter", "The club uses the pool but doesn’t run it. Which result is from the operator?",
          ["The newsletter is about training.", "Find the operator’s update."]),
      ],
    },
    {
      kind: "choice", ...help.source, title: "The update changes", lead: "Same operator, a new update. What do you tell friends now?",
      cards: [{ from: "Town pool operator · council leisure service · updated today", text: "Repairs are taking longer. The pool now reopens on the 27th." }],
      options: [
        hmm("Keep saying the 20th because you checked already", "You did check, but the operator has updated it. Which date does its latest update give?",
          ["Friends turn up to a closed pool.", "Read the newest update."]),
        ok("Tell friends the 27th, from the operator", "Yes. Same source, newer update. Say where the date comes from, so friends can check it too.",
          ["Friends get the new date.", "They know where to look if it changes again."]),
        hmm("Share the first post now, since the pool is closed longer", "The pool still isn’t closing for good. What does the operator say now?",
          ["The wrong claim spreads again.", "Pass on the operator’s date instead."]),
      ],
    },
  ],
  "hard-cases": [
    {
      kind: "choice", ...help.source, title: "Three results", lead: COMPARE_LEAD, message: FEST_POST, cards: FEST,
      options: [
        ok("The fan forum", "Yes. It repeats the claim. That gives us no independent confirmation. Next, who runs the festival?",
          ["You’ve found the same claim again. That doesn’t confirm it.", "Look for the organiser’s own update."]),
        hmm("The organiser’s own site", "That one gives different details. Which result repeats the screenshot’s claim?",
          ["The site says something new.", "Find the result that copies the claim."]),
        hmm("The local paper", "That story is from last year. Which result repeats today’s claim?",
          ["The story is about another year.", "Find the result that copies the claim."]),
      ],
    },
    {
      kind: "choice", ...help.source, title: "Who runs the festival?", lead: COMPARE_SOURCE, message: FEST_POST, cards: FEST,
      options: [
        ok("The organiser’s own site", "Yes. The organiser says only the late-night stage is cancelled. Tell someone with a Saturday ticket that Saturday goes ahead, and point them to the organiser’s page. Late-night stage tickets are the exception.",
          ["People going to the other Saturday shows keep their plans for now.", "The “refunds today only” rumour stops with you."]),
        hmm("The fan forum", "It repeats the post. Who runs the festival?",
          ["The rumour appears again.", "Look for the organiser’s own page."]),
        hmm("The local paper", "Check the date. Which result is today’s update from the organiser?",
          ["The story is about last year.", "Find today’s update."]),
      ],
    },
    {
      kind: "choice", ...help.source, title: "The update changes", lead: "It’s 2pm. Read the new notice. What has changed?",
      cards: [{ from: "Festival organiser’s own site · updated 2pm today", text: "Because of high winds, all Saturday shows are now cancelled. Ticket holders will be emailed about refunds." }],
      options: [
        hmm("Keep saying Saturday goes ahead, because you checked this morning", "That was right this morning. What does the organiser say now?",
          ["Friends travel to a cancelled show.", "Read the newest update."]),
        ok("Tell friends Saturday is off and ticket holders get an email about refunds", "Yes. Same source, newer update. The notice doesn’t say who pays, how or by when. Use your original booking details to check with the official seller. Leave unexpected refund links alone.",
          ["Friends stay home.", "They check refunds through their own booking."]),
        hmm("Share the screenshot now, since it turned out right", "The screenshot said refunds today only. The notice gives no deadline. What does the notice actually say about refunds?",
          ["The unconfirmed refund deadline spreads again.", "Point friends to the organiser’s notice instead."]),
      ],
    },
  ],
};

export const SEVEN_DAY_END = "In about seven days, try the “Seven days later” question together. You can print it now from the paper version and keep it face down until then. It’s a different practice case. We don’t save your practice answers. Keeping track of the course is optional. If you choose it, this browser remembers which sessions are finished and the day. Anyone using this browser may see that. You can remove it on the course page.";
export const SEVEN_DAY_INTRO = "Keep this page aside. Open it together in about seven days. It’s a new case. Don’t look back at the session first. Read it aloud or silently. The youngest player can point, answer or pass. Keep your answers private. You don’t need to send them anywhere.";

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
    const recall = [earlierRecall(session, route.id), session >= 7 ? tellsRecall() : undefined].filter((x): x is Step => !!x);
    if (recall.length) {
      const first = steps.findIndex((s) => s.kind === "say");
      if (first >= 0) steps.splice(first + 1, 0, ...recall);
    }
    const compare = session === 7 ? COMPARE[route.id] : undefined;
    if (compare) {
      const later = steps.findIndex((s) => s.title === "A week later");
      if (later >= 0) steps.splice(later, 0, ...compare);
    }
    const add = [MAKER_LATE[session], sevenDayEnabled() && session >= 1 && session <= 9 ? SEVEN_DAY_END : undefined].filter((x): x is string => !!x);
    steps = withEnd(steps, add);
    return { ...route, steps };
  });
}
