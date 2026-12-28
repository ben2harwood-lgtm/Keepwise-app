import type { Problem } from "./key";
import { WORSE } from "./words-shared";

/** New wording for the opening version (switches.ts), not yet read by Ben. It takes the place of lines that talk about keeping a record or a day we worked out. */
export const OPENING = {
  onePlan: "This plan is for one person and one problem. For anyone or anything else, clear it and start again. Write down or print what you need first.",
  otherPerson: "Is this for a different person? A plan for them starts blank, so this one is cleared, including anything half-typed. Write down or print what you need first.",
  newPlan: "Clear this and start their plan",
  samePerson: "It's the same person. I chose the wrong answer before",
  cancel: "Go back without changing anything",
  stillOpen: "What you typed for another problem is still open on this page. Clear it before you hand this device to someone else.",
  backTo: "Go back to it",
  otherProblem: "Starting this clears what you typed for the other problem. Write down or print what you need from it first.",
  newProblem: "Clear it and start this one",
  removal: "Check in about three days. That isn't a promise that it will be down.",
  payment: "Different payments have different rules, so this shows the ones for yours.",
  sooner: "For a bank transfer, the rules may mean it has to be sooner. Step 5 explains.",
} as const;

const later = "Before you leave this page, print it or write down your dates and reference numbers, because nothing here is kept. The last step says what to look at in a week and in 30 days. You can reopen any step if something changes.";
const finished = { title: "That's everything for now", text: later };
const sensitive = { title: finished.title, text: `${WORSE} ${later}` };

type Words = { title: string; text: string };
/** What the top card says instead while no day is worked out. */
export const OPENING_NEXT: Record<Problem, Record<string, Words>> = {
  money: {
    payment: { title: "Say how the money was paid", text: OPENING.payment },
    "wait-bank": { title: "Wait for the bank", text: `The bank said you'd hear by the day below. ${OPENING.sooner}` },
    "wait-refund": { title: "Check the refund has arrived", text: `The bank said the money would arrive by the day below. ${OPENING.sooner} Change your answer in step 5 when it's in the account for good.` },
    ombudsman: { title: "Decide whether to go to the ombudsman", text: "It's free. Send your complaint within 6 months of the date on the bank's final response. If that has passed, ask the ombudsman whether it can still help." },
    finished,
  },
  phone: { finished }, account: { finished }, spending: { finished },
  bullying: {
    "review-home": { title: "Ask whether it's stopped", text: "Ask your child again in about a week. If it hasn't stopped, step 5 shows what else you can do." },
    finished: sensitive,
  },
  picture: { finished: sensitive },
};
