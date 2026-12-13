/**
 * Library access control — the single source of truth (spec §6:
 * `hasLibraryAccess(user)`). DEFAULT-DENY.
 *
 * Access = the verified adult has a paid System `purchases` row. Missing auth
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
  /** Within 12 months of purchase OR an active subscription (spec §6). */
  isCurrent: boolean;
  isAdmin: boolean;
  /**
   * KW-A8D: when access ends (ISO time). null or absent: it never ends, which is always the case
   * while MEMBERSHIP_ACCESS_DAYS is unset (lib/membership.ts).
   */
  accessEndsAt?: string | null;
  /** KW-S2: when an auto-renewing membership's access opens (founding: the payment time since 11 Dec 2026). Absent: already open. */
  accessStartsAt?: string | null;
  /** A redeemed gift supplies this access window. Its expiry is never a billing date. */
  viaGift?: boolean;
  /** KW-S2: access comes from another adult's membership in the same approved sync household, not their own. */
  viaHousehold?: boolean;
  /**
   * KW-S2: with viaHousehold, when the adult's OWN membership ends (absent: they have none). accessEndsAt is the
   * household's, which their own billing standing and renewal must never borrow.
   */
  ownAccessEndsAt?: string | null;
}

/** When the adult's own membership ends, for their own billing standing and renewal (never a co-member's date). */
export function ownEndsAt(user: AccessUser): string | null {
  return user.viaHousehold ? user.ownAccessEndsAt ?? null : user.accessEndsAt ?? null;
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
  return (user.hasPaidPurchase || user.viaHousehold === true) && accessStarted(user) && accessOpen(user.accessEndsAt);
}

/** "Current" entitlement: briefings/alerts/refreshed content (spec §6). */
export function hasCurrentEntitlement(
  user: AccessUser | null | undefined,
): boolean {
  if (previewUnlocked()) return true;
  if (!user) return false;
  return (user.hasPaidPurchase || user.viaHousehold === true) && user.isCurrent && accessStarted(user) && accessOpen(user.accessEndsAt);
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
