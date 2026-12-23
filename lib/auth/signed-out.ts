import { createHmac, timingSafeEqual } from "node:crypto";

/** How long the sign-in page may repeat that every device is signed out. After that another device may have signed in again. */
const FRESH_MS = 2 * 60_000;

function mark(at: string): string | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return key ? createHmac("sha256", key).update(`signed-out-everywhere-v1:${at}`).digest("base64url") : null;
}

/** Where to go once the provider has ended every sign-in. Only the server can make this address, and it soon goes stale. */
export function signedOutEverywherePath(now = Date.now()): string {
  const signed = mark(String(now));
  return `/sign-in?signed_out=everywhere${signed ? `&at=${now}.${signed}` : ""}`;
}

/** True only just after the server confirmed it. An old, copied or made-up address says nothing about other devices. */
export function justSignedOutEverywhere(at: unknown, now = Date.now()): boolean {
  const [, time, given] = typeof at === "string" ? /^(\d{13})\.([\w-]{43})$/.exec(at) ?? [] : [];
  const signed = time && mark(time);
  if (!signed || Number(time) > now || now - Number(time) > FRESH_MS) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(signed));
}
