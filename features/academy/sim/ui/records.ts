import { parseSimulation } from "../../../../contracts/simulation";
import { createSimulationPlayer } from "../logic/player";

export function prepareSimulation(input: unknown) {
  const simulation = parseSimulation(input);
  if (!simulation) return null;
  const { content } = simulation;
  if (content.status !== "draft" || content.riskTier !== "routine" || content.holds.length
    || content.replacement !== null || content.locale !== "en-GB"
    || !content.privacy.localSession || content.privacy.saveAdultProgress
    || !content.applicability.some(({ platform, locales }) => platform === "web" && locales.includes(content.locale))
    || simulation.nodes.some(({ assetIds }) => assetIds.length > 0)) return null;
  const player = createSimulationPlayer(simulation);
  return player.ok ? { simulation, player } : null;
}
