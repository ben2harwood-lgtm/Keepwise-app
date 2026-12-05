import { sameVariant } from "../../../content/_schema/catalogue";
import type { Mission } from "../../../contracts/mission";
import { prepareSimulation } from "../sim/ui/records";

/** Select one different case for the same objective, audience and language. */
export function nextRevisit(mission: Mission, records: readonly unknown[], seenIds: readonly string[]) {
  for (const input of records) {
    const prepared = prepareSimulation(input);
    if (!prepared) continue;
    const { simulation } = prepared;
    const { content } = simulation;
    if (seenIds.includes(content.id) || !sameVariant(content, mission.content)
      || !mission.content.objectiveIds.some((id) => content.objectiveIds.includes(id))
      || !content.applicability.some(({ platform, locales, versions, region }) =>
        platform === "web" && locales.includes(content.locale) && !versions.length && !region)) continue;
    return simulation;
  }
  return null;
}
