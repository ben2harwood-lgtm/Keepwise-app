import { isPreviewSite } from "../preview";
import { isFreeSiteOnly } from "../release";

/**
 * Ask KeepWise (KW-ASK1) is dark. It opens only when ALL of these hold:
 *   - ASK_KEEPWISE=1 (default off; listed in docs/ASK-KEEPWISE.md and for the flag registry),
 *   - a development or test build (never production, R0 or the preview build),
 *   - ASK_TEST_ADULTS names at least one fictional local login.
 * No plan grants it. Family Plus is not on sale, so the entitlement is: a named tester AND a current membership
 * through the existing helper (lib/access.ts hasCurrentEntitlement, applied in lib/ask/entitlement.ts). Nothing here
 * is buyable. This file stays free of session code because middleware imports it.
 */
const testers = () => (process.env.ASK_TEST_ADULTS ?? "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);

export function askEnabled(): boolean {
  return process.env.ASK_KEEPWISE === "1" &&
    (process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test") &&
    !isFreeSiteOnly() && !isPreviewSite() && testers().length > 0;
}

export function askTester(email: string): boolean {
  return typeof email === "string" && askEnabled() && testers().includes(email.trim().toLowerCase());
}
