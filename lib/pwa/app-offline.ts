import { offlineNoticeApproved } from "../household/offline-copy";
import { isStudyBuild } from "../launch";
import { isPreviewSite } from "../preview";

/**
 * Store app offline household plan (A4, Tier 2, off by default). Separate from the web flag so the apps can
 * have it without the installable website. Preview builds may use it so test apps can be walked. Anywhere else the
 * switch does nothing until Ben has approved what adults are told about it. Kept out of ./config.ts, which the
 * middleware and browser code import, because this reads the claims register.
 */
export function appOfflineEnabled() {
  return process.env.KEEPWISE_APP_OFFLINE === "1" && !isStudyBuild() && process.env.LAUNCH_ALL !== "1" &&
    (isPreviewSite() || offlineNoticeApproved());
}
