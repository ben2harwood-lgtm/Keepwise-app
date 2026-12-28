import type { ScenarioChoice as ExistingChoice } from "../lib/ai-safety-scenarios";
import { parseLearningContent, type LearningContent } from "./learning-content";
import { id, integer, list, nullable, oneOf, readRecord, text, uniqueTextList } from "./primitives";

export interface SimulationChoice extends Pick<ExistingChoice, "id" | "text" | "feedback"> {
  nextNodeId: string;
  rationale: string;
  kind: "preferred" | "alternative" | "repair" | "uncertain";
}

export const SIMULATION_OUTCOMES = ["completed", "inconclusive", "stop-and-seek-help"] as const;

export interface SimulationNode {
  id: string;
  prompt: string;
  choices: SimulationChoice[];
  outcome: (typeof SIMULATION_OUTCOMES)[number] | null;
  feedback: string | null;
  /** IDs refer to bundled inert content; no URLs, commands or generic handlers. */
  assetIds: string[];
}

export interface Simulation {
  content: LearningContent;
  startNodeId: string;
  nodes: SimulationNode[];
  exitNodeIds: string[];
  maxDepth: number;
  replay: "allowed" | "use-unseen-variant-first";
  notice: string | null;
}

function parseChoice(value: unknown): SimulationChoice | null {
  return readRecord<SimulationChoice>(value, {
    id, text: text(500), feedback: text(1200), nextNodeId: id,
    rationale: text(1000), kind: oneOf(["preferred", "alternative", "repair", "uncertain"]),
  });
}

function parseNode(value: unknown): SimulationNode | null {
  const node = readRecord<SimulationNode>(value, {
    id, prompt: text(2000), choices: list((entry) => parseChoice(entry) !== null, 8),
    outcome: nullable(oneOf(SIMULATION_OUTCOMES)), feedback: nullable(text(1200)),
    assetIds: uniqueTextList(id, 12),
  });
  if (!node || new Set(node.choices.map((choice) => choice.id)).size !== node.choices.length) return null;
  return node.outcome === null
    ? (node.choices.length > 0 ? node : null)
    : (node.choices.length === 0 && node.feedback !== null ? node : null);
}

/** Reads the authored graph shape and node references. ULT-L2a checks reachability, exits and depth. */
export function parseSimulation(value: unknown): Simulation | null {
  const simulation = readRecord<Simulation>(value, {
    content: (entry) => parseLearningContent(entry, "SIM") !== null,
    startNodeId: id,
    nodes: list((entry) => parseNode(entry) !== null, 100, 2),
    exitNodeIds: uniqueTextList(id, 30, 1),
    maxDepth: integer(1, 40),
    replay: oneOf(["allowed", "use-unseen-variant-first"]),
    notice: nullable(text(1000)),
  });
  if (!simulation) return null;
  const nodes = new Map(simulation.nodes.map((node) => [node.id, node]));
  if (nodes.size !== simulation.nodes.length || nodes.get(simulation.startNodeId)?.outcome !== null) return null;
  if (simulation.nodes.some((node) => (node.outcome !== null) !== simulation.exitNodeIds.includes(node.id)
    || node.choices.some((choice) => !nodes.has(choice.nextNodeId)))) return null;
  return simulation.exitNodeIds.every((exit) => nodes.has(exit)) ? simulation : null;
}
