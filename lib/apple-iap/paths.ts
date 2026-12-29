/** What the iPhone app's side needs to know. The two requests it may make are in ./config.ts (isAppleAppRequest). */
export { APPLE_START_PATH } from "./config";

/** J01-9: Apple's own subscriptions page, opened when the in-app manage sheet cannot show. */
export const APPLE_SUBSCRIPTIONS_URL = "https://apps.apple.com/account/subscriptions";

/** Apple's UK terms, sections "Right of withdrawal" and "Subscriptions": the 14 days, the refunds and the reminders. */
export const APPLE_UK_TERMS_URL = "https://www.apple.com/uk/legal/internet-services/itunes/uk/terms.html";

/** Apple’s standard licence agreement, which covers the app itself (roll-112 Q01 J01-2). */
export const APPLE_EULA_URL = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";
