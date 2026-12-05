import { generateCapabilityIndex } from "../../features/_shell/generate-index.mjs";

/**
 * The capability index and slice readers are generated (and gitignored), so a fresh checkout has
 * neither. Next generates them at startup; tests import modules that read them, so generate the
 * ordinary release selection once before the suite runs, exactly as a production build would.
 */
export default async function setup(): Promise<void> {
  await generateCapabilityIndex();
}
