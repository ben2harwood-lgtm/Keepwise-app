import { validDay } from "../../contracts/primitives";
import { addDays } from "../../lib/first-phone/assemble";

export const formatLabels = { full: "Full view", simple: "Simple view", "one-step": "One step at a time" } as const;
export const supportLabels = {
  example: "Show an example first", "key-words": "Keep key words visible", rehearse: "Practise before you act",
  phrases: "Show phrases I can use", helper: "Show a way to ask a helper",
} as const;

export const reviewTask = {
  title: "Plan your first-phone recheck",
  example: "In this example, two adults agree to look through the first-phone plan again in 30 days.",
  keyWords: "Recheck means opening the plan again to see what you want to keep or change.",
  rehearsal: "Try saying what you will do before you save a date. You can leave the date unset.",
  phrases: ["Could we look at the phone plan again in 30 days?", "Can we pick a time together?"],
  helper: "If you choose, ask someone you trust to sit with you. You can do the same steps on your own.",
  steps: [
    { title: "Open the plan", detail: "Open your first-phone walkthrough and find the steps you want to discuss.",
      simple: "Open the first-phone walkthrough. Find the steps to talk about.", href: "/library/first-phone", link: "Open first-phone walkthrough" },
    { title: "Think about the next review", detail: "Decide who to ask to look at the plan with you, or choose to review it alone.",
      simple: "Choose to look at the plan alone or with someone." },
    { title: "Keep a date", detail: "Save a date 30 days from today in this browser. You can clear the date or add it to your own calendar.",
      simple: "Save a date 30 days from today here. You can clear it or add it to your calendar." },
  ],
} as const;

export function firstPhoneReviewDate(today: string) {
  return validDay(today) ? addDays(today, 30) : null;
}
