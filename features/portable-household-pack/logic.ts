import { ACTIONS, type ActionId } from "../household-home/journeys";
import type { HouseholdHomeState } from "../household-home/state";
import { readSlice, type PackItem, type PortablePack } from "./state";

export function choosePack(
  tasks: readonly ActionId[],
  includeDates: boolean,
  home: HouseholdHomeState,
  saved: PortablePack | null,
): PortablePack | null {
  const items: PackItem[] = tasks.map((task) => {
    const savedItem = saved?.items.find((item) => item.task === task);
    const confirmation = home.confirmations.find((item) => item.id === task);
    const action = ACTIONS[task];
    const item: PackItem = savedItem ?? {
      task, ownerRole: "adult", source: { id: action.contentId, version: action.version },
      observation: confirmation ? { day: confirmation.day, sourceVersion: confirmation.contentVersion } : null,
    };
    return { ...item, observation: includeDates ? item.observation : null };
  });
  return readSlice({ version: 1, items });
}

export function previewPack(incoming: PortablePack, local: PortablePack | null, includeDates: boolean) {
  return incoming.items.map((source) => {
    const item = includeDates ? source : { ...source, observation: null };
    const existing = local?.items.find(({ task }) => task === item.task);
    const match = existing && existing.source.version === item.source.version
      && existing.observation?.day === item.observation?.day
      && existing.observation?.sourceVersion === item.observation?.sourceVersion;
    const disposition = !existing ? "add" : match ? "same" : "keep-local";
    const sourceDiffers = item.source.version !== ACTIONS[item.task].version
      || Boolean(item.observation && item.observation.sourceVersion !== ACTIONS[item.task].version);
    return { item, disposition, sourceDiffers } as const;
  });
}

/** Existing choices win. A changed destination requires another preview before any write. */
export function applyPack(
  incoming: PortablePack, previewedLocal: PortablePack | null, currentLocal: PortablePack | null,
  selected: readonly ActionId[], includeDates: boolean,
): PortablePack | null {
  if (JSON.stringify(previewedLocal) !== JSON.stringify(currentLocal)) return null;
  const matching = previewPack(incoming, currentLocal, includeDates)
    .filter(({ item, disposition }) => disposition === "add" && selected.includes(item.task));
  if (!matching.length) return null;
  return readSlice({ version: 1, items: [...(currentLocal?.items ?? []), ...matching.map(({ item }) => item)] });
}
