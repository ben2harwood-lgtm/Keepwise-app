/**
 * KW-RECHECK: the yearly re-check bundle is dark. Default off, and off in production whatever is set, as with
 * Circle phase 1 (lib/circle/entitlement.ts). It shows only in a development or test process with
 * KEEPWISE_YEARLY_RECHECK=1, never on the free site (R0) or the preview build. Switching it on for real families is
 * Ben's launch decision and needs a code change here, not just a setting.
 */
import { isPreviewSite } from "../preview";
import { isFreeSiteOnly } from "../release";

export const YEARLY_RECHECK_FLAG = "KEEPWISE_YEARLY_RECHECK";

export function yearlyRecheckOn(env: Record<string, string | undefined> = process.env): boolean {
  return (env.NODE_ENV === "development" || env.NODE_ENV === "test") &&
    env[YEARLY_RECHECK_FLAG]?.trim() === "1" &&
    !isFreeSiteOnly(env.KEEPWISE_RELEASE) && !isPreviewSite(env.KEEPWISE_PREVIEW);
}
