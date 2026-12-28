/**
 * Library access control — the single source of truth (spec §6:
 * `hasLibraryAccess(user)`). DEFAULT-DENY.
 *
 * Access comes from a paid membership, a redeemed gift or household cover. Missing auth
 * configuration/session or failed verification returns null. LIBRARY_PREVIEW
 * remains a viewing-only helper; it never creates an authenticated identity.
 */

import { getAdultSession } from "./auth/session";
import { accessOpen } from "./membership";

export interface AccessUser {
  id: string;
  email: string;
  /** True when a paid, non-refunded purchase exists (spec §6). */
  hasPaidPurchase: boolean;
  /** The adult has their own subscription window, even if a gift or household covers access for longer. */
  hasSubscriptionWindow?: boolean;
  /** Within 12 months of purchase OR an active subscription (spec §6). */
  isCurrent: boolean;
  isAdmin: boolean;
  /**
   * KW-A8D: when access ends (ISO time). null or absent: it never ends, which is always the case
   * while MEMBERSHIP_ACCESS_DAYS is unset (lib/membership.ts).
   */
  accessEndsAt?: string | null;
  /** KW-S2: when an auto-renewing membership's access opens (the payment time). Absent: already open. */
  accessStartsAt?: string | null;
  /** A redeemed gift supplies this access window. Its expiry is never a billing date. */
  viaGift?: boolean;
  /** Their own latest membership is a subscription paid through Apple. Our controls and refunds don't apply to it. */
  viaApple?: boolean;
  /** KW-S2: access comes from another adult's membership in the same approved sync household, not their own. */
  viaHousehold?: boolean;
  /**
   * When a gift or household supplies access, keep the adult's own paid end separate for billing.
   */
  ownAccessEndsAt?: string | null;
}

/** When the adult's own membership ends, never a gift or co-member's date. */
export function ownEndsAt(user: AccessUser): string | null {
  return user.viaHousehold || user.viaGift ? user.ownAccessEndsAt ?? null : user.accessEndsAt ?? null;
}

/** Access has started: no start time, or the start is not in the future. */
export function accessStarted(user: AccessUser, now = Date.now()): boolean {
  if (!user.accessStartsAt) return true;
  const start = Date.parse(user.accessStartsAt);
  return Number.isFinite(start) && start <= now;
}

/**
 * LIBRARY_PREVIEW honoured only outside production (register F31): the flag is
 * a local/preview convenience, and nothing else stops it silently unlocking the
 * whole paid library if it ever leaks into prod env vars.
 */
function previewUnlocked(): boolean {
  if (process.env.LIBRARY_PREVIEW !== "1") return false;
  // Keepwise no longer deploys to Vercel, so no hosted build may honour it.
  return process.env.NODE_ENV !== "production";
}

/** Gate for all /library/** content. Default-deny. */
export function hasLibraryAccess(user: AccessUser | null | undefined): boolean {
  if (previewUnlocked()) return true;
  if (!user) return false;
  // A gift, a subscription and household cover always run between two dates. Only an older one-off purchase may have none.
  const dated = [user.accessStartsAt, user.accessEndsAt].every(at => typeof at === "string" && Number.isFinite(Date.parse(at)));
  if ((user.viaGift || user.hasSubscriptionWindow || user.viaHousehold) && !dated) return false;
  return (user.hasPaidPurchase || user.viaHousehold === true || user.viaGift === true) && accessStarted(user) && accessOpen(user.accessEndsAt);
}

/** "Current" entitlement: briefings/alerts/refreshed content (spec §6). */
export function hasCurrentEntitlement(
  user: AccessUser | null | undefined,
): boolean {
  if (previewUnlocked()) return true;
  if (!user) return false;
  return user.isCurrent && hasLibraryAccess(user);
}

/**
 * Current verified server identity. The provider verifies the access token;
 * app identity/admin/paid rows come from the existing server-side data model.
 * Mutation endpoints must require this identity even during library preview.
 */
export async function getCurrentUser(): Promise<AccessUser | null> {
  const session = await getAdultSession();
  return session.status === "authenticated" ? session.user : null;
}
