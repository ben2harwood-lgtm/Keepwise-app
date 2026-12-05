import type { Simulation } from "../../../../contracts/simulation";

const base: Simulation = {
  content: {
    id: "SIM-01-A",
    track: 1,
    version: 1,
    title: "Which shelf should the club use?",
    locale: "en-GB",
    variant: "adult",
    status: "draft",
    replacement: null,
    objectiveIds: ["ask-for-missing-detail"],
    behaviours: ["Say what you would ask before choosing a shelf."],
    prerequisites: [],
    expectedTime: null,
    completionMeaning: "You tried an imaginary choice and read its feedback.",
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
      allowedEvents: [], saveAdultProgress: false, localSession: true,
      deletion: "Exit the exercise to clear the current choice.", caching: "none",
    },
    helpRoutes: [],
  },
  startNodeId: "shelves",
  exitNodeIds: ["placed", "need-more"],
  maxDepth: 2,
  replay: "allowed",
  notice: "The shelves and the club are fictional.",
  nodes: [
    {
      id: "shelves",
      prompt: "A craft club wants to display paper models. The lower shelf has a sign saying it is free. The upper shelf looks empty. What would you do?",
      choices: [
        { id: "use-free", text: "Try the shelf with the sign", feedback: "The sign gives you enough information to try the lower shelf.",
          rationale: "The shelf is labelled for use.", kind: "preferred", nextNodeId: "placed" },
        { id: "ask-upper", text: "Ask about the upper shelf", feedback: "The empty shelf might be free or reserved.",
          rationale: "An empty shelf does not tell you whether it is available.", kind: "alternative", nextNodeId: "reply" },
        { id: "wait", text: "Wait for more information", feedback: "Waiting is an option if the club needs a different shelf and nobody can answer.",
          rationale: "Uncertainty can justify waiting.", kind: "uncertain", nextNodeId: "need-more" },
      ],
      outcome: null, feedback: null, assetIds: [],
    },
    {
      id: "reply",
      prompt: "The organiser says the upper shelf is free too. It is taller but narrower. What else would help you choose?",
      choices: [
        { id: "fit", text: "See which shelf fits the paper models", feedback: "The shape of the models can help you choose.",
          rationale: "Fit is a practical comparison.", kind: "preferred", nextNodeId: "placed" },
        { id: "wait", text: "Wait until the models are ready", feedback: "You can compare the shelves when you know how much room you need.",
          rationale: "The answer can wait for the missing fact.", kind: "uncertain", nextNodeId: "need-more" },
      ],
      outcome: null, feedback: null, assetIds: [],
    },
    {
      id: "placed", prompt: "The club has a place to try.", choices: [], outcome: "completed",
      feedback: "A sign or an answer from the organiser helped the club compare its choices.", assetIds: [],
    },
    {
      id: "need-more", prompt: "The club can decide later.", choices: [], outcome: "inconclusive",
      feedback: "You can leave the decision open and say what information would help.", assetIds: [],
    },
  ],
};

const younger: Simulation = {
  ...base,
  content: { ...base.content, title: "A shelf for paper animals", variant: "younger-together", ageBands: ["5-10"] },
  startNodeId: "shelves",
  maxDepth: 1,
  nodes: [
    {
      id: "shelves",
      prompt: "A pretend club made paper animals. One shelf says you can use it. Another has no sign. Which would you try?",
      choices: [
        { id: "sign", text: "The shelf with the sign", feedback: "The sign tells you the club can use this shelf.",
          rationale: "The sign explains which shelf is free.", kind: "preferred", nextNodeId: "placed" },
        { id: "ask", text: "Ask about the shelf with no sign", feedback: "You can ask if the empty shelf is free.",
          rationale: "Asking can settle a question.", kind: "uncertain", nextNodeId: "need-more" },
      ],
      outcome: null, feedback: null, assetIds: [],
    },
    { id: "placed", prompt: "The animals have a shelf to try.", choices: [], outcome: "completed",
      feedback: "The sign helped the club choose.", assetIds: [] },
    { id: "need-more", prompt: "The animals can wait.", choices: [], outcome: "inconclusive",
      feedback: "The club can choose when someone answers.", assetIds: [] },
  ],
};

export const simulationExamples = [
  { label: "Adult", simulation: base, together: false },
  { label: "Ages 11 to 18, with family", together: true, simulation: {
    ...base,
    content: {
      ...base.content, variant: "facilitator", ageBands: ["11-12", "13-14", "15-16", "17-18"],
    },
  } },
  { label: "Ages 5 to 10, with an adult", simulation: younger, together: true },
] as const satisfies readonly { label: string; simulation: Simulation; together: boolean }[];
