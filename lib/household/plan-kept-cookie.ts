import { createHash } from "node:crypto";

/**
 * Safari (WebKit) deletes what a site keeps in the browser after seven days of Safari use without a visit
 * (webkit.org/?p=10218). The household plan lives only there, so a returning adult could find it gone with no
 * word why. This cookie, set by the server and unreadable by page scripts, remembers only that this browser held
 * a saved plan for this adult. It holds a one-way digest, never the plan, a name or an account id. Server-set
 * cookies are not part of that seven-day rule.
 */
export const PLAN_KEPT_COOKIE = "kw_plan_kept";
/** About a year. Browsers cap cookie lifetimes at around 400 days anyway. */
export const PLAN_KEPT_SECONDS = 365 * 24 * 60 * 60;

/** Tied to the adult, so another adult signing in on the same browser is never told about someone else's plan. */
export function planKeptTag(userId: string): string {
  return createHash("sha256").update(`keepwise:plan-kept:v1:${userId}`).digest("base64url");
}
