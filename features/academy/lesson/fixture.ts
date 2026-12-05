import type { Lesson } from "../../../contracts/lesson";
import type { LearningContent } from "../../../contracts/learning-content";
import { previewLessonToolId } from "./records";

const adult: Lesson = {
  content: {
    id: "CUR-01-L1",
    track: 1,
    version: 1,
    title: "Choose a plan with enough room",
    locale: "en-GB",
    variant: "adult",
    status: "draft",
    replacement: null,
    objectiveIds: ["notice-a-missing-detail"],
    behaviours: ["Name the detail that could change the choice."],
    prerequisites: [],
    expectedTime: null,
    completionMeaning: "You have reached the end of the example.",
    ageBands: [],
    applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
    claims: [],
    selection: null,
    assessments: [],
    author: "Synthetic academy preview",
    reviews: [],
    holds: [],
    effectiveDate: null,
    riskTier: "routine",
    requiredReviewRoles: [],
    reviewBy: null,
    reviewTrigger: "Replace with reviewed material before release.",
    correctionSummary: null,
    derivatives: [],
    dependentAssets: [],
    privacy: {
      allowedEvents: [],
      saveAdultProgress: true,
      localSession: true,
      deletion: "Use Start again or close this tab to clear the bookmark.",
      caching: "none",
    },
    helpRoutes: [],
  },
  understand: ["An imaginary craft club can meet in the courtyard or in a room. The room has a table. Nobody has said how big it is."],
  do: ["Choose a detail you would like to know before picking the meeting place."],
  output: "One question the pretend club can ask about the table.",
  examples: [{
    objectiveId: "notice-a-missing-detail",
    example: "Would all the paper fit on the table?",
    feedback: "The table size could change which place works for the club.",
  }],
  activity: "Choose a meeting place in your head. Now imagine the table only fits one sheet of paper. Would you keep your choice?",
  feedback: "Either place could work. One missing detail can change your choice.",
  actionId: previewLessonToolId,
  missionId: null,
  transcript: "A fictional craft club is choosing where to meet. The room has a table of unknown size. Ask whether the materials would fit. If the answer changes your choice, you found a detail worth checking.",
  print: "Craft club example\nWhere could the club meet? What do we know about each place? What question would help the club decide?",
};

export const previewLessons: readonly Lesson[] = [
  adult,
  version("easy-reading-adult", [], "Will it all fit?", [
    "A pretend club has lots of paper.",
    "The club could use a room with a table. We do not know how big the table is.",
  ], "Ask one question about how much will fit on the table."),
  version("younger-together", ["5-10"], "A table for paper shapes", [
    "A pretend club is making paper shapes. It has lots of big sheets.",
    "Imagine the club has a little table. What might fit on it?",
  ], "Take turns saying one thing the club could ask about the table."),
  version("pre-teen", ["11-12"], "Pick a place for the craft club", [
    "An imaginary club needs space for paper and card. The room has a table. The courtyard has benches.",
    "The club knows more about the places than about what will fit there.",
  ], "Think of one question that would help the club choose."),
  version("teen", ["13-14", "15-16", "17-18"], "Decide when one detail is missing", [
    "An imaginary club is choosing between a room and a courtyard for a craft project.",
    "Each place has a surface to work on. The club has no measurements.",
  ], "Suggest a question that would help the club compare its options."),
];

function version(
  variant: LearningContent["variant"],
  ageBands: LearningContent["ageBands"],
  title: string,
  understand: string[],
  instruction: string,
): Lesson {
  const simple = variant === "younger-together" || variant === "easy-reading-adult";
  const example = simple ? "Is the table big enough for the paper?" : "How much space is there for the club's materials?";
  const feedback = simple ? "The club can ask how big the table is." : "The answer could change where the club meets.";
  return {
    ...adult,
    content: {
      ...adult.content,
      variant,
      ageBands,
      title,
      privacy: { ...adult.content.privacy, saveAdultProgress: false, deletion: "Leave the lesson to clear its place." },
    },
    understand,
    do: [instruction],
    output: "A question for the pretend club.",
    examples: [{ objectiveId: "notice-a-missing-detail", example, feedback }],
    activity: simple ? "Imagine a small table. Would all the paper fit?" : "Imagine the available space is smaller than you expected. Would you change your choice?",
    feedback,
    // S1 requires an action or mission reference. Formats without an adult tool link leave the sample mission unopened.
    actionId: null,
    missionId: "MIS-01-A",
    transcript: [...understand, instruction, example, feedback].join(" "),
    print: [title, ...understand, instruction, example].join("\n"),
  };
}
