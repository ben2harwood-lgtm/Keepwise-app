import { createSimulationPlayer } from "../../academy/sim/logic/player";

export const practiceGraph = {
  startNodeId: "choose-setting",
  maxDepth: 1,
  exitNodeIds: ["approval", "no-approval", "ask-first"],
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
        {
          id: "ask",
          text: "Ask the family member why they want it first",
          nextNodeId: "ask-first",
          feedback: "The conversation helps, but it does not change the setting.",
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
    {
      id: "ask-first",
      prompt: "Purchase could still continue",
      outcome: "inconclusive",
      feedback: "Talking first is useful, but the setting has not changed. The add-on could still be bought without an adult reviewing it.",
      assetIds: [],
      choices: [],
    },
  ],
};

export const settingsPractice = createSimulationPlayer(practiceGraph);
