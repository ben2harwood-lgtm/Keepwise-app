import { isStudyBuild } from "../launch";
import { isPreviewSite } from "../preview";

export const workerPath = "/kw-offline.js";
export const manifestPath = "/keepwise.webmanifest";

/** Member pages the store app keeps for offline use (A4). The plan itself stays in the app's browser storage. */
export const APP_OFFLINE_PAGES = ["/library/household", "/library/family-agreement", "/library/first-phone/pack"] as const;

export function pwaEnabled() {
  return process.env.KEEPWISE_PWA === "1" && !isPreviewSite() && !isStudyBuild() && process.env.LAUNCH_ALL !== "1";
}

/**
 * Store app offline household plan (A4, Tier 2, off by default). Separate from the web flag so the apps can
 * have it without the installable website. Preview builds may use it so test apps can be walked.
 */
export function appOfflineEnabled() {
  return process.env.KEEPWISE_APP_OFFLINE === "1" && !isStudyBuild() && process.env.LAUNCH_ALL !== "1";
}
