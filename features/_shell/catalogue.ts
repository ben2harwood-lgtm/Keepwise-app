import type { ComponentType } from "react";
import { parseCapabilityManifest, type CapabilityManifest } from "../../contracts/capability";

export interface CapabilityRegistration {
  directory: string;
  manifest: unknown;
  Screen?: ComponentType;
  Dashboard?: ComponentType;
}

export interface Capability {
  manifest: CapabilityManifest;
  Screen?: ComponentType;
  /** A short piece for the family dashboard, compiled only where the capability itself is. */
  Dashboard?: ComponentType;
}

export function createCatalogue(registrations: readonly CapabilityRegistration[]): ReadonlyMap<string, Capability> {
  const catalogue = new Map<string, Capability>();
  const ids = new Set<string>();
  for (const { directory, manifest: input, Screen, Dashboard } of registrations) {
    const manifest = parseCapabilityManifest(input);
    if (!manifest || manifest.slug !== directory) throw new Error(`Invalid capability manifest in ${directory}`);
    if (ids.has(manifest.id) || catalogue.has(manifest.slug)) throw new Error(`Duplicate capability ${manifest.id}`);
    catalogue.set(manifest.slug, { manifest, Screen, Dashboard });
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
