import { parseCapabilityManifest, type CapabilityManifest } from "../../contracts/capability";

export interface CapabilityRegistration {
  directory: string;
  manifest: unknown;
  /** The screen itself is in generated-screens.ts, which only the feature's own page imports. */
  hasScreen?: boolean;
}

export interface Capability {
  manifest: CapabilityManifest;
  hasScreen: boolean;
}

export function createCatalogue(registrations: readonly CapabilityRegistration[]): ReadonlyMap<string, Capability> {
  const catalogue = new Map<string, Capability>();
  const ids = new Set<string>();
  for (const { directory, manifest: input, hasScreen = false } of registrations) {
    const manifest = parseCapabilityManifest(input);
    if (!manifest || manifest.slug !== directory) throw new Error(`Invalid capability manifest in ${directory}`);
    if (ids.has(manifest.id) || catalogue.has(manifest.slug)) throw new Error(`Duplicate capability ${manifest.id}`);
    catalogue.set(manifest.slug, { manifest, hasScreen });
    ids.add(manifest.id);
  }
  return catalogue;
}

export function capabilityVisible(manifest: CapabilityManifest, preview: boolean): boolean {
  return manifest.reviewStatus === "published" && manifest.release === "enabled"
    || preview && (manifest.reviewStatus === "draft" || manifest.reviewStatus === "published");
}

export function listCapabilities(catalogue: ReadonlyMap<string, Capability>, preview: boolean): readonly CapabilityManifest[] {
  return [...catalogue.values()].map(({ manifest }) => manifest).filter((manifest) => capabilityVisible(manifest, preview));
}
