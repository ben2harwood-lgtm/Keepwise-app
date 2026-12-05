import { example } from "../recovery-map/logic/example";
import { mappedItems, simulateLoss } from "../recovery-map/logic/simulate";
import { items, readSlice, type ItemId } from "../recovery-map/state";
import type { Channel } from "./state";

const movedItem: Record<Channel, ItemId> = { phone: "primary-phone", email: "primary-email" };
const accounts: ItemId[] = ["primary-email", "mobile-account", "cloud-account", "other-account"];

export function moveDependencies(channel: Channel, saved: unknown) {
  const stored = readSlice(saved);
  const map = stored ?? example;
  const affected = simulateLoss(map, movedItem[channel]);
  const mapped = mappedItems(map);
  const entries = accounts.filter((id) => id !== movedItem[channel] && mapped.includes(id)).map((id) => {
    const status = affected.status(id);
    const starts = affected.path(id).starts.map((origin) => items[origin]);
    return {
      id,
      label: items[id],
      priority: status !== "available",
      detail: status === "available" ? `Modelled alternative via ${starts.join(" and ")}.`
        : status === "unknown" ? "Availability is unknown in the model."
          : "No working route in the model after this move.",
    };
  });
  return {
    source: stored ? "Saved recovery map" : "Fictional recovery map",
    entries: [...entries.filter(({ priority }) => priority), ...entries.filter(({ priority }) => !priority)],
  };
}
