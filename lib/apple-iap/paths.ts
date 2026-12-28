/** What the iPhone app's side needs to know. The two requests it may make are in ./config.ts (isAppleAppRequest). */
export { APPLE_START_PATH } from "./config";

/** J01-9: Apple's own subscriptions page, opened when the in-app manage sheet cannot show. */
export const APPLE_SUBSCRIPTIONS_URL = "https://apps.apple.com/account/subscriptions";
