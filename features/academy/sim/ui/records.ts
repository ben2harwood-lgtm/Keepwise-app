import { parseSimulation } from "../../../../contracts/simulation";
import { createSimulationPlayer } from "../logic/player";

// Every story is words on a page, so these all play in the browser.
const TEXT_PLATFORMS = ["web", "browser", "any", "fictional-practice"];

export function prepareSimulation(input: unknown) {
  const simulation = parseSimulation(input);
  if (!simulation) return null;
  const { content } = simulation;
  if (content.status !== "draft" || content.riskTier === "safeguarding" || content.holds.length
    || content.replacement !== null || content.locale !== "en-GB"
    || !content.privacy.localSession || content.privacy.saveAdultProgress
    || !content.applicability.some(({ platform, locales }) => TEXT_PLATFORMS.includes(platform) && locales.includes(content.locale))
    || simulation.nodes.some(({ assetIds }) => assetIds.length > 0)) return null;
  const player = createSimulationPlayer(simulation);
  return player.ok ? { simulation, player } : null;
}
