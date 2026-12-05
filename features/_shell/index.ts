import { capabilityVisible, createCatalogue, listCapabilities } from "./catalogue";
import { registrations } from "./generated-index";

const catalogue = createCatalogue(registrations);

export function getCapability(slug: string, preview: boolean) {
  const entry = catalogue.get(slug);
  return entry && capabilityVisible(entry.manifest, preview) ? entry : undefined;
}

export function getCapabilities(preview = false) {
  return listCapabilities(catalogue, preview);
}
