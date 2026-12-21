import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The practice simulations and missions a member page may show, named one by one. Server side only.
 *
 * These are unpublished drafts, so they are read from disk and never imported: scripts/content/run.ts refuses an
 * import of authoring content, and next.config.mjs keeps content/academy out of the build's traced files. A hosted
 * build therefore holds none of this text, the indexes there are empty and every item is a 404. Publishing them
 * means the reviewed route in content/_schema/server.ts. Held and parked records are not named here, so they are
 * never opened; lib/academy/practice-library.ts checks each record again before it is shown.
 */
export const SIMULATION_FILES = [
  "SIM-02-A", "SIM-02-B", "SIM-02-C", "SIM-04-B", "SIM-04-C", "SIM-06-A", "SIM-06-C", "SIM-08-A",
  "SIM-08-B", "SIM-08-C", "SIM-09-A", "SIM-09-B", "SIM-09-C", "SIM-11-A", "SIM-11-B", "SIM-11-C",
  "SIM-12-A", "SIM-12-C", "SIM-13-A", "SIM-13-B", "SIM-14-B", "SIM-15-A", "SIM-15-B", "SIM-16-A",
  "SIM-16-B", "SIM-17-A", "SIM-17-B", "SIM-18-A", "SIM-18-B",
] as const;

export const MISSION_FILES = [
  "MIS-02-A", "MIS-02-B", "MIS-03-A", "MIS-03-B", "MIS-04-A", "MIS-04-B", "MIS-06-A", "MIS-06-B",
  "MIS-08-A", "MIS-08-B", "MIS-09-A", "MIS-09-B", "MIS-11-A", "MIS-11-B", "MIS-12-B", "MIS-13-A",
  "MIS-13-B", "MIS-14-A", "MIS-14-B", "MIS-15-A", "MIS-15-B", "MIS-16-A", "MIS-16-B", "MIS-17-A",
  "MIS-17-B", "MIS-18-A", "MIS-18-B",
] as const;

export function readDrafts(folder: "sims" | "missions", names: readonly string[]): unknown[] {
  return names.map((name) => join(process.cwd(), "content/academy", folder, `${name}.json`))
    .filter((path) => existsSync(path))
    .map((path) => JSON.parse(readFileSync(path, "utf8")) as unknown);
}
