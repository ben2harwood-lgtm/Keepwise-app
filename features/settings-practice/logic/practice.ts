import { createSimulationPlayer } from "../../academy/sim/logic/player";

export const illustrationVersion = 1;
export const practiceGraph = {
  startNodeId: "choose-setting",
  maxDepth: 1,
  exitNodeIds: ["approval", "no-approval"],
  nodes: [
    {
      id: "choose-setting",
      prompt: "A member of the fictional family tries to buy a sketchbook add-on through the practice shop.",
      outcome: null,
      feedback: null,
      assetIds: [],
      choices: [
        {
          id: "require",
          text: "Require adult approval",
          nextNodeId: "approval",
          feedback: "The example pauses this purchase at the approval step.",
        },
        {
          id: "skip",
          text: "Allow this purchase without approval",
          nextNodeId: "no-approval",
          feedback: "The example has no adult approval step for this purchase.",
        },
      ],
    },
    {
      id: "approval",
      prompt: "Purchase paused for approval",
      outcome: "completed",
      feedback: "An adult would need to review this fictional request before it could go ahead.",
      assetIds: [],
      choices: [],
    },
    {
      id: "no-approval",
      prompt: "Purchase could continue",
      outcome: "completed",
      feedback: "The example purchase could go ahead without an adult reviewing it.",
      assetIds: [],
      choices: [],
    },
  ],
};

export const settingsPractice = createSimulationPlayer(practiceGraph);
