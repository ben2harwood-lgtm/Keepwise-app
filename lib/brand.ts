/**
 * Brand tokens — CONFIGURABLE. Keepwise is the current working brand after the
 * 2026-06 design/validity audit.
 * Everything user-facing reads from here, and each value can be overridden by env
 * at deploy time WITHOUT touching any page logic. Drop the final name in later.
 */
export const brand = {
  /** Display name. Override with NEXT_PUBLIC_BRAND_NAME. */
  name: process.env.NEXT_PUBLIC_BRAND_NAME ?? "Keepwise",
  /** Small descriptor shown beside the wordmark in the header. */
  descriptor: process.env.NEXT_PUBLIC_BRAND_DESCRIPTOR ?? "For parents",
  /** Brand line. */
  tagline: "Know what to check, set and say.",
  /** Public contact only. Seller readiness requires an explicit build setting. */
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "hello@keepwise.uk",
  /** Canonical site URL (placeholder until domain is chosen). */
  url: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
} as const;

/** "Current to <month year>" currency stamp shown across the marketing site. */
export const currencyStamp =
  process.env.NEXT_PUBLIC_CURRENCY_STAMP ?? "June 2026";
