/** The advanced library's switch, kept apart from its content so the middleware can read it cheaply. */
import { isPreviewSite } from "../preview";
import { isFreeSiteOnly } from "../release";

type Env = Record<string, string | undefined>;

/** Dark: default OFF. ADVANCED_LIBRARY_PREVIEW=1 opens /library/advanced on a local development or test server only. */
export function advancedLibraryEnabled(env: Env = process.env): boolean {
  return env.ADVANCED_LIBRARY_PREVIEW === "1" &&
    (env.NODE_ENV === "development" || env.NODE_ENV === "test") &&
    !isFreeSiteOnly(env.KEEPWISE_RELEASE) && !isPreviewSite(env.KEEPWISE_PREVIEW);
}
