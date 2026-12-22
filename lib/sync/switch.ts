/**
 * The one decision about household sharing, used by the API, the sharing screen, the session (household access) and
 * the legal pages, so they can never disagree.
 *   live:   R0 never; the preview build never (no sign-in there); never before the "notice" wording (what the other
 *           adults see about each child, lib/sync/details.ts) is approved; otherwise "/api/sync" on the launch list.
 *   paused: switched off after families have used it (SYNC_PAUSED=1), or on the launch list while the notice wording
 *           isn't approved (withdrawn, expired or being reworded after launch). Nothing is shared and no household
 *           access is given, but anyone can still leave, and the legal pages still say what we hold until it is gone.
 */
import { shouldServe } from "../launch";
import { isFreeSiteOnly } from "../release";
import { isPreviewSite } from "../preview";
import { approved } from "../household/copy";

export function syncLive(launchAll: string | undefined = process.env.LAUNCH_ALL,
  release: string | undefined = process.env.KEEPWISE_RELEASE, preview: string | undefined = process.env.KEEPWISE_PREVIEW): boolean {
  return !isPreviewSite(preview) && !isFreeSiteOnly(release) && approved("notice") && shouldServe("/api/sync", launchAll);
}

export function syncPaused(paused: string | undefined = process.env.SYNC_PAUSED, launchAll: string | undefined = process.env.LAUNCH_ALL,
  release: string | undefined = process.env.KEEPWISE_RELEASE, preview: string | undefined = process.env.KEEPWISE_PREVIEW): boolean {
  const noticeLapsed = shouldServe("/api/sync", launchAll) && !approved("notice");
  return (paused === "1" || noticeLapsed) && !isPreviewSite(preview) && !isFreeSiteOnly(release) && !syncLive(launchAll, release, preview);
}

/** The legal pages describe sharing while it is live, and while paused (data may still be held). */
export function syncDisclosed(): boolean {
  return syncLive() || syncPaused();
}
