import { generateCapabilityIndex } from "../../features/_shell/generate-index.mjs";
import { generateClaimsSlim } from "../../scripts/generate-claims-slim.mjs";
import { generateMdx } from "../../scripts/generate-mdx.mjs";

/**
 * The capability index, slice readers and precompiled MDX are generated (and gitignored), so a fresh checkout has
 * neither. Next generates them at startup; tests import modules that read them, so generate the
 * ordinary release selection once before the suite runs, exactly as a production build would.
 */
export default async function setup(): Promise<void> {
  generateClaimsSlim();
  await generateCapabilityIndex();
  await generateMdx();
}
