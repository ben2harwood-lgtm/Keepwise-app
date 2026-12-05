import type { Workflow } from "../../contracts/workflow";

/** Synthetic interface fixture. Editorial workflows are compiled separately. */
export const requestWorkflowPreview = {
  id: "fictional-book-club",
  capabilityId: "KW012",
  version: 1,
  title: "Book club time change",
  status: "draft",
  sources: [],
  firstStepId: "request",
  scope: "A fictional note asks the book club to move its meeting from Tuesday to Thursday.",
  steps: [
    {
      id: "request",
      prompt: "What does the note ask you to do?",
      choices: [
        { id: "move-day", label: "Move the meeting to a different day", nextStepId: "source" },
        { id: "unclear", label: "I can’t tell what needs to change", nextStepId: "pause" },
      ],
      guidance: null,
      completion: null,
      actionId: null,
    },
    {
      id: "source",
      prompt: "Where could you check the meeting day?",
      choices: [
        { id: "calendar", label: "The club calendar I already use", nextStepId: "next-step" },
        { id: "no-calendar", label: "I don’t have a separate calendar", nextStepId: "pause" },
      ],
      guidance: null,
      completion: null,
      actionId: null,
    },
    {
      id: "next-step",
      prompt: "Compare the dates",
      choices: [],
      guidance: "Compare the proposed day with the date shown in the club calendar. Leave your own diary as it is if the two disagree.",
      completion: "continue-independently",
      actionId: null,
    },
    {
      id: "pause",
      prompt: "Leave the meeting time open",
      choices: [],
      guidance: "Ask the club organiser to confirm the meeting day before changing your diary.",
      completion: "pause",
      actionId: null,
    },
  ],
} satisfies Workflow;
