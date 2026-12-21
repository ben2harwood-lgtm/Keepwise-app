import { isPreviewSite } from "../preview";
import { isFreeSiteOnly } from "../release";

/**
 * KW-APPCARDS dark flag. Default OFF. APP_CARDS_PREVIEW=1 opens /library/app-cards on a local development or test
 * server only: a production build, the R0 free site and the preview site never open it, whatever the setting.
 * The route is also absent from the launch list, sitemap and robots, so middleware returns 404 in production.
 */
export function appCardsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.APP_CARDS_PREVIEW === "1" &&
    (env.NODE_ENV === "development" || env.NODE_ENV === "test") &&
    !isFreeSiteOnly(env.KEEPWISE_RELEASE) && !isPreviewSite(env.KEEPWISE_PREVIEW);
}
