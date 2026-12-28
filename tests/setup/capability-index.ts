import { fileURLToPath } from "node:url";
import { generateCapabilityIndex } from "../../features/_shell/generate-index.mjs";
import { writeRuntimeCourses } from "../../scripts/content/legacy-courses";
import { generateClaimsSlim } from "../../scripts/generate-claims-slim.mjs";
import { generateMdx } from "../../scripts/generate-mdx.mjs";
import { runContentCommand } from "../../scripts/validate-content.mjs";

/**
 * The capability index, slice readers, precompiled MDX, the runtime course list and the academy catalogue are generated
 * (and gitignored), so a fresh checkout has none of them. Next generates them at startup; tests import modules that
 * import them, so generate the ordinary release selection once before the suite runs, exactly as a production build would.
 */
export default async function setup(): Promise<void> {
  generateClaimsSlim();
  writeRuntimeCourses(fileURLToPath(new URL("../../", import.meta.url)));
  await generateCapabilityIndex();
  await generateMdx();
  runContentCommand(["--compile"]);
}
