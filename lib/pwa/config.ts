import { isStudyBuild } from "../launch";
import { isPreviewSite } from "../preview";

export const workerPath = "/kw-offline.js";
export const manifestPath = "/keepwise.webmanifest";

export function pwaEnabled() {
  return process.env.KEEPWISE_PWA === "1" && !isPreviewSite() && !isStudyBuild() && process.env.LAUNCH_ALL !== "1";
}
