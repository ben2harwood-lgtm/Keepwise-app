import { checkSimulationGraph, hasOnlyDataFields, type Node } from "./graph.mjs";

type NodeView = {
  readonly nodeId: string;
  readonly prompt: string;
  readonly feedback: string | null;
  readonly assetIds: readonly string[];
};
type Choices = NodeView & {
  readonly stage: "choices";
  readonly choices: readonly { readonly id: string; readonly text: string }[];
};
type Feedback = {
  readonly stage: "feedback";
  readonly nodeId: string;
  readonly choiceId: string;
  readonly feedback: string;
  readonly canRetry: boolean;
};
type Exit = NodeView & {
  readonly stage: "exit";
  readonly outcome: NonNullable<Node["outcome"]>;
  readonly feedback: string;
};

export type SimulationState = Choices | Feedback | Exit
  | { readonly stage: "paused"; readonly active: Choices | Feedback }
  | { readonly stage: "stopped" };

export type SimulationAction =
  | { type: "pause" | "resume" | "stop" }
  | { type: "choose" | "continue" | "retry"; nodeId: string; choiceId: string };

function isAction(value: unknown): value is SimulationAction {
  if (!hasOnlyDataFields(value, ["type", "nodeId", "choiceId"])) return false;
  switch (value.type) {
    case "pause":
    case "resume":
    case "stop":
      return Reflect.ownKeys(value).length === 1;
    case "choose":
    case "continue":
    case "retry":
      return typeof value.nodeId === "string" && typeof value.choiceId === "string";
    default:
      return false;
  }
}

function nodeView(node: Node): NodeView {
  return { nodeId: node.id, prompt: node.prompt, feedback: node.feedback, assetIds: [...node.assetIds] };
}

function showChoices(node: Node): Choices {
  return {
    stage: "choices",
    ...nodeView(node),
    choices: node.choices.map(({ id, text }) => ({ id, text })),
  };
}

/** Builds a pure local reducer over a validated copy of the authored graph. */
export function createSimulationPlayer(value: unknown) {
  const checked = checkSimulationGraph(value);
  if (!checked.ok) return checked;
  const { startNodeId, nodes } = checked.graph;
  const start = nodes.get(startNodeId)!;

  function transition(state: SimulationState, action: unknown): SimulationState {
    if (!isAction(action) || state.stage === "exit" || state.stage === "stopped") return state;
    if (action.type === "stop") return { stage: "stopped" };
    if (state.stage === "paused") return action.type === "resume" ? state.active : state;
    if (action.type === "pause") return { stage: "paused", active: state };
    if (!("nodeId" in action) || action.nodeId !== state.nodeId) return state;

    const node = nodes.get(state.nodeId);
    const choice = node?.choices.find((entry) => entry.id === action.choiceId);
    if (!node || !choice) return state;
    const nextNode = nodes.get(choice.nextNodeId)!;
    const canRetry = nextNode.outcome !== "stop-and-seek-help";

    if (state.stage === "choices" && action.type === "choose") {
      return { stage: "feedback", nodeId: node.id, choiceId: choice.id, feedback: choice.feedback, canRetry };
    }
    if (state.stage !== "feedback" || state.choiceId !== choice.id) return state;
    if (action.type === "retry" && canRetry) return showChoices(node);
    if (action.type !== "continue") return state;
    if (nextNode.outcome === null) return showChoices(nextNode);
    return { stage: "exit", ...nodeView(nextNode), outcome: nextNode.outcome, feedback: nextNode.feedback! };
  }

  return { ok: true as const, start: () => showChoices(start), transition };
}
