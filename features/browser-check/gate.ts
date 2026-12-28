import { capabilityVisible } from "../_shell/catalogue";
import { manifest } from "./manifest";

/** The server reference is open only while the browser set-up check itself is visible: closed while the tool is dark,
 * unless all-routes preview (LAUNCH_ALL=1) is on. */
export function referenceOpen(preview = process.env.LAUNCH_ALL === "1"): boolean {
  return capabilityVisible(manifest, preview);
}
