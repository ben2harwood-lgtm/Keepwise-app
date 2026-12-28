/**
 * A7 client paths (roll-46 J01-5, J01-9). The two billing routes the iPhone app may POST to, and nothing else under
 * /api/billing; the transaction route itself is APPLE_TRANSACTION_PATH in lib/apple-iap/config.ts (membership's).
 */
import { APPLE_TRANSACTION_PATH } from "./config";

/** Asked before Apple's sheet: 200 {accountToken, accountHash}, 409 {reason} (no sheet), 401 (sign in). */
export const APPLE_START_PATH = "/api/billing/apple/start";

/** Exactly these paths, POST only, from the iPhone app with appleIapEnabled(). */
export const APPLE_APP_POSTS: readonly string[] = [APPLE_START_PATH, APPLE_TRANSACTION_PATH];

/** J01-9: Apple's own subscriptions page, opened when the in-app manage sheet cannot show. */
export const APPLE_SUBSCRIPTIONS_URL = "https://apps.apple.com/account/subscriptions";
